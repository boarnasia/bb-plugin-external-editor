import { describe, expect, it } from "vitest";
import { terminalFontFamily } from "./font.ts";

describe("terminalFontFamily", () => {
  it("puts the setting first and keeps the symbol fallback", () => {
    const family = terminalFontFamily('"Hack Nerd Font"', "Menlo");
    expect(family.startsWith('"Hack Nerd Font", "Menlo", "Symbols Nerd Font Mono"')).toBe(true);
  });

  it("uses common Nerd Fonts without a setting and skips an unresolved host font", () => {
    const family = terminalFontFamily("  ", "var(--font-code)");
    expect(family.startsWith('"0xProto Nerd Font", "JetBrainsMono Nerd Font Mono"')).toBe(true);
    expect(family).not.toContain("var(");
    expect(family).toContain('"Symbols Nerd Font Mono"');
  });

  it("quotes unquoted names but not generic families", () => {
    expect(terminalFontFamily("0xProto Nerd Font Mono, 'Hack', monospace", null)).toMatch(
      /^"0xProto Nerd Font Mono", 'Hack', monospace, /,
    );
  });

  it("ignores values that could end the declaration", () => {
    for (const bad of ["x; color: red", "x}", "<b>", "a\\\\"]) {
      expect(terminalFontFamily(bad, null)).not.toContain(bad);
    }
  });
});
