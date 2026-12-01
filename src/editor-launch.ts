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

/** `[path, ...args]` from the settings, or null to use EDITOR. Without `%p`, the file comes last. */
export function explicitEditor(settings: EditorSettings, file: string): string[] | null {
  const path = settings.editorPath.trim();
  if (path === "") return null;
  const args = splitArguments(settings.editorArgs);
  const withFile = args.map((arg) => arg.replace(/%(%|p)/g, (_, c) => (c === "p" ? file : "%")));
  if (!args.some((arg) => /%p/.test(arg.replace(/%%/g, "")))) withFile.push(file);
  return [path, ...withFile];
}

export async function editorStart(file: string, settings: EditorSettings) {
  const editor = explicitEditor(settings, file);
  const argv =
    process.platform === "win32"
      ? await windowsEditorArgv(file, editor, process.env)
      : posixEditorArgv(file, editor);
  return { mode: "argv" as const, argv };
}
