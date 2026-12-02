import { posixEditorArgv } from "./editor-launch-posix.ts";
import { windowsEditorArgv } from "./editor-launch-windows.ts";

export interface EditorSettings {
  /** One executable. Spaces are part of the path. */
  editorPath: string;
  /** Arguments for `editorPath`; `%p` becomes the file path. */
  editorArgs: string;
}

/** Splits on spaces and tabs. Double or single quotes group words; there are no escapes. */
export function splitArguments(value: string): string[] {
  const args: string[] = [];
  const words = /"([^"]*)"|'([^']*)'|([^\s"']+)|(["'])/g;
  let current: string | null = null;
  let last = 0;
  for (const match of value.matchAll(words)) {
    if (match[4] !== undefined) throw new Error("Unclosed quote in Editor arguments");
    // 空白を挟まない部分は同じ引数につなげる。例: --file="a b"
    if (current !== null && match.index > last) {
      args.push(current);
      current = null;
    }
    current = (current ?? "") + (match[1] ?? match[2] ?? match[3]);
    last = match.index + match[0].length;
  }
  if (current !== null) args.push(current);
  return args;
}

/** Splits `args` and replaces `%p` with the file and `%%` with `%`. Without `%p`, the file comes last. */
export function expandArguments(args: string, file: string): string[] {
  const split = splitArguments(args);
  const withFile = split.map((arg) => arg.replace(/%(%|p)/g, (_, c) => (c === "p" ? file : "%")));
  if (!split.some((arg) => /%p/.test(arg.replace(/%%/g, "")))) withFile.push(file);
  return withFile;
}

/** `[path, ...args]` from the settings, or null when the path is empty. */
export function explicitEditor(settings: EditorSettings, file: string): string[] | null {
  const path = settings.editorPath.trim();
  if (path === "") return null;
  return [path, ...expandArguments(settings.editorArgs, file)];
}

export type EditorCommand =
  | { kind: "explicit"; argv: string[] }
  /** `$EDITOR` followed by `args`; without EDITOR, the system default. */
  | { kind: "env"; args: string[] }
  | { kind: "system" };

// "system" は EDITOR を見ずに、各 OS の既定の editor を開く。
function systemEditor(file: string): string[] {
  if (process.platform === "win32") return ["notepad.exe", file];
  // TextEdit は文書を閉じても終了しないので、-n で専用に起動し、その終了を待つ。
  if (process.platform === "darwin") return ["open", "-W", "-n", "-e", file];
  return ["vi", file];
}

export async function editorStart(file: string, command: EditorCommand) {
  const explicit = command.kind === "system" ? systemEditor(file) : command.kind === "explicit" ? command.argv : null;
  const envArgs = command.kind === "env" ? command.args : [file];
  const argv =
    process.platform === "win32"
      ? await windowsEditorArgv(file, explicit, process.env, envArgs)
      : explicit
        ? posixEditorArgv(file, "explicit", explicit)
        : posixEditorArgv(file, "env", envArgs);
  return { mode: "argv" as const, argv };
}
