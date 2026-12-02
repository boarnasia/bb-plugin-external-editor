import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { editorStart } from "./editor-launch.ts";

// im-select が server の PATH にない場合に備え、Homebrew の場所も試す。
const IM_SELECT = ["im-select", "/opt/homebrew/bin/im-select", "/usr/local/bin/im-select"];
export const ASCII_INPUT_SOURCE = "com.apple.keylayout.ABC";

const run = (command: string, args: string[]) =>
  new Promise<void>((resolve, reject) => {
    execFile(command, args, { timeout: 2000 }, (error) => (error ? reject(error) : resolve()));
  });

const EXIT_WAIT_ATTEMPTS = 10;
const EXIT_WAIT_MS = 200;

const size = z.number().int().min(2).max(1000);
const normalizeNewlines = (text: string) => text.replace(/\r\n/g, "\n");

export const rpcContract = defineRpcContract({
  open: {
    input: z
      .object({
        threadId: z.string().min(1).nullable(),
        draft: z.string().max(500_000),
        cols: size,
        rows: size,
      })
      .strict(),
    output: z.object({ sessionId: z.string(), terminalId: z.string(), fontFamily: z.string() }),
  },
  finish: {
    input: z.object({ sessionId: z.string() }).strict(),
    output: z.object({
      exitCode: z.number().nullable(),
      /** The text to apply, or null when the draft must stay as it is. */
      text: z.string().nullable(),
      keptPath: z.string().nullable(),
    }),
  },
  imeOff: {
    input: z.null(),
    output: z.object({ switched: z.boolean() }),
  },
  discard: {
    input: z.object({ sessionId: z.string() }).strict(),
    output: z.null(),
  },
  cancel: {
    /** `typed` is whether the user pressed a key, pasted, or dropped text in the editor. */
    input: z.object({ sessionId: z.string(), typed: z.boolean() }).strict(),
    output: z.object({ keptPath: z.string().nullable() }),
  },
});

interface Session {
  terminalId: string;
  dir: string;
  file: string;
  original: string;
}

export default function plugin(bb: BbPluginApi) {
  const settings = bb.settings.define({
    editorPath: {
      type: "string",
      label: "Editor path",
      description:
        "Path or name of the editor executable. Spaces are part of the path; do not add quotes. Leave empty to use $EDITOR, or the system default: TextEdit on macOS, vi on Linux, Notepad on Windows.",
      default: "",
    },
    editorArgs: {
      type: "string",
      label: "Editor arguments",
      description:
        "Arguments for Editor path. %p is replaced with the draft file; without %p, the file is added last. Use quotes for an argument that contains spaces, and %% for a literal %.",
      default: "--wait %p",
    },
    fontFamily: {
      type: "string",
      label: "Editor font",
      description:
        'CSS font-family for the editor, such as "JetBrainsMono Nerd Font Mono". Leave empty to use common Nerd Fonts.',
      default: "",
    },
  });
  const sessions = new Map<string, Session>();
  // 反映に成功するまでファイルを残すため、削除対象は finish の後も覚えておく。
  const finished = new Map<string, string>();

  // 画面からは発行済みの sessionId しか受け取らないので、端末もパスも指定できない。
  const take = (sessionId: string) => {
    const session = sessions.get(sessionId);
    if (!session) throw new Error("Unknown editor session");
    sessions.delete(sessionId);
    return session;
  };

  const resolveHost = async (threadId: string | null) => {
    const { primaryHostId } = await bb.sdk.system.config();
    if (!primaryHostId) throw new Error("No primary host");
    if (threadId !== null) {
      const { environmentId } = await bb.sdk.threads.get({ threadId });
      if (environmentId) {
        const { hostId } = await bb.sdk.environments.get({ environmentId });
        // 一時ファイルを server 側に作るため、現状は同じホストだけに対応する。
        if (hostId !== primaryHostId) {
          throw new Error("Remote hosts are not supported yet");
        }
      }
    }
    return primaryHostId;
  };

  // 画面は終了の通知を受けて呼ぶが、端末の状態が exited に変わるまで少し遅れることがある。
  const exitedTerminal = async (terminalId: string) => {
    for (let attempt = 0; ; attempt++) {
      const terminal = await bb.sdk.terminals.get({ terminalId });
      if (terminal.status === "exited") return terminal;
      if (attempt >= EXIT_WAIT_ATTEMPTS) throw new Error("Editor is still running");
      await new Promise((resolve) => setTimeout(resolve, EXIT_WAIT_MS));
    }
  };

  const close = (terminalId: string) =>
    bb.sdk.terminals
      .close({ terminalId, mode: "force" })
      .catch((error: unknown) => bb.log.warn(`close ${terminalId}: ${error}`));

  bb.rpc.register(rpcContract, {
    async open({ threadId, draft, cols, rows }) {
      const hostId = await resolveHost(threadId);
      const dir = await mkdtemp(join(tmpdir(), "bb-external-editor-"));
      const file = join(dir, "prompt.md");
      try {
        // エディタが付ける末尾改行を先に足し、無編集を「変更なし」と判定できるようにする。
        const original = `${draft}\n`;
        await writeFile(file, original, { mode: 0o600, flag: "wx" });
        const { editorPath, editorArgs, fontFamily } = await settings.get();
        const terminal = await bb.sdk.terminals.create({
          scope: { kind: "host_path", hostId, cwd: dir },
          cols,
          rows,
          title: "External Editor",
          start: await editorStart(file, { editorPath, editorArgs }),
        });
        const sessionId = randomUUID();
        sessions.set(sessionId, { terminalId: terminal.id, dir, file, original });
        return { sessionId, terminalId: terminal.id, fontFamily };
      } catch (error) {
        await rm(dir, { recursive: true, force: true });
        throw error;
      }
    },

    async finish({ sessionId }) {
      const session = sessions.get(sessionId);
      if (!session) throw new Error("Unknown editor session");
      const terminal = await exitedTerminal(session.terminalId);
      take(sessionId);
      const content = await readFile(session.file, "utf8").catch(() => null);
      const normalized = content === null ? null : normalizeNewlines(content);
      await close(session.terminalId);
      const { exitCode } = terminal;
      if (normalized === normalizeNewlines(session.original)) {
        await rm(session.dir, { recursive: true, force: true });
        return { exitCode, text: null, keptPath: null };
      }
      finished.set(sessionId, session.dir);
      // :cq などの異常終了では、保存されていても反映しない。
      const text =
        exitCode === 0 && normalized !== null
          ? normalized.replace(/\n$/, "")
          : null;
      return { exitCode, text, keptPath: session.file };
    },

    async imeOff() {
      if (process.platform !== "darwin") return { switched: false };
      for (const command of IM_SELECT) {
        try {
          await run(command, [ASCII_INPUT_SOURCE]);
          return { switched: true };
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }
      }
      return { switched: false };
    },

    async discard({ sessionId }) {
      const dir = finished.get(sessionId);
      if (dir === undefined) throw new Error("Unknown editor session");
      finished.delete(sessionId);
      await rm(dir, { recursive: true, force: true });
      return null;
    },

    async cancel({ sessionId, typed }) {
      const session = take(sessionId);
      await close(session.terminalId);
      const content = await readFile(session.file, "utf8").catch(() => null);
      // 入力がなければ復旧する編集もないので消す。bb の lastUserInputAt は xterm の自動応答でも
      // 更新されるため、画面側の操作で判定する。偽られても、消えるのは未変更のファイルだけ。
      if (!typed && content !== null && normalizeNewlines(content) === normalizeNewlines(session.original)) {
        await rm(session.dir, { recursive: true, force: true });
        return { keptPath: null };
      }
      return { keptPath: session.file };
    },
  });

  bb.onDispose(async () => {
    const open = [...sessions.values()];
    sessions.clear();
    await Promise.all(open.map((session) => close(session.terminalId)));
  });
}
