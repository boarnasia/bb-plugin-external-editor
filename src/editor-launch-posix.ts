// 固定文字列のみ。下書き、パス、editor 設定はコマンドに埋め込まず、位置引数か環境変数で渡す。
// ファイルが見えなければ、端末が別ホストで動いているので中止する。
// bb の端末は shell の設定を読まないため、ユーザーの login + interactive shell を経由して
// EDITOR と PATH を受け取る。shell ごとの構文差を避け、起動は /bin/sh で行う。
// 引数は 1 つずつ環境変数で渡し、shell に解釈させずに "$@" へ戻す。
// explicit は "$@" をそのまま実行し、env は EDITOR を git と同じく eval で解釈して "$@" を後ろに付ける。
const INNER_SCRIPT = [
  "set --; i=0",
  'while [ "$i" -lt "$BB_EDITOR_ARGC" ]; do eval "set -- \\"\\$@\\" \\"\\$BB_EDITOR_ARG_$i\\""; i=$((i + 1)); done',
  'if [ "$BB_EDITOR_MODE" = explicit ]; then exec "$@"; fi',
  'if [ -n "$EDITOR" ]; then eval "$EDITOR \\"\\$@\\""; exit; fi',
  // TextEdit は文書を閉じても終了しないので、-n で専用に起動し、その終了を待つ。
  'if [ "$(uname)" = Darwin ]; then exec open -W -n -e "$BB_EDITOR_FILE"; fi',
  'exec vi "$BB_EDITOR_FILE"',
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

/**
 * `explicit` runs `args` as `[path, ...args]`; `env` runs `$EDITOR` followed by `args`,
 * and falls back to the system default when EDITOR is not set.
 */
export function posixEditorArgv(file: string, mode: "explicit" | "env", args: string[]): string[] {
  return ["/bin/sh", "-c", EDITOR_SCRIPT, "sh", file, mode, ...args];
}
