import { describe, expect, it } from "vitest";
import { parseLookup } from "./editor-detect.ts";
import { DEFAULT_SETTINGS, editorCommand, loadSettings, settingsSchema } from "./settings.ts";

const file = "/tmp/a b/prompt.md";
const settings = (patch: object) => ({ ...DEFAULT_SETTINGS, ...patch });

describe("settings", () => {
  it("falls back to the defaults for missing or invalid stored values", () => {
    expect(loadSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings({ mode: "cli" })).toEqual(DEFAULT_SETTINGS);
  });

  it("rejects unknown fields, unclosed quotes and long values", () => {
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, command: "x" }).success).toBe(false);
    expect(settingsSchema.safeParse(settings({ cli: { path: "nvim", args: '"%p' } })).success).toBe(false);
    expect(settingsSchema.safeParse(settings({ fontFamily: "x".repeat(4097) })).success).toBe(false);
  });

  it("builds the command from the chosen mode", () => {
    const both = { cli: { path: "nvim", args: "%p" }, gui: { path: "/Apps/My Editor/cot", args: "--wait %p" } };
    expect(editorCommand(settings({ ...both, mode: "cli" }), file)).toEqual({ kind: "explicit", argv: ["nvim", file] });
    expect(editorCommand(settings({ ...both, mode: "gui" }), file)).toEqual({
      kind: "explicit",
      argv: ["/Apps/My Editor/cot", "--wait", file],
    });
    expect(editorCommand(settings({ ...both, mode: "system" }), file)).toEqual({ kind: "system" });
  });

  it("passes the terminal editor's arguments to $EDITOR", () => {
    const env = (args: string) => editorCommand(settings({ mode: "env", cli: { path: "", args } }), file);
    expect(env("%p")).toEqual({ kind: "env", args: [file] });
    expect(env("-u NONE %p")).toEqual({ kind: "env", args: ["-u", "NONE", file] });
  });

  it("refuses to start with an empty path in cli or gui mode", () => {
    expect(() => editorCommand(settings({ mode: "gui" }), file)).toThrow("GUI editor path");
    expect(() => editorCommand(settings({ mode: "cli" }), file)).toThrow("terminal editor path");
  });
});

describe("parseLookup", () => {
  it("keeps absolute paths only and ignores other shell output", () => {
    const output = [
      "Welcome to zsh",
      "path\tnvim\t/opt/homebrew/bin/nvim",
      "path\tvi\tvi",
      "editor\tnvim -u NONE",
    ].join("\n");
    const { paths, editorEnv } = parseLookup(output);
    expect([...paths]).toEqual([["nvim", "/opt/homebrew/bin/nvim"]]);
    expect(editorEnv).toBe("nvim -u NONE");
  });

  it("reports an empty EDITOR as not set", () => {
    expect(parseLookup("editor\t\n").editorEnv).toBeNull();
  });
});
