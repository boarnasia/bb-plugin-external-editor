// 固定文字列のみ。下書き、パス、editor 設定はコマンドに埋め込まず、位置引数か環境変数で渡す。
// ファイルが見えなければ、端末が別ホストで動いているので中止する。
// bb の端末は shell の設定を読まないため、ユーザーの login + interactive shell を経由して
// EDITOR と PATH を受け取る。shell ごとの構文差を避け、起動は /bin/sh で行う。
// eval は git と同じく、EDITOR の引数や引用符を解釈するためのもの。
export const EDITOR_SCRIPT = [
  '[ -f "$1" ] || exit 97',
  'export BB_EDITOR_FILE="$1" BB_EDITOR_COMMAND="$2"',
  `export BB_EDITOR_SCRIPT='eval "\${BB_EDITOR_COMMAND:-\${EDITOR:-nvim}} \\"\\$BB_EDITOR_FILE\\""'`,
  `exec "\${SHELL:-/bin/sh}" -ilc 'exec /bin/sh -c "$BB_EDITOR_SCRIPT"'`,
].join("\n");

export function posixEditorArgv(file: string, editor: string): string[] {
  return ["/bin/sh", "-c", EDITOR_SCRIPT, "sh", file, editor];
}
