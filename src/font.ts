// Nerd Font の記号は私用領域にあるので、文字ごとのフォールバック先として記号専用フォントを入れる。
const NERD_FONTS = '"0xProto Nerd Font", "JetBrainsMono Nerd Font Mono", "MesloLGS NF", "Hack Nerd Font Mono"';
const SYMBOLS = '"Symbols Nerd Font Mono", "Symbols Nerd Font"';
const GENERIC = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace';

const GENERIC_FAMILIES = new Set([
  "monospace", "ui-monospace", "serif", "sans-serif", "system-ui", "cursive", "fantasy",
  "ui-serif", "ui-sans-serif", "ui-rounded", "emoji", "math", "fangsong",
]);

/** A CSS font-family list, or null for a value that is not one. Unquoted names are quoted. */
function fontList(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  // xterm はこの値を style にそのまま入れるので、宣言の区切りになりうる文字は受け付けない。
  if (!trimmed || trimmed.includes("var(") || /[;{}<>\\]/.test(trimmed)) return null;
  const names = trimmed.split(",").map((name) => name.trim()).filter(Boolean);
  // 数字で始まる名前などは引用符がないと無効になるので、名前ごとに補う。
  const quoted = names.map((name) =>
    /^["']/.test(name) || GENERIC_FAMILIES.has(name.toLowerCase()) ? name : `"${name.replace(/"/g, "")}"`,
  );
  return quoted.length > 0 ? quoted.join(", ") : null;
}

/** The user's setting first, then bb's monospace font, always with a Nerd Font symbol fallback. */
export function terminalFontFamily(setting: string, hostMono: string | null): string {
  return [fontList(setting) ?? NERD_FONTS, fontList(hostMono), SYMBOLS, GENERIC]
    .filter((part) => part !== null)
    .join(", ");
}
