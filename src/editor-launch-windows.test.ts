import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { windowsEditorArgv } from "./editor-launch-windows.ts";

describe.runIf(process.platform === "win32")("Windows editor launch", () => {
  let dir: string;
  let file: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "editor 日本語 & %PATH% ! "));
    file = join(dir, "prompt.md");
    writeFileSync(file, "draft");
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("prefers the setting, then EDITOR, then nvim.exe", async () => {
    const fallback = join(dir, "nvim.exe");
    writeFileSync(fallback, "");
    const env = { PATH: dir, EDITOR: '"' + process.execPath + '" --inspect' };
    expect(await windowsEditorArgv(file, '"' + process.execPath + '" --version', env))
      .toEqual([process.execPath, "--version", file]);
    expect(await windowsEditorArgv(file, "", env)).toEqual([process.execPath, "--inspect", file]);
    expect(await windowsEditorArgv(file, "", { PATH: dir })).toEqual([fallback, file]);
    await expect(windowsEditorArgv(file, "missing-editor", env)).rejects.toThrow("was not found");
  });

  it("preserves quoted arguments, backslashes and the file path", async () => {
    const setting = '"' + process.execPath + '" -p "JSON.stringify(process.argv.slice(1))" "C:\\Program Files\\Editor" ""';
    const [command, ...args] = await windowsEditorArgv(file, setting, {});
    const result = spawnSync(command, args, { encoding: "utf8", timeout: 5000 });
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual(["C:\\Program Files\\Editor", "", file]);
  });

  it("runs a .cmd on PATH and returns its exit code", async () => {
    writeFileSync(join(dir, "test editor.cmd"), [
      "@echo off",
      'if not "%~1"=="--wait" exit /b 1',
      'if not exist "%~2" exit /b 2',
      "exit /b 7",
    ].join("\r\n"));
    const [command, ...args] = await windowsEditorArgv(file, '"test editor" --wait', {
      ...process.env, PATH: dir,
    });
    const result = spawnSync(command, args, { encoding: "utf8", timeout: 5000 });
    expect(result.status, [result.error, result.stdout, result.stderr].join("\n")).toBe(7);
  });
});
