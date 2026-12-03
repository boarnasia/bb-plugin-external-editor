import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { z } from "zod";
import type { rpcContract } from "./server.ts";
import type { EditorSettings } from "./settings.ts";

type Environment = z.infer<(typeof rpcContract)["environment"]["output"]>;
type Candidate = Environment["candidates"][number];

const COMMAND_TITLE = "External Editor: Open Prompt";
const DEFAULT_SHORTCUT = ["Ctrl", "G"];
const FALLBACK_FONT = "0xProto Nerd Font";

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
  error: { fontSize: 12, color: "var(--destructive-text)" },
} satisfies Record<string, CSSProperties>;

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
  path: string;
  candidates: Candidate[] | null;
  onPick(candidate: Candidate): void;
}) {
  const { path, candidates, onPick } = props;
  return (
    <div style={style.label}>
      <span>{candidates === null ? "Looking for installed editors…" : "Detected editors — click to use"}</span>
      <div style={style.chips}>
        {candidates?.map((candidate) => (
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

      <Panel title="Terminal editor" sub="Runs inside the bb terminal window.">
        <DetectedEditors
          path={settings.path}
          candidates={candidates}
          onPick={(candidate) => candidate.path && update({ path: candidate.path, args: candidate.args })}
        />
        <label style={style.label}>
          Path (empty: the first of {env?.platform === "win32" ? "nvim, vim, nano, edit" : "nvim, vim, nano, vi"} found)
          <input
            style={style.input}
            value={settings.path}
            spellCheck={false}
            placeholder="/opt/homebrew/bin/nvim"
            onChange={(event) => update({ path: event.target.value })}
          />
        </label>
        <label style={style.label}>
          {ARGS_LABEL}
          <input
            style={style.input}
            value={settings.args}
            spellCheck={false}
            onChange={(event) => update({ args: event.target.value })}
          />
        </label>
        <FontField value={settings.fontFamily} onChange={(fontFamily) => update({ fontFamily })} />
      </Panel>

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
