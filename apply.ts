import type { PluginComposerApi } from "@get-bb/plugin-sdk/app";

export type ApplyResult = "applied" | "changed" | "mentions" | "unavailable";

/** Replaces the draft only if it still is what the editor started from. Never submits. */
export function applyDraft(
  composer: Pick<PluginComposerApi, "replace">,
  baseline: string,
  text: string,
): ApplyResult {
  let result: ApplyResult = "unavailable";
  try {
    // 確認と置換を updater 内で行い、間に入力欄が変わる余地をなくす。
    composer.replace((current) => {
      // mention は文字位置で管理されるので、全文を置き換えると壊れる。
      if (current.mentions.length > 0) result = "mentions";
      else if (current.text !== baseline) result = "changed";
      else {
        result = "applied";
        return { text, mentions: [] };
      }
      return current;
    });
  } catch (error) {
    console.warn("[external-editor] could not update the draft", error);
    return "unavailable";
  }
  return result;
}
