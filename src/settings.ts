import { z } from "zod";
import { expandArguments, explicitEditor, splitArguments, type EditorCommand } from "./editor-launch.ts";

const text = z.string().max(4096);
const args = text.refine(
  (value) => {
    try {
      splitArguments(value);
      return true;
    } catch {
      return false;
    }
  },
  { message: "Unclosed quote in the arguments" },
);

export const settingsSchema = z.object({ path: text, args, fontFamily: text }).strict();
export type EditorSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: EditorSettings = { path: "", args: "%p", fontFamily: "" };

/** Stored values that no longer parse, such as an older shape, fall back to the defaults. */
export function loadSettings(stored: unknown): EditorSettings {
  const parsed = settingsSchema.safeParse(stored);
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

/** The terminal editor from the settings; an empty path lets the launcher pick the first editor found. */
export function editorCommand(settings: EditorSettings, file: string): EditorCommand {
  const argv = explicitEditor({ editorPath: settings.path, editorArgs: settings.args }, file);
  return argv ? { kind: "explicit", argv } : { kind: "auto", args: expandArguments(settings.args, file) };
}
