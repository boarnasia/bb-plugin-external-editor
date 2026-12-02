import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { z } from "zod";
import type { rpcContract } from "./server.ts";
import type { EditorMode, EditorSettings } from "./settings.ts";

type Environment = z.infer<(typeof rpcContract)["environment"]["output"]>;
type Candidate = Environment["candidates"][number];
type EditorKind = "cli" | "gui";

const COMMAND_TITLE = "External Editor: Open Prompt";
const DEFAULT_SHORTCUT = ["Ctrl", "G"];
const FALLBACK_FONT = "0xProto Nerd Font";

const MODES: { mode: EditorMode; title: string; hint: (env: Environment | null) => string }[] = [
  { mode: "cli", title: "Terminal (CLI)", hint: () => "nvim, vim, nano…" },
  { mode: "gui", title: "GUI app", hint: () => "VS Code, CotEditor…" },
  { mode: "env", title: "$EDITOR", hint: (env) => env?.editorEnv ?? "from your shell" },
  {
    mode: "system",
    title: "System default",
    hint: (env) => ({ darwin: "TextEdit", win32: "Notepad", linux: "vi" })[env?.platform ?? ""] ?? "OS default",
  },
];

const style = {
  stack: { display: "flex", flexDirection: "column", gap: 14 },
  panel: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    padding: 16,
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    background: "var(--card)",
    color: "var(--card-foreground)",
  },
  title: { margin: 0, fontSize: 14, fontWeight: 600 },
  sub: { fontSize: 12, color: "var(--muted-foreground)", marginTop: 2 },
  note: { fontSize: 12, color: "var(--muted-foreground)" },
  badges: { display: "flex", flexWrap: "wrap", gap: 8 },
  badge: {
    fontSize: 12,
    padding: "2px 10px",
    borderRadius: 999,
    border: "1px solid var(--border)",
    background: "var(--surface-recessed)",
  },
  modes: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 6 },
  label: { display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "var(--muted-foreground)" },
  input: {
    width: "100%",
    boxSizing: "border-box",
    font: "13px var(--font-mono)",
    padding: "7px 9px",
    border: "1px solid var(--input)",
    borderRadius: 6,
    background: "var(--background)",
    color: "var(--foreground)",
  },
  chips: { display: "flex", flexWrap: "wrap", gap: 6 },
  kbd: {
    font: "12px var(--font-mono)",
    padding: "2px 7px",
    borderRadius: 4,
    border: "1px solid var(--input)",
    borderBottomWidth: 2,
    background: "var(--secondary)",
    color: "var(--secondary-foreground)",
  },
  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: "8px 10px",
    borderRadius: 6,
    background: "var(--surface-recessed)",
  },
  callout: {
    fontSize: 12,
    padding: "8px 10px",
    borderRadius: 6,
    border: "1px solid var(--input)",
    background: "var(--surface-recessed)",
  },
  error: { fontSize: 12, color: "var(--destructive-text)" },
} satisfies Record<string, CSSProperties>;

const modeButton = (active: boolean): CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: 2,
  padding: 8,
  fontSize: 12,
  textAlign: "left",
  cursor: "pointer",
  borderRadius: "var(--radius)",
  border: `1px solid ${active ? "var(--brand)" : "var(--border)"}`,
  background: active ? "var(--accent)" : "transparent",
  color: "inherit",
});

const chip = (found: boolean, selected: boolean): CSSProperties => ({
  font: "12px var(--font-mono)",
  padding: "3px 8px",
  borderRadius: 6,
  border: `1px solid ${selected ? "var(--brand)" : "var(--border)"}`,
  background: selected ? "var(--accent)" : "var(--secondary)",
  color: "var(--secondary-foreground)",
  cursor: found ? "pointer" : "not-allowed",
  opacity: found ? 1 : 0.45,
  textDecoration: found ? "none" : "line-through",
});

function Panel({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section style={style.panel}>
      <div>
        <h3 style={style.title}>{title}</h3>
        {sub && <div style={style.sub}>{sub}</div>}
      </div>
      {children}
    </section>
  );
}

function Keys({ keys }: { keys: string[] }) {
  return (
    <span style={{ display: "flex", gap: 4 }}>
      {keys.map((key) => (
        <kbd key={key} style={style.kbd}>
          {key}
        </kbd>
      ))}
    </span>
  );
}

function DetectedEditors(props: {
  kind: EditorKind;
  path: string;
  candidates: Candidate[] | null;
  onPick(candidate: Candidate): void;
}) {
  const { kind, path, candidates, onPick } = props;
  return (
    <div style={style.label}>
      <span>{candidates === null ? "Looking for installed editors…" : "Detected editors — click to use"}</span>
      <div style={style.chips}>
        {candidates
          ?.filter((candidate) => candidate.kind === kind)
          .map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              style={chip(candidate.path !== null, candidate.path !== null && candidate.path === path.trim())}
              disabled={candidate.path === null}
              title={candidate.path ?? "Not found on this machine"}
              onClick={() => onPick(candidate)}
            >
              {candidate.label}
            </button>
          ))}
      </div>
    </div>
  );
}

const ARGS_LABEL = "Arguments (%p is the draft file; %% is a literal %)";

type LocalFontsWindow = Window & { queryLocalFonts?: () => Promise<{ family: string }[]> };

/** Installed font families from the browser, or null where the Local Font Access API is missing or denied. */
async function installedFonts(): Promise<string[] | null> {
  const query = (window as LocalFontsWindow).queryLocalFonts;
  if (!query) return null;
  try {
    return [...new Set((await query()).map((font) => font.family))].sort((a, b) => a.localeCompare(b));
  } catch {
    return null;
  }
}

function FontField(props: { value: string; onChange(value: string): void }) {
  const { value, onChange } = props;
  const [fonts, setFonts] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");

  // 一覧の取得は権限ダイアログを出すので、欄を操作したときに限る。
  const load = () => {
    if (fonts !== null) return;
    void installedFonts().then((list) => {
      setFonts(list ?? []);
      const nerd = list?.find((name) => /nerd font/i.test(name));
      if (value.trim() === "" && nerd) onChange(nerd);
    });
  };
  const query = filter.trim().toLowerCase();
  const matches = (fonts ?? []).filter((name) => !query || name.toLowerCase().includes(query));

  return (
    <div style={style.label}>
      <label htmlFor="external-editor-font">Terminal font (font name)</label>
      <div style={{ position: "relative" }}>
        <input
          id="external-editor-font"
          role="combobox"
          aria-expanded={open}
          aria-controls="external-editor-font-list"
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          style={style.input}
          value={value}
          placeholder={FALLBACK_FONT}
          onFocus={() => {
            load();
            setFilter("");
            setOpen(true);
          }}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            onChange(event.target.value);
            setFilter(event.target.value);
            setOpen(true);
          }}
        />
        {open && fonts !== null && fonts.length > 0 && (
          <div
            id="external-editor-font-list"
            role="listbox"
            style={{
              position: "absolute",
              zIndex: 5,
              left: 0,
              right: 0,
              top: "calc(100% + 4px)",
              maxHeight: 220,
              overflowY: "auto",
              padding: 4,
              border: "1px solid var(--input)",
              borderRadius: 6,
              background: "var(--popover)",
              color: "var(--popover-foreground)",
              boxShadow: "var(--shadow-md)",
            }}
          >
            {matches.map((name) => (
              <button
                key={name}
                type="button"
                role="option"
                aria-selected={name === value}
                // blur より先に選ぶため、mousedown で確定する。
                onMouseDown={(event) => {
                  event.preventDefault();
                  onChange(name);
                  setOpen(false);
                }}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  width: "100%",
                  textAlign: "left",
                  font: "13px var(--font-mono)",
                  padding: "6px 8px",
                  border: "none",
                  borderRadius: 4,
                  cursor: "pointer",
                  color: "inherit",
                  background: name === value ? "var(--accent)" : "transparent",
                }}
              >
                <span>{name}</span>
                {/nerd font/i.test(name) && <span style={{ ...style.badge, fontSize: 11 }}>Nerd Font</span>}
              </button>
            ))}
            {matches.length === 0 && (
              <div style={{ ...style.note, padding: "6px 8px" }}>
                No installed font matches. The name you typed will be used as-is.
              </div>
            )}
          </div>
        )}
      </div>
      <span>
        {fonts === null || fonts.length > 0
          ? "Pick from the fonts installed on this machine, or type to filter."
          : "This browser cannot list installed fonts. Type a font name."}
      </span>
      <span>
        Why this is needed: the editor runs inside bb’s built-in terminal (xterm.js), not your own terminal app,
        so your terminal’s font settings don’t carry over.
      </span>
      <span>Default: the first Nerd Font found on this machine; if none can be detected, {FALLBACK_FONT}.</span>
    </div>
  );
}

export function SettingsSection() {
  const rpc = useRpc<typeof rpcContract>();
  const [settings, setSettings] = useState<EditorSettings | null>(null);
  const [saved, setSaved] = useState<EditorSettings | null>(null);
  const [env, setEnv] = useState<Environment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    rpc.call("getSettings", null).then(
      (value) => {
        setSettings(value);
        setSaved(value);
      },
      (reason: unknown) => setError(String(reason)),
    );
    rpc.call("environment", null).then(setEnv, (reason: unknown) => setError(String(reason)));
    // useRpc は描画ごとに新しい client を返すので、依存に入れると入力のたびに保存済みの値へ戻る。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (settings === null) return <div style={style.sub}>{error ?? "Loading settings…"}</div>;

  const client = navigator.userAgent.includes("Electron") ? "Desktop app" : "Web";
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);
  const update = (patch: Partial<EditorSettings>) => setSettings({ ...settings, ...patch });
  const candidates = env?.candidates ?? null;
  const usesEnv = settings.mode === "env";
  const save = () => {
    setSaving(true);
    setError(null);
    rpc
      .call("saveSettings", settings)
      .then(
        (value) => setSaved(value),
        (reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)),
      )
      .finally(() => setSaving(false));
  };

  return (
    <div style={style.stack}>
      <Panel title="Environment" sub="What the plugin detected.">
        <div style={style.badges}>
          <span style={style.badge}>Client: {client}</span>
          <span style={style.badge}>Server OS: {env ? `${env.osName} ${env.osVersion}` : "…"}</span>
          <span style={style.badge}>Shell: {env ? env.shell ?? "unknown" : "…"}</span>
          <span style={style.badge}>$EDITOR: {env ? env.editorEnv ?? "not set" : "…"}</span>
        </div>
      </Panel>

      <Panel title="Shortcut and command" sub="Open the draft in your editor with a key, or from bb’s command list.">
        <div style={style.label}>
          <span>Keyboard shortcut</span>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <Keys keys={DEFAULT_SHORTCUT} />
            <span>Default. Change it in bb’s keyboard shortcut settings under “{COMMAND_TITLE}”.</span>
          </div>
        </div>
        <div style={style.label}>
          <span>Installed commands you can use</span>
          <div style={style.row}>
            <span style={{ font: "13px var(--font-mono)", color: "var(--foreground)" }}>{COMMAND_TITLE}</span>
            <Keys keys={DEFAULT_SHORTCUT} />
          </div>
        </div>
      </Panel>

      <Panel title="Editor to use" sub={`${DEFAULT_SHORTCUT.join("+")} opens the draft with this editor.`}>
        <div style={style.modes}>
          {MODES.map(({ mode, title, hint }) => (
            <button key={mode} type="button" style={modeButton(settings.mode === mode)} onClick={() => update({ mode })}>
              <span>{title}</span>
              <span style={style.sub}>{hint(env)}</span>
            </button>
          ))}
        </div>
      </Panel>

      {(settings.mode === "cli" || usesEnv) && (
        <Panel title="Terminal editor" sub="Runs inside the bb terminal window.">
          {usesEnv && (
            <div style={style.callout}>
              Using $EDITOR{env?.editorEnv ? ` (${env.editorEnv})` : ""}: the editor and path come from $EDITOR and
              can’t be changed here. Arguments and font still apply.
            </div>
          )}
          <fieldset
            disabled={usesEnv}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              margin: 0,
              padding: 0,
              border: "none",
              minWidth: 0,
              opacity: usesEnv ? 0.45 : 1,
            }}
          >
            <DetectedEditors
              kind="cli"
              path={settings.cli.path}
              candidates={candidates}
              onPick={(candidate) =>
                candidate.path && update({ cli: { path: candidate.path, args: candidate.args } })
              }
            />
            <label style={style.label}>
              Path
              <input
                style={style.input}
                value={usesEnv ? env?.editorEnv ?? "" : settings.cli.path}
                readOnly={usesEnv}
                spellCheck={false}
                placeholder={usesEnv ? "$EDITOR is not set" : "/opt/homebrew/bin/nvim"}
                onChange={(event) => update({ cli: { ...settings.cli, path: event.target.value } })}
              />
            </label>
          </fieldset>
          <label style={style.label}>
            {ARGS_LABEL}
            <input
              style={style.input}
              value={settings.cli.args}
              spellCheck={false}
              onChange={(event) => update({ cli: { ...settings.cli, args: event.target.value } })}
            />
          </label>
          <FontField value={settings.fontFamily} onChange={(fontFamily) => update({ fontFamily })} />
        </Panel>
      )}

      {settings.mode === "gui" && (
        <Panel
          title="GUI editor"
          sub="Opens in its own window; the terminal stays hidden. Keep the wait flag so bb knows when you close the file."
        >
          <DetectedEditors
            kind="gui"
            path={settings.gui.path}
            candidates={candidates}
            onPick={(candidate) => candidate.path && update({ gui: { path: candidate.path, args: candidate.args } })}
          />
          <label style={style.label}>
            Path
            <input
              style={style.input}
              value={settings.gui.path}
              spellCheck={false}
              placeholder="/usr/local/bin/code"
              onChange={(event) => update({ gui: { ...settings.gui, path: event.target.value } })}
            />
          </label>
          <label style={style.label}>
            {ARGS_LABEL}
            <input
              style={style.input}
              value={settings.gui.args}
              spellCheck={false}
              onChange={(event) => update({ gui: { ...settings.gui, args: event.target.value } })}
            />
          </label>
        </Panel>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 10 }}>
        {!dirty && !error && <span style={style.sub}>Saved</span>}
        {error && <span style={style.error}>{error}</span>}
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={save}
          style={{
            padding: "6px 14px",
            borderRadius: 6,
            border: "none",
            background: "var(--primary)",
            color: "var(--primary-foreground)",
            opacity: !dirty || saving ? 0.5 : 1,
            cursor: dirty && !saving ? "pointer" : "default",
          }}
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
