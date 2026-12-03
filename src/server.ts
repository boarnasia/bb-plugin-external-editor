import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { detectEnvironment } from "./editor-detect.ts";
import { editorStart } from "./editor-launch.ts";
import { EDITOR_MODES, editorCommand, loadSettings, settingsSchema } from "./settings.ts";

// im-select が server の PATH にない場合に備え、Homebrew の場所も試す。
const IM_SELECT = ["im-select", "/opt/homebrew/bin/im-select", "/usr/local/bin/im-select"];
export const ASCII_INPUT_SOURCE = "com.apple.keylayout.ABC";
const BB_DESKTOP_BUNDLE_ID = "dev.bb.desktop";

const run = (command: string, args: string[]) =>
  new Promise<void>((resolve, reject) => {
    execFile(command, args, { timeout: 2000 }, (error) => (error ? reject(error) : resolve()));
  });

const SETTINGS_KEY = "settings";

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
    output: z.object({
      sessionId: z.string(),
      terminalId: z.string(),
      fontFamily: z.string(),
      mode: z.enum(EDITOR_MODES),
    }),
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
  activateApp: {
    input: z.null(),
    output: z.object({ activated: z.boolean() }),
  },
  imeOff: {
    input: z.null(),
    output: z.object({ switched: z.boolean() }),
  },
  discard: {
    input: z.object({ sessionId: z.string() }).strict(),
    output: z.null(),
  },
  getSettings: {
    input: z.null(),
    output: settingsSchema,
  },
  saveSettings: {
    input: settingsSchema,
    output: settingsSchema,
  },
  environment: {
    input: z.null(),
    output: z.object({
      platform: z.string(),
      osName: z.string(),
      osVersion: z.string(),
      shell: z.string().nullable(),
      editorEnv: z.string().nullable(),
      candidates: z.array(
        z.object({
          id: z.string(),
          label: z.string(),
          kind: z.enum(["cli", "gui"]),
          args: z.string(),
          path: z.string().nullable(),
        }),
      ),
    }),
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
  // 標準の設定欄は隠せないので、設定画面の欄だけを出すために plugin の保存領域に置く。
  const readSettings = async () => loadSettings(await bb.storage.kv.get(SETTINGS_KEY));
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

  // Windows では editor の終了直後にフォルダーがまだ使用中のことがある。消せなくても結果は返す。
  const removeDir = (dir: string) =>
    rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch((error: unknown) =>
      bb.log.warn(`could not remove ${dir}: ${error}`),
    );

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
        const settings = await readSettings();
        const terminal = await bb.sdk.terminals.create({
          // Windows では端末の cwd のフォルダーを端末が閉じるまで消せないので、一時フォルダーの外で起動する。
          scope: { kind: "host_path", hostId, cwd: tmpdir() },
          cols,
          rows,
          title: "External Editor",
          start: await editorStart(file, editorCommand(settings, file)),
        });
        const sessionId = randomUUID();
        sessions.set(sessionId, { terminalId: terminal.id, dir, file, original });
        return { sessionId, terminalId: terminal.id, fontFamily: settings.fontFamily, mode: settings.mode };
      } catch (error) {
        await removeDir(dir);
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
        await removeDir(session.dir);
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

    async activateApp() {
      // GUI の editor を閉じても bb は前面に戻らないので、同じ Mac のデスクトップアプリを前面に出す。
      if (process.platform !== "darwin") return { activated: false };
      await run("open", ["-b", BB_DESKTOP_BUNDLE_ID]);
      return { activated: true };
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

    getSettings: () => readSettings(),

    async saveSettings(settings) {
      for (const kind of ["cli", "gui"] as const) {
        const { path } = settings[kind];
        // macOS の .app はディレクトリで実行できないので、保存前に中の実行ファイルを指定してもらう。
        if (isAbsolute(path.trim()) && (await stat(path.trim()).catch(() => null))?.isDirectory()) {
          const hint = path.trim().endsWith(".app") ? ` Use the program inside it, such as ${join(path.trim(), "Contents/MacOS", "<name>")}.` : "";
          throw new Error(`${path.trim()} is a folder, not a program.${hint}`);
        }
      }
      await bb.storage.kv.set(SETTINGS_KEY, settings);
      return settings;
    },

    environment: () => detectEnvironment(),

    async discard({ sessionId }) {
      const dir = finished.get(sessionId);
      if (dir === undefined) throw new Error("Unknown editor session");
      finished.delete(sessionId);
      await removeDir(dir);
      return null;
    },

    async cancel({ sessionId, typed }) {
      const session = take(sessionId);
      await close(session.terminalId);
      const content = await readFile(session.file, "utf8").catch(() => null);
      // 入力がなければ復旧する編集もないので消す。bb の lastUserInputAt は xterm の自動応答でも
      // 更新されるため、画面側の操作で判定する。偽られても、消えるのは未変更のファイルだけ。
      if (!typed && content !== null && normalizeNewlines(content) === normalizeNewlines(session.original)) {
        await removeDir(session.dir);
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
