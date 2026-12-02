import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { homedir, release } from "node:os";
import { join, win32 } from "node:path";

export type EditorKind = "cli" | "gui";
type Platform = "darwin" | "linux" | "win32";

interface KnownEditor {
  id: string;
  label: string;
  kind: EditorKind;
  /** Name looked up in PATH. */
  command: string;
  args: string;
  platforms: readonly Platform[];
  /** Install locations to check when the command is not in PATH. */
  paths?: Partial<Record<Platform, readonly string[]>>;
}

const ALL: readonly Platform[] = ["darwin", "linux", "win32"];
const POSIX: readonly Platform[] = ["darwin", "linux"];

export const KNOWN_EDITORS: readonly KnownEditor[] = [
  { id: "nvim", label: "Neovim", kind: "cli", command: "nvim", args: "%p", platforms: ALL },
  { id: "vim", label: "Vim", kind: "cli", command: "vim", args: "%p", platforms: ALL },
  { id: "vi", label: "vi", kind: "cli", command: "vi", args: "%p", platforms: POSIX },
  { id: "nano", label: "nano", kind: "cli", command: "nano", args: "%p", platforms: ALL },
  { id: "hx", label: "Helix", kind: "cli", command: "hx", args: "%p", platforms: ALL },
  { id: "micro", label: "micro", kind: "cli", command: "micro", args: "%p", platforms: ALL },
  { id: "emacs", label: "Emacs", kind: "cli", command: "emacs", args: "-nw %p", platforms: POSIX },
  {
    id: "code", label: "VS Code", kind: "gui", command: "code", args: "--wait %p", platforms: ALL,
    paths: {
      darwin: ["Visual Studio Code.app/Contents/Resources/app/bin/code"],
      win32: ["%LOCALAPPDATA%\\Programs\\Microsoft VS Code\\bin\\code.cmd", "%ProgramFiles%\\Microsoft VS Code\\bin\\code.cmd"],
    },
  },
  {
    id: "cursor", label: "Cursor", kind: "gui", command: "cursor", args: "--wait %p", platforms: ALL,
    paths: {
      darwin: ["Cursor.app/Contents/Resources/app/bin/cursor"],
      win32: ["%LOCALAPPDATA%\\Programs\\cursor\\resources\\app\\bin\\cursor.cmd"],
    },
  },
  {
    id: "zed", label: "Zed", kind: "gui", command: "zed", args: "--wait %p", platforms: ["darwin", "linux"],
    paths: { darwin: ["Zed.app/Contents/MacOS/cli"] },
  },
  {
    id: "cot", label: "CotEditor", kind: "gui", command: "cot", args: "--wait %p", platforms: ["darwin"],
    paths: { darwin: ["CotEditor.app/Contents/SharedSupport/bin/cot"] },
  },
  {
    id: "subl", label: "Sublime Text", kind: "gui", command: "subl", args: "--wait %p", platforms: ALL,
    paths: {
      darwin: ["Sublime Text.app/Contents/SharedSupport/bin/subl"],
      win32: ["%ProgramFiles%\\Sublime Text\\subl.exe"],
    },
  },
  {
    id: "neovide", label: "Neovide", kind: "gui", command: "neovide", args: "%p", platforms: ALL,
    paths: {
      darwin: ["Neovide.app/Contents/MacOS/neovide"],
      win32: ["%ProgramFiles%\\Neovide\\neovide.exe"],
    },
  },
  {
    id: "mate", label: "TextMate", kind: "gui", command: "mate", args: "--wait %p", platforms: ["darwin"],
    paths: { darwin: ["TextMate.app/Contents/MacOS/mate"] },
  },
  {
    id: "notepadpp", label: "Notepad++", kind: "gui", command: "notepad++", args: "-multiInst -nosession %p",
    platforms: ["win32"], paths: { win32: ["%ProgramFiles%\\Notepad++\\notepad++.exe"] },
  },
  { id: "gedit", label: "gedit", kind: "gui", command: "gedit", args: "--wait %p", platforms: ["linux"] },
  { id: "kate", label: "Kate", kind: "gui", command: "kate", args: "--block %p", platforms: ["linux"] },
];

export interface EditorCandidate {
  id: string;
  label: string;
  kind: EditorKind;
  args: string;
  /** Full path, or null when the editor was not found. */
  path: string | null;
}

export interface DetectedEnvironment {
  platform: string;
  osName: string;
  osVersion: string;
  shell: string | null;
  editorEnv: string | null;
  candidates: EditorCandidate[];
}

const run = (command: string, args: string[], env?: NodeJS.ProcessEnv) =>
  new Promise<string>((resolve) => {
    execFile(command, args, { timeout: 8000, env }, (error, stdout) => resolve(error ? "" : stdout));
  });

const isFile = async (path: string) => (await stat(path).catch(() => null))?.isFile() ?? false;

// 固定文字列のみ。名前は位置引数で渡し、login shell の PATH と EDITOR を読む。
const POSIX_LOOKUP = [
  'for name do p=$(command -v "$name" 2>/dev/null) && printf "path\\t%s\\t%s\\n" "$name" "$p"; done',
  'printf "editor\\t%s\\n" "$EDITOR"',
].join("\n");

/** Parses `path\t<name>\t<path>` and `editor\t<value>` lines from the lookup script. */
export function parseLookup(output: string) {
  const paths = new Map<string, string>();
  let editorEnv: string | null = null;
  for (const line of output.split("\n")) {
    const [type, a, b] = line.split("\t");
    // aliases や関数は command -v が名前だけを返すので、絶対パスだけを採る。
    if (type === "path" && a && b?.startsWith("/")) paths.set(a, b);
    if (type === "editor" && a) editorEnv = a;
  }
  return { paths, editorEnv };
}

async function lookupPosix(names: string[], shell: string) {
  // 対話 shell の出力が混ざっても、印を付けた行だけを読む。
  const output = await run(shell, ["-ilc", 'exec /bin/sh -c "$BB_LOOKUP" sh "$@"', "sh", ...names], {
    ...process.env,
    BB_LOOKUP: POSIX_LOOKUP,
  });
  return parseLookup(output);
}

async function lookupWindows(names: string[]) {
  const paths = new Map<string, string>();
  for (const name of names) {
    const found = (await run("where.exe", [name])).split(/\r?\n/).find((line) => line.trim() !== "");
    if (found) paths.set(name, found.trim());
  }
  return { paths, editorEnv: process.env.EDITOR || null };
}

const expandWindows = (value: string, env: NodeJS.ProcessEnv) =>
  value.replace(/%([^%]+)%/g, (whole, name: string) => env[name] ?? whole);

async function installedPath(editor: KnownEditor, platform: Platform): Promise<string | null> {
  for (const candidate of editor.paths?.[platform] ?? []) {
    const paths =
      platform === "darwin"
        ? [join("/Applications", candidate), join(homedir(), "Applications", candidate)]
        : [win32.normalize(expandWindows(candidate, process.env))];
    for (const path of paths) if (await isFile(path)) return path;
  }
  return null;
}

async function osVersion(platform: string) {
  if (platform === "darwin") return (await run("sw_vers", ["-productVersion"])).trim() || release();
  return release();
}

const OS_NAMES: Record<string, string> = { darwin: "macOS", linux: "Linux", win32: "Windows" };

export async function detectEnvironment(): Promise<DetectedEnvironment> {
  const platform = process.platform;
  const known = KNOWN_EDITORS.filter((editor) => editor.platforms.includes(platform as Platform));
  const names = known.map((editor) => editor.command);
  const shell = platform === "win32" ? process.env.ComSpec ?? null : process.env.SHELL || "/bin/sh";
  const { paths, editorEnv } =
    platform === "win32" ? await lookupWindows(names) : await lookupPosix(names, shell ?? "/bin/sh");
  const candidates = await Promise.all(
    known.map(async (editor) => ({
      id: editor.id,
      label: editor.label,
      kind: editor.kind,
      args: editor.args,
      path: paths.get(editor.command) ?? (await installedPath(editor, platform as Platform)),
    })),
  );
  return {
    platform,
    osName: OS_NAMES[platform] ?? platform,
    osVersion: await osVersion(platform),
    shell,
    editorEnv,
    candidates,
  };
}
