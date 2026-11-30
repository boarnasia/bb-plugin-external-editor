// Nerd Font の記号は私用領域にあるので、文字ごとのフォールバック先として記号専用フォントを入れる。
const NERD_FONTS = '"JetBrainsMono Nerd Font Mono", "MesloLGS NF", "Hack Nerd Font Mono"';
const SYMBOLS = '"Symbols Nerd Font Mono", "Symbols Nerd Font"';
const GENERIC = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace';

/** A CSS font-family list, or null for a value that is not one. */
function fontList(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  // xterm はこの値を style にそのまま入れるので、宣言の区切りになりうる文字は受け付けない。
  if (!trimmed || trimmed.includes("var(") || /[;{}<>\\]/.test(trimmed)) return null;
  return trimmed;
}

/** The user's setting first, then bb's monospace font, always with a Nerd Font symbol fallback. */
export function terminalFontFamily(setting: string, hostMono: string | null): string {
  return [fontList(setting) ?? NERD_FONTS, fontList(hostMono), SYMBOLS, GENERIC]
    .filter((part) => part !== null)
    .join(", ");
}
