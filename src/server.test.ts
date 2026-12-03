import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { EDITOR_SCRIPT } from "./editor-launch-posix.ts";
import plugin, { ASCII_INPUT_SOURCE, rpcContract } from "./server.ts";

const windows = process.platform === "win32";

const execFile = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", async (original) => ({
  ...(await original<typeof import("node:child_process")>()),
  execFile,
}));

function load(hostId = "host_local", editorPath = windows ? process.execPath : "", editorArgs = "%p") {
  const created: any[] = [];
  const closed: string[] = [];
  const terminal = { status: "running", exitCode: null as number | null };
  let handlers: any;
  let dispose = async () => {};
  plugin({
    log: { warn() {} },
    onDispose: (fn: () => Promise<void>) => (dispose = fn),
    rpc: { register: (_: unknown, value: unknown) => (handlers = value) },
    storage: {
      kv: {
        get: async () => ({
          mode: editorPath === "" ? "env" : "cli",
          cli: { path: editorPath, args: editorArgs },
          gui: { path: "", args: "--wait %p" },
          fontFamily: "",
        }),
      },
    },
    sdk: {
      system: { config: async () => ({ primaryHostId: "host_local" }) },
      threads: { get: async () => ({ environmentId: "env_1" }) },
      environments: { get: async () => ({ hostId }) },
      terminals: {
        create: async (args: unknown) => (created.push(args), { id: "term_1" }),
        get: async () => terminal,
        close: async ({ terminalId }: { terminalId: string }) => void closed.push(terminalId),
      },
    },
  } as never);
  return { handlers, created, closed, terminal, dispose: () => dispose() };
}

const open = (draft: string, threadId: string | null = "thr_1") => ({
  threadId, draft, cols: 80, rows: 24,
});

const fileOf = (created: any): string => created.start.argv.find((arg: string) => arg.endsWith("prompt.md"));

describe("server", () => {
  it("passes the draft by file, never in the command", async () => {
    const { handlers, created, dispose } = load();
    const draft = "$(touch /tmp/pwned)\n日本語";
    const { sessionId } = await handlers.open(open(draft));
    const { start, scope } = created[0];
    const file = fileOf(created[0]);
    expect(start.mode).toBe("argv");
    expect(start.argv).toEqual(windows
      ? [process.execPath, file]
      : ["/bin/sh", "-c", EDITOR_SCRIPT, "sh", file, "env", file]);
    expect(JSON.stringify(created)).not.toContain("pwned");
    expect(readFileSync(file, "utf8")).toBe(`${draft}\n`);
    if (!windows) expect(statSync(file).mode & 0o777).toBe(0o600);
    // Windows では端末の cwd のフォルダーを消せないので、一時フォルダーの外で起動する。
    expect(scope).toEqual({ kind: "host_path", hostId: "host_local", cwd: tmpdir() });
    rmSync(dirname(file), { recursive: true });
    await handlers.cancel({ sessionId, typed: false });
    await dispose();
  });

  it("rejects extra input such as a command or a path", () => {
    for (const extra of [{ command: "x" }, { file: "/etc/passwd" }]) {
      expect(rpcContract.open.input.safeParse({ ...open("a"), ...extra }).success).toBe(false);
    }
  });

  it("rejects remote hosts before creating a terminal", async () => {
    const { handlers, created } = load("host_remote");
    await expect(handlers.open(open("a"))).rejects.toThrow("Remote hosts");
    expect(created).toHaveLength(0);
  });

  it("removes an unchanged file and keeps a changed one", async () => {
    for (const [saved, edited] of [[null, false], ["a\r\n", false], ["b\r\n", true]] as const) {
      const { handlers, created, terminal } = load();
      const { sessionId } = await handlers.open(open("a", null));
      const file = fileOf(created[0]);
      if (saved !== null) writeFileSync(file, saved);
      // The frontend can learn about the exit before the terminal status changes.
      setTimeout(() => Object.assign(terminal, { status: "exited", exitCode: 0 }), 50);
      const result = await handlers.finish({ sessionId });
      expect(result.keptPath).toBe(edited ? file : null);
      expect(result.text).toBe(edited ? "b" : null);
      expect(existsSync(file)).toBe(edited);
      await expect(handlers.finish({ sessionId })).rejects.toThrow("Unknown");
      rmSync(dirname(file), { recursive: true, force: true });
    }
  });

  it("refuses to save a folder as the editor path", async () => {
    const { handlers } = load();
    const settings = {
      mode: "gui",
      cli: { path: "", args: "%p" },
      gui: { path: tmpdir(), args: "%p" },
      fontFamily: "",
    };
    await expect(handlers.saveSettings(settings)).rejects.toThrow("is a folder");
  });

  it("gives up when the editor keeps running", async () => {
    const { handlers } = load();
    const { sessionId } = await handlers.open(open("a", null));
    await expect(handlers.finish({ sessionId })).rejects.toThrow("still running");
    await handlers.cancel({ sessionId, typed: false });
  });

  it("on cancel, removes an untouched file and keeps one that may hold edits", async () => {
    const { handlers, created } = load();
    const untouched = await handlers.open(open("a"));
    expect(await handlers.cancel({ sessionId: untouched.sessionId, typed: false })).toEqual({
      keptPath: null,
    });
    expect(existsSync(dirname(fileOf(created[0])))).toBe(false);

    // 未保存の入力は nvim の swap ファイルから復旧できるので、保存前でも残す。
    const typed = await handlers.open(open("a"));
    const { keptPath } = await handlers.cancel({ sessionId: typed.sessionId, typed: true });
    expect(readFileSync(keptPath, "utf8")).toBe("a\n");
    rmSync(dirname(keptPath), { recursive: true });

    const saved = await handlers.open(open("a"));
    writeFileSync(fileOf(created[2]), "b\n");
    const kept = await handlers.cancel({ sessionId: saved.sessionId, typed: false });
    expect(existsSync(kept.keptPath)).toBe(true);
    rmSync(dirname(kept.keptPath), { recursive: true });
  });

  it("closes terminals on dispose", async () => {
    const { handlers, created, closed, dispose } = load();
    const first = await handlers.open(open("a"));
    await handlers.cancel({ sessionId: first.sessionId, typed: true });
    await handlers.open(open("b"));
    await dispose();
    expect(closed).toEqual(["term_1", "term_1"]);
    for (const c of created) rmSync(dirname(fileOf(c)), { recursive: true });
  });

  // Windows では、使用中のフォルダーを消すと EBUSY になる。
  it.runIf(windows)("finishes even while the folder is still in use", async () => {
    const { handlers, created, terminal } = load();
    const { sessionId } = await handlers.open(open("a", null));
    const dir = dirname(fileOf(created[0]));
    const holder = spawn(process.execPath, ["-e", "setTimeout(() => {}, 10000)"], { cwd: dir, stdio: "ignore" });
    await new Promise((resolve) => holder.once("spawn", resolve));
    try {
      Object.assign(terminal, { status: "exited", exitCode: 1 });
      await expect(handlers.finish({ sessionId })).resolves.toEqual({ exitCode: 1, text: null, keptPath: null });
    } finally {
      holder.kill();
      await new Promise((resolve) => holder.once("exit", resolve));
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe.runIf(process.platform === "darwin")("imeOff", () => {
  it("runs a constant command and falls back when it is not on PATH", async () => {
    execFile.mockImplementation((command, _args, _options, done) =>
      done(command === "im-select" ? Object.assign(new Error("missing"), { code: "ENOENT" }) : null),
    );
    await expect(load().handlers.imeOff(null)).resolves.toEqual({ switched: true });
    expect(execFile.mock.calls.map(([command, args]) => [command, args])).toEqual([
      ["im-select", [ASCII_INPUT_SOURCE]],
      ["/opt/homebrew/bin/im-select", [ASCII_INPUT_SOURCE]],
    ]);
    expect(rpcContract.imeOff.input.safeParse({ command: "x" }).success).toBe(false);
  });
});

describe.runIf(process.platform === "darwin")("activateApp", () => {
  it("brings only the bb desktop app to the front", async () => {
    execFile.mockReset();
    execFile.mockImplementation((_command, _args, _options, done) => done(null));
    await expect(load().handlers.activateApp(null)).resolves.toEqual({ activated: true });
    expect(execFile.mock.calls.map(([command, args]) => [command, args])).toEqual([["open", ["-b", "dev.bb.desktop"]]]);
    expect(rpcContract.activateApp.input.safeParse({ bundleId: "x" }).success).toBe(false);
  });
});

describe("with a real nvim", () => {
  const draft = "alpha\n\n  日本語 $(x)\nlast";
  const edited = draft.replace("alpha", "beta");
  it.each([
    [":wq", "+%s/alpha/beta/ +wq", 0, edited],
    [":w then :q", "+%s/alpha/beta/ +w +q", 0, edited],
    [":wq without edits", "+wq", 0, null],
    [":q! without saving", "+%s/alpha/beta/ +q!", 0, null],
    [":cq after saving", "+%s/alpha/beta/ +w +cq", 1, null],
  ])("%s", async (_name, commands, exitCode, text) => {
    const command = "nvim --headless --clean -n " + commands;
    const { handlers, created, terminal } = load(
      "host_local",
      windows ? "nvim" : "",
      windows ? "--headless --clean -n " + commands : "",
    );
    const { sessionId } = await handlers.open(open(draft));
    const { start: { argv } } = created[0];
    const dir = dirname(fileOf(created[0]));
    const { status } = spawnSync(argv[0], argv.slice(1), {
      cwd: dir,
      env: windows
        ? { ...process.env, NVIM_LOG_FILE: join(dir, "nvim.log") }
        : { PATH: process.env.PATH, HOME: dir, TMPDIR: tmpdir(), SHELL: "/bin/sh", NVIM_LOG_FILE: "/dev/null", EDITOR: command },
      timeout: 4000,
    });
    expect(status).toBe(exitCode);
    Object.assign(terminal, { status: "exited", exitCode: status });
    const result = await handlers.finish({ sessionId });
    expect(result.text).toBe(text);
    // 反映できる場合も、discard されるまではファイルを残す。
    if (result.keptPath !== null) {
      expect(existsSync(result.keptPath)).toBe(true);
      await handlers.discard({ sessionId });
      expect(existsSync(result.keptPath)).toBe(false);
      await expect(handlers.discard({ sessionId })).rejects.toThrow("Unknown");
    }
  });
});

describe.skipIf(windows)("POSIX editor script", () => {
  // テストを実行する人の shell 設定に左右されないよう、HOME を空にする。
  // editor を渡すと explicit、渡さなければ env で起動する。
  const run = (file: string, env: Record<string, string>, editor: string[] = [], envArgs = [file]) =>
    spawnSync("/bin/sh", ["-c", EDITOR_SCRIPT, "sh", file, ...(editor.length ? ["explicit", ...editor] : ["env", ...envArgs])], {
      env: { PATH: process.env.PATH, HOME: dirname(file), SHELL: "/bin/sh", ...env },
      timeout: 4000,
    }).status;

  const withFile = (test: (file: string, dir: string) => void) => {
    const dir = mkdtempSync(join(tmpdir(), "script test "));
    const file = join(dir, "a b $(x).md");
    writeFileSync(file, "x");
    try {
      test(file, dir);
    } finally {
      rmSync(dir, { recursive: true });
    }
  };

  it("passes the path as one argument and returns the editor status", () =>
    withFile((file, dir) => {
      expect(run(file, { EDITOR: "test -f" })).toBe(0);
      expect(run(file, { EDITOR: "false" })).toBe(1);
      expect(run(join(dir, "missing"), { EDITOR: "true" })).toBe(97);
      expect(run(file, { EDITOR: "no-such-editor" })).toBe(127);
    }));

  it("accepts a quoted editor path that contains spaces", () =>
    withFile((file, dir) => {
      const editor = join(dir, "my editor");
      writeFileSync(editor, '#!/bin/sh\n[ "$1" = --wait ] && printf edited > "$2"\n', { mode: 0o755 });
      expect(run(file, { EDITOR: `"${editor}" --wait` })).toBe(0);
      expect(readFileSync(file, "utf8")).toBe("edited");
    }));

  it("puts the arguments after EDITOR", () =>
    withFile((file, dir) => {
      const editor = join(dir, "my editor");
      writeFileSync(editor, '#!/bin/sh\nprintf "%s|" "$@" > "$3"\n', { mode: 0o755 });
      expect(run(file, { EDITOR: `"${editor}"` }, [], ["-u", "a b", file])).toBe(0);
      expect(readFileSync(file, "utf8")).toBe(`-u|a b|${file}|`);
    }));

  it("prefers the Editor path setting over EDITOR", () =>
    withFile((file) => {
      expect(run(file, { EDITOR: "false" }, ["test", "-f", file])).toBe(0);
      expect(run(file, { EDITOR: "true" }, ["false"])).toBe(1);
    }));

  it("runs the Editor path and arguments as given, without shell parsing", () =>
    withFile((file, dir) => {
      const editor = join(dir, "my editor $(touch pwned)");
      writeFileSync(editor, '#!/bin/sh\nprintf "%s|" "$@" > "$2"\n', { mode: 0o755 });
      expect(run(file, {}, [editor, "a b", file, "$HOME", "'q'", ""])).toBe(0);
      expect(readFileSync(file, "utf8")).toBe(`a b|${file}|$HOME|'q'||`);
      expect(existsSync(join(dir, "pwned"))).toBe(false);
    }));

  it("falls back to TextEdit on macOS and vi elsewhere", () =>
    withFile((file, dir) => {
      // 本物を起動しないよう、同名の偽コマンドを PATH の先頭に置く。
      const bin = join(dir, "bin");
      mkdirSync(bin);
      for (const name of ["open", "vi"]) {
        writeFileSync(join(bin, name), `#!/bin/sh\nprintf "${name} %s|" "$@" > '${join(dir, "called")}'\n`, { mode: 0o755 });
      }
      // macOS のログインシェルは /etc/profile で PATH を並べ替えるので、設定を読まない shell を使う。
      const shell = join(bin, "plain-shell");
      writeFileSync(shell, '#!/bin/sh\nexec /bin/sh -c "$2"\n', { mode: 0o755 });
      expect(run(file, { PATH: `${bin}:${process.env.PATH}`, SHELL: shell })).toBe(0);
      expect(readFileSync(join(dir, "called"), "utf8")).toBe(
        process.platform === "darwin" ? `open -W|open -n|open -e|open ${file}|` : `vi ${file}|`,
      );
    }));

  it.runIf(existsSync("/bin/zsh"))("reads EDITOR from .zshrc", () =>
    withFile((file, dir) => {
      writeFileSync(join(dir, ".zshrc"), "export EDITOR=false\n");
      expect(run(file, { SHELL: "/bin/zsh" })).toBe(1);
    }));
});
