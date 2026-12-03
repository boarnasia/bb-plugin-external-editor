import { stat } from "node:fs/promises";
import { win32 as path } from "node:path";
import { NO_EDITOR_MESSAGE } from "./editor-launch-posix.ts";

const extensions = [".com", ".exe", ".bat", ".cmd"];

async function findEditor(command: string, env: NodeJS.ProcessEnv): Promise<string> {
  const names = path.extname(command)
    ? [command]
    : (env.PATHEXT || extensions.join(";")).toLowerCase().split(";")
        .filter((ext) => extensions.includes(ext))
        .map((ext) => command + ext);
  const directories = path.basename(command) === command
    ? (env.PATH ?? "").split(";").map((dir) => dir.replace(/^"|"$/g, "")).filter(Boolean)
    : [""];
  for (const dir of directories) {
    for (const name of names) {
      const candidate = path.resolve(dir, name);
      if ((await stat(candidate).catch(() => null))?.isFile()) return candidate;
    }
  }
  throw new Error(`Windows editor "${command}" was not found. Set the editor path to its full path or add it to the bb server's PATH.`);
}

function batchArgv(editor: string, args: string[], env: NodeJS.ProcessEnv): string[] {
  if (args.some((arg) => /["\r\n]/.test(arg))) {
    throw new Error("Windows batch editor arguments cannot contain double quotes or line breaks");
  }
  // Expand the prequoted command once inside cmd.exe, with delayed expansion
  // off. This keeps percent signs and shell metacharacters in paths literal.
  const command = [editor, ...args].map((arg) => `"${arg}"`).join(" ");
  const encoded = Buffer.from(command, "utf8").toString("base64");
  const script = [
    `$env:BB_EXTERNAL_EDITOR_COMMAND = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}'))`,
    "$start = New-Object System.Diagnostics.ProcessStartInfo",
    "$start.FileName = [IO.Path]::Combine([Environment]::SystemDirectory, 'cmd.exe')",
    `$start.Arguments = '/d /v:off /s /c "%BB_EXTERNAL_EDITOR_COMMAND%"'`,
    "$start.UseShellExecute = $false",
    "$editor = [Diagnostics.Process]::Start($start)",
    "$editor.WaitForExit()",
    "exit $editor.ExitCode",
  ].join("\n");
  const powershell = path.join(env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  return [powershell, "-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")];
}

export const WINDOWS_AUTO_EDITORS = ["nvim", "vim", "nano", "edit"];

/** `editor` is `[path, ...args]` from the settings, or null to run the first of WINDOWS_AUTO_EDITORS found with `autoArgs`. */
export async function windowsEditorArgv(
  file: string,
  editor: string[] | null,
  env: NodeJS.ProcessEnv,
  autoArgs: string[] = [file],
): Promise<string[]> {
  let resolved: string | null = null;
  let args: string[];
  if (editor) {
    const [command, ...rest] = editor;
    if (!command) throw new Error("The Windows editor command is empty");
    resolved = await findEditor(command, env);
    args = rest;
  } else {
    for (const name of WINDOWS_AUTO_EDITORS) {
      resolved = await findEditor(name, env).catch(() => null);
      if (resolved) break;
    }
    if (!resolved) throw new Error(NO_EDITOR_MESSAGE);
    args = autoArgs;
  }
  return /\.(bat|cmd)$/i.test(resolved) ? batchArgv(resolved, args, env) : [resolved, ...args];
}
