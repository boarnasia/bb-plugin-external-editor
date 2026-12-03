// 固定文字列のみ。下書き、パス、editor 設定はコマンドに埋め込まず、位置引数か環境変数で渡す。
// ファイルが見えなければ、端末が別ホストで動いているので中止する。
// bb の端末は shell の設定を読まないため、ユーザーの login + interactive shell を経由して PATH を受け取る。
// shell ごとの構文差を避け、起動は /bin/sh で行う。
// 引数は 1 つずつ環境変数で渡し、shell に解釈させずに "$@" へ戻す。
// explicit は "$@" をそのまま実行し、auto は見つかった最初の editor に "$@" を渡す。
export const AUTO_EDITORS = ["nvim", "vim", "nano", "vi"];
/** Exit status when auto finds no editor; the window shows NO_EDITOR_MESSAGE for it. */
export const NO_EDITOR_EXIT = 98;
export const NO_EDITOR_MESSAGE = "No terminal editor was found. Set the editor path in the External Editor settings.";

const INNER_SCRIPT = [
  "set --; i=0",
  'while [ "$i" -lt "$BB_EDITOR_ARGC" ]; do eval "set -- \\"\\$@\\" \\"\\$BB_EDITOR_ARG_$i\\""; i=$((i + 1)); done',
  'if [ "$BB_EDITOR_MODE" = explicit ]; then exec "$@"; fi',
  `for editor in ${AUTO_EDITORS.join(" ")}; do`,
  '  if command -v "$editor" >/dev/null 2>&1; then exec "$editor" "$@"; fi',
  "done",
  `exit ${NO_EDITOR_EXIT}`,
].join("\n");

export const EDITOR_SCRIPT = [
  '[ -f "$1" ] || exit 97',
  'export BB_EDITOR_FILE="$1"',
  'export BB_EDITOR_MODE="$2"',
  "shift 2",
  "export BB_EDITOR_ARGC=$#",
  'i=0; for arg do export "BB_EDITOR_ARG_$i=$arg"; i=$((i + 1)); done',
  `export BB_EDITOR_SCRIPT='${INNER_SCRIPT.replace(/'/g, "'\\''")}'`,
  `exec "\${SHELL:-/bin/sh}" -ilc 'exec /bin/sh -c "$BB_EDITOR_SCRIPT"'`,
].join("\n");

/** `explicit` runs `args` as `[path, ...args]`; `auto` runs the first of AUTO_EDITORS found, followed by `args`. */
export function posixEditorArgv(file: string, mode: "explicit" | "auto", args: string[]): string[] {
  return ["/bin/sh", "-c", EDITOR_SCRIPT, "sh", file, mode, ...args];
}
