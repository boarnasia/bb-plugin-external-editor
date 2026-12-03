import { describe, expect, it } from "vitest";
import { explicitEditor, splitArguments } from "./editor-launch.ts";

describe("splitArguments", () => {
  it("splits on whitespace and keeps quoted words together", () => {
    expect(splitArguments("  --wait   -n ")).toEqual(["--wait", "-n"]);
    expect(splitArguments(`--title "a b" 'c d' --file="%p x" ""`)).toEqual([
      "--title", "a b", "c d", "--file=%p x", "",
    ]);
    expect(splitArguments("C:\\a\\b")).toEqual(["C:\\a\\b"]);
    expect(() => splitArguments(`--title "a`)).toThrow("Unclosed quote");
  });
});

describe("explicitEditor", () => {
  const file = "/tmp/a b/prompt.md";
  const path = "/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl";

  it("uses the whole trimmed path as one executable and replaces %p", () => {
    expect(explicitEditor({ editorPath: `  ${path} `, editorArgs: "--wait %p" }, file)).toEqual([
      path, "--wait", file,
    ]);
    expect(explicitEditor({ editorPath: path, editorArgs: "--goto=%p:1 100%%" }, file)).toEqual([
      path, `--goto=${file}:1`, "100%",
    ]);
  });

  it("appends the file when %p is missing", () => {
    expect(explicitEditor({ editorPath: path, editorArgs: "" }, file)).toEqual([path, file]);
    expect(explicitEditor({ editorPath: path, editorArgs: "-w %%p" }, file)).toEqual([path, "-w", "%p", file]);
  });

  it("returns null without a path, so the launcher picks an editor", () => {
    expect(explicitEditor({ editorPath: "  ", editorArgs: "--wait %p" }, file)).toBeNull();
  });
});
