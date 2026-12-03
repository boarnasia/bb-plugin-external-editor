import { describe, expect, it } from "vitest";
import { parseLookup } from "./editor-detect.ts";
import { DEFAULT_SETTINGS, editorCommand, loadSettings, settingsSchema } from "./settings.ts";

const file = "/tmp/a b/prompt.md";
const settings = (patch: object) => ({ ...DEFAULT_SETTINGS, ...patch });

describe("settings", () => {
  it("falls back to the defaults for missing, invalid or older stored values", () => {
    expect(loadSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings({ path: 1 })).toEqual(DEFAULT_SETTINGS);
    const older = { mode: "gui", cli: { path: "nvim", args: "%p" }, gui: { path: "cot", args: "--wait %p" }, fontFamily: "" };
    expect(loadSettings(older)).toEqual(DEFAULT_SETTINGS);
  });

  it("rejects unknown fields, unclosed quotes and long values", () => {
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, command: "x" }).success).toBe(false);
    expect(settingsSchema.safeParse(settings({ args: '"%p' })).success).toBe(false);
    expect(settingsSchema.safeParse(settings({ fontFamily: "x".repeat(4097) })).success).toBe(false);
  });

  it("runs the editor path with its arguments", () => {
    expect(editorCommand(settings({ path: "/Apps/My Editor/nvim", args: "-u NONE %p" }), file)).toEqual({
      kind: "explicit",
      argv: ["/Apps/My Editor/nvim", "-u", "NONE", file],
    });
  });

  it("lets the launcher choose the editor when the path is empty", () => {
    expect(editorCommand(settings({ path: "  ", args: "-u NONE %p" }), file)).toEqual({
      kind: "auto",
      args: ["-u", "NONE", file],
    });
  });
});

describe("parseLookup", () => {
  it("keeps absolute paths only and ignores other shell output", () => {
    const output = ["Welcome to zsh", "path\tnvim\t/opt/homebrew/bin/nvim", "path\tvi\tvi"].join("\n");
    expect([...parseLookup(output)]).toEqual([["nvim", "/opt/homebrew/bin/nvim"]]);
  });
});
