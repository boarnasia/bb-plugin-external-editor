import { execFile } from "node:child_process";
import { release } from "node:os";
import { AUTO_EDITORS } from "./editor-launch-posix.ts";
import { WINDOWS_AUTO_EDITORS } from "./editor-launch-windows.ts";

type Platform = "darwin" | "linux" | "win32";

interface KnownEditor {
  id: string;
  label: string;
  /** Name looked up in PATH. */
  command: string;
  args: string;
  platforms: readonly Platform[];
}

const ALL: readonly Platform[] = ["darwin", "linux", "win32"];
const POSIX: readonly Platform[] = ["darwin", "linux"];

export const KNOWN_EDITORS: readonly KnownEditor[] = [
  { id: "nvim", label: "Neovim", command: "nvim", args: "%p", platforms: ALL },
  { id: "vim", label: "Vim", command: "vim", args: "%p", platforms: ALL },
  { id: "vi", label: "vi", command: "vi", args: "%p", platforms: POSIX },
  { id: "nano", label: "nano", command: "nano", args: "%p", platforms: ALL },
  { id: "hx", label: "Helix", command: "hx", args: "%p", platforms: ALL },
  { id: "micro", label: "micro", command: "micro", args: "%p", platforms: ALL },
  { id: "emacs", label: "Emacs", command: "emacs", args: "-nw %p", platforms: POSIX },
  { id: "edit", label: "Microsoft Edit", command: "edit", args: "%p", platforms: ["win32"] },
];

export interface EditorCandidate {
  id: string;
  label: string;
  args: string;
  /** Full path, or null when the editor was not found. */
  path: string | null;
}

export interface DetectedEnvironment {
  platform: string;
  osName: string;
  osVersion: string;
  shell: string | null;
  /** Editors tried in order when the path is empty. */
  autoEditors: string[];
  /** The candidate an empty path runs now, or null when none is installed. */
  autoEditor: EditorCandidate | null;
  candidates: EditorCandidate[];
}

const run = (command: string, args: string[], env?: NodeJS.ProcessEnv) =>
  new Promise<string>((resolve) => {
    execFile(command, args, { timeout: 8000, env }, (error, stdout) => resolve(error ? "" : stdout));
  });

// 固定文字列のみ。名前は位置引数で渡し、login shell の PATH から探す。最後の名前が見つからなくても成功で終える。
const POSIX_LOOKUP = 'for name do p=$(command -v "$name" 2>/dev/null) && printf "path\\t%s\\t%s\\n" "$name" "$p"; done; exit 0';

/** Parses `path\t<name>\t<path>` lines from the lookup script. */
export function parseLookup(output: string) {
  const paths = new Map<string, string>();
  for (const line of output.split("\n")) {
    const [type, name, path] = line.split("\t");
    // aliases や関数は command -v が名前だけを返すので、絶対パスだけを採る。
    if (type === "path" && name && path?.startsWith("/")) paths.set(name, path);
  }
  return paths;
}

export async function lookupPosix(names: string[], shell: string) {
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
  return paths;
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
  const paths = platform === "win32" ? await lookupWindows(names) : await lookupPosix(names, shell ?? "/bin/sh");
  const autoEditors = platform === "win32" ? WINDOWS_AUTO_EDITORS : AUTO_EDITORS;
  const candidates: EditorCandidate[] = known.map((editor) => ({
    id: editor.id,
    label: editor.label,
    args: editor.args,
    path: paths.get(editor.command) ?? null,
  }));
  return {
    platform,
    osName: OS_NAMES[platform] ?? platform,
    osVersion: await osVersion(platform),
    shell,
    autoEditors,
    autoEditor: autoEditors.map((name) => candidates.find((c) => c.id === name && c.path !== null)).find(Boolean) ?? null,
    candidates,
  };
}
