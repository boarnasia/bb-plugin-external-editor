import { describe, expect, it } from "vitest";
import { applyDraft } from "./apply.ts";

function composer(text: string, mentions: unknown[] = []) {
  const initial = { text, mentions, attachments: ["file"] };
  const state: { draft: any } = { draft: initial };
  return {
    state,
    initial,
    replace(next: any) {
      state.draft = next(state.draft);
    },
  };
}

describe("applyDraft", () => {
  it("replaces an untouched draft, keeping newlines and omitting attachments", () => {
    const target = composer("a");
    expect(applyDraft(target, "a", "1\n\n  2\n日本語")).toBe("applied");
    // attachments を省略すると、bb は既存の添付を保持する。
    expect(target.state.draft).toEqual({ text: "1\n\n  2\n日本語", mentions: [] });
  });

  it("leaves a draft that changed or has mentions", () => {
    for (const [target, expected] of [
      [composer("edited meanwhile"), "changed"],
      [composer("a", [{ from: 0, to: 1 }]), "mentions"],
    ] as const) {
      expect(applyDraft(target, "a", "b")).toBe(expected);
      expect(target.state.draft).toBe(target.initial);
    }
  });

  it("reports a composer that is gone or never ran the updater", () => {
    const gone = {
      replace() {
        throw new Error("This composer is no longer available");
      },
    };
    expect(applyDraft(gone, "a", "b")).toBe("unavailable");
    expect(applyDraft({ replace() {} }, "a", "b")).toBe("unavailable");
  });
});
