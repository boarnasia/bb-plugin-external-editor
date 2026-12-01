// 固定文字列のみ。下書き、パス、editor 設定はコマンドに埋め込まず、位置引数か環境変数で渡す。
// ファイルが見えなければ、端末が別ホストで動いているので中止する。
// bb の端末は shell の設定を読まないため、ユーザーの login + interactive shell を経由して
// EDITOR と PATH を受け取る。shell ごとの構文差を避け、起動は /bin/sh で行う。
// 設定の editor は引数ごとに環境変数で渡し、shell に解釈させずにそのまま実行する。
// EDITOR は git と同じく、引数や引用符を含められるよう eval で解釈する。
const INNER_SCRIPT = [
  'if [ "$BB_EDITOR_ARGC" -gt 0 ]; then',
  "  set --; i=0",
  '  while [ "$i" -lt "$BB_EDITOR_ARGC" ]; do eval "set -- \\"\\$@\\" \\"\\$BB_EDITOR_ARG_$i\\""; i=$((i + 1)); done',
  '  exec "$@"',
  "fi",
  'if [ -n "$EDITOR" ]; then eval "$EDITOR \\"\\$BB_EDITOR_FILE\\""; exit; fi',
  // TextEdit は文書を閉じても終了しないので、-n で専用に起動し、その終了を待つ。
  'if [ "$(uname)" = Darwin ]; then exec open -W -n -e "$BB_EDITOR_FILE"; fi',
  'exec vi "$BB_EDITOR_FILE"',
].join("\n");

export const EDITOR_SCRIPT = [
  '[ -f "$1" ] || exit 97',
  'export BB_EDITOR_FILE="$1"',
  "shift",
  "export BB_EDITOR_ARGC=$#",
  'i=0; for arg do export "BB_EDITOR_ARG_$i=$arg"; i=$((i + 1)); done',
  `export BB_EDITOR_SCRIPT='${INNER_SCRIPT.replace(/'/g, "'\\''")}'`,
  `exec "\${SHELL:-/bin/sh}" -ilc 'exec /bin/sh -c "$BB_EDITOR_SCRIPT"'`,
].join("\n");

/** `editor` is `[path, ...args]` from the settings, or null to use EDITOR. */
export function posixEditorArgv(file: string, editor: string[] | null): string[] {
  return ["/bin/sh", "-c", EDITOR_SCRIPT, "sh", file, ...(editor ?? [])];
}
