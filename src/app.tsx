import { definePluginApp } from "@get-bb/plugin-sdk/app";
import "@xterm/xterm/css/xterm.css";
import { openEditor, type EditorHandle } from "./editor-window.ts";
import { createRpc } from "./rpc.ts";
import { SettingsSection } from "./settings-section.tsx";

const PLUGIN_ID = "external-editor";

export default definePluginApp((app) => {
  let editor: EditorHandle | null = null;

  app.composer.experimental_registerCommand({
    id: "edit-draft",
    title: "External Editor: Open Prompt",
    defaultShortcut: { key: "g", control: true },
    run({ composer }) {
      if (editor) return editor.focus();
      const { scope } = composer;
      if (scope.kind !== "thread" && scope.kind !== "new-thread") return;
      editor = openEditor({
        pluginId: PLUGIN_ID,
        threadId: scope.kind === "thread" ? scope.threadId : null,
        composer,
        rpc: createRpc(PLUGIN_ID),
        onClosed: () => {
          editor = null;
        },
      });
    },
  });

  app.slots.settingsSection({ id: "editor", component: SettingsSection });

  // content script が有効な間は plugin の CSS が読み込まれ、後始末の機会も得られる。
  app.contentScripts.register({
    id: "editor-lifecycle",
    mount: () => () => editor?.dispose(false),
  });
});
