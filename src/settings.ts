import { z } from "zod";
import { expandArguments, explicitEditor, splitArguments, type EditorCommand } from "./editor-launch.ts";

export const EDITOR_MODES = ["cli", "gui", "env", "system"] as const;
export type EditorMode = (typeof EDITOR_MODES)[number];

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
const editor = z.object({ path: text, args }).strict();

export const settingsSchema = z
  .object({
    mode: z.enum(EDITOR_MODES),
    cli: editor,
    gui: editor,
    fontFamily: text,
  })
  .strict();
export type EditorSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: EditorSettings = {
  mode: "env",
  cli: { path: "", args: "%p" },
  gui: { path: "", args: "--wait %p" },
  fontFamily: "",
};

/** Stored values that no longer parse fall back to the defaults instead of breaking Ctrl+G. */
export function loadSettings(stored: unknown): EditorSettings {
  const parsed = settingsSchema.safeParse(stored);
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

const MODE_NAMES: Record<"cli" | "gui", string> = { cli: "terminal editor", gui: "GUI editor" };

/** The command for the saved mode. In mode `env`, the terminal editor's arguments follow `$EDITOR`. */
export function editorCommand(settings: EditorSettings, file: string): EditorCommand {
  if (settings.mode === "system") return { kind: "system" };
  if (settings.mode === "env") return { kind: "env", args: expandArguments(settings.cli.args, file) };
  const { path, args: editorArgs } = settings[settings.mode];
  const argv = explicitEditor({ editorPath: path, editorArgs }, file);
  if (argv === null) {
    throw new Error(`Set the ${MODE_NAMES[settings.mode]} path in the External Editor settings.`);
  }
  return { kind: "explicit", argv };
}
