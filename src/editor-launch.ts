import { posixEditorArgv } from "./editor-launch-posix.ts";
import { windowsEditorArgv } from "./editor-launch-windows.ts";

export async function editorStart(file: string, setting: string) {
  const editor = setting.trim();
  const argv = process.platform === "win32"
    ? await windowsEditorArgv(file, editor, process.env)
    : posixEditorArgv(file, editor);
  return { mode: "argv" as const, argv };
}
