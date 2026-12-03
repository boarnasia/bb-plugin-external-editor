import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { z } from "zod";
import type { rpcContract } from "./server.ts";
import type { EditorSettings } from "./settings.ts";

type Environment = z.infer<(typeof rpcContract)["environment"]["output"]>;
type Candidate = Environment["candidates"][number];

const COMMAND_TITLE = "External Editor: Open Prompt";
const SETTINGS_COMMAND_TITLE = "External Editor settings";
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
  field: { display: "flex", flexDirection: "column", gap: 6 },
  fieldTitle: { fontSize: 13, fontWeight: 500, color: "var(--foreground)" },
  hint: { fontSize: 12, color: "var(--muted-foreground)", lineHeight: 1.45 },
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
  code: { font: "12px var(--font-mono)" },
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
  border: `1px solid ${selected ? "var(--primary)" : "var(--border)"}`,
  background: selected ? "var(--primary)" : "var(--secondary)",
  color: selected ? "var(--primary-foreground)" : "var(--secondary-foreground)",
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

function Field(props: { title: string; htmlFor?: string; hints?: ReactNode[]; children: ReactNode }) {
  const { title, htmlFor, hints = [], children } = props;
  return (
    <div style={style.field}>
      {htmlFor ? (
        <label htmlFor={htmlFor} style={style.fieldTitle}>
          {title}
        </label>
      ) : (
        <span style={style.fieldTitle}>{title}</span>
      )}
      {children}
      {hints.map((hint, index) => (
        <span key={index} style={style.hint}>
          {hint}
        </span>
      ))}
    </div>
  );
}

const Code = ({ children }: { children: ReactNode }) => <code style={style.code}>{children}</code>;

function InstalledEditors(props: { path: string; candidates: Candidate[] | null; onPick(candidate: Candidate): void }) {
  const { path, candidates, onPick } = props;
  return (
    <Field
      title="Installed editors"
      hints={[candidates === null ? "Looking for editors on the bb server…" : "Click one to fill in Path and Arguments. Greyed-out editors were not found."]}
    >
      <div style={style.chips}>
        {candidates?.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            style={chip(candidate.path !== null, candidate.path !== null && candidate.path === path.trim())}
            disabled={candidate.path === null}
            title={candidate.path ?? "Not found on the bb server"}
            aria-pressed={candidate.path !== null && candidate.path === path.trim()}
            onClick={() => onPick(candidate)}
          >
            {candidate.path !== null && candidate.path === path.trim() ? `✓ ${candidate.label}` : candidate.label}
          </button>
        ))}
      </div>
    </Field>
  );
}

function pathHint(path: string, env: Environment | null): ReactNode {
  if (path.trim() !== "") return "A full path, or a command name on the bb server’s PATH. Do not add quotes, even if it has spaces.";
  if (env === null) return "Empty: the first editor found on the bb server is used.";
  const tried = env.autoEditors.join(", ");
  return env.autoEditor ? (
    <>
      Empty: the first of {tried} found is used. Now: {env.autoEditor.label} (<Code>{env.autoEditor.path}</Code>).
    </>
  ) : (
    <>Empty: the first of {tried} found is used, but none is installed. Set a path to use the editor.</>
  );
}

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
  const [suggested, setSuggested] = useState<string | null>(null);

  // 一覧の取得は権限ダイアログを出すので、欄を操作したときに限る。
  const load = () => {
    if (fonts !== null) return;
    void installedFonts().then((list) => {
      setFonts(list ?? []);
      const nerd = list?.find((name) => /nerd font/i.test(name));
      if (value.trim() === "" && nerd) {
        onChange(nerd);
        setSuggested(nerd);
      }
    });
  };
  const query = filter.trim().toLowerCase();
  const matches = (fonts ?? []).filter((name) => !query || name.toLowerCase().includes(query));
  const hints: ReactNode[] = [
    fonts !== null && fonts.length === 0
      ? "This browser cannot list installed fonts. Type a font name."
      : "Pick an installed font or type its name.",
    "Needed because the editor runs in bb’s built-in terminal (xterm.js), not in your own terminal app, so its font settings do not apply.",
    <>
      Empty: <Code>{FALLBACK_FONT}</Code>, then other common Nerd Fonts.
    </>,
  ];
  if (suggested !== null && suggested === value) hints.unshift(`Filled in ${suggested}, the first installed Nerd Font. Save to keep it.`);

  return (
    <Field title="Terminal font" htmlFor="external-editor-font" hints={hints}>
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
              <div style={{ ...style.hint, padding: "6px 8px" }}>No installed font matches. The name you typed is used as-is.</div>
            )}
          </div>
        )}
      </div>
    </Field>
  );
}

function CommandRow(props: { title: string; description: string; keys?: string[] }) {
  return (
    <div style={style.row}>
      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ font: "13px var(--font-mono)", color: "var(--foreground)" }}>{props.title}</span>
        <span style={style.hint}>{props.description}</span>
      </div>
      {props.keys && <Keys keys={props.keys} />}
    </div>
  );
}

const SAVED_MESSAGE_MS = 2500;

export function SettingsSection() {
  const rpc = useRpc<typeof rpcContract>();
  const [settings, setSettings] = useState<EditorSettings | null>(null);
  const [saved, setSaved] = useState<EditorSettings | null>(null);
  const [env, setEnv] = useState<Environment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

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

  useEffect(() => {
    if (!justSaved) return;
    const timer = window.setTimeout(() => setJustSaved(false), SAVED_MESSAGE_MS);
    return () => window.clearTimeout(timer);
  }, [justSaved]);

  if (settings === null || saved === null) return <div style={style.hint}>{error ?? "Loading settings…"}</div>;

  const client = navigator.userAgent.includes("Electron") ? "Desktop app" : "Web";
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);
  const update = (patch: Partial<EditorSettings>) => {
    setSettings({ ...settings, ...patch });
    setJustSaved(false);
  };
  const save = () => {
    setSaving(true);
    setError(null);
    rpc
      .call("saveSettings", settings)
      .then(
        (value) => {
          setSaved(value);
          setSettings(value);
          setJustSaved(true);
        },
        (reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)),
      )
      .finally(() => setSaving(false));
  };
  const buttonStyle = (primary: boolean, enabled: boolean): CSSProperties => ({
    padding: "6px 14px",
    fontSize: 13,
    lineHeight: "20px",
    borderRadius: 6,
    border: primary ? "none" : "1px solid var(--border)",
    background: primary ? "var(--primary)" : "transparent",
    color: primary ? "var(--primary-foreground)" : "var(--foreground)",
    opacity: enabled ? 1 : 0.5,
    cursor: enabled ? "pointer" : "default",
  });

  return (
    <div style={style.stack}>
      <Panel
        title="Environment"
        sub="The editor runs on the bb server, so paths and installed editors below refer to the server."
      >
        <div style={style.badges}>
          <span style={style.badge}>Client: {client}</span>
          <span style={style.badge}>Server OS: {env ? `${env.osName} ${env.osVersion}` : "…"}</span>
          <span style={style.badge}>Login shell: {env ? env.shell ?? "unknown" : "…"}</span>
        </div>
      </Panel>

      <Panel title="Shortcut and command" sub="Open the draft with a key, or from bb’s command list.">
        <CommandRow
          title={COMMAND_TITLE}
          description="Opens the draft in the terminal editor. Ctrl+G is the default; change it in Settings › Keyboard."
          keys={DEFAULT_SHORTCUT}
        />
        <CommandRow title={SETTINGS_COMMAND_TITLE} description="Opens this page. Added by bb." />
      </Panel>

      <Panel title="Terminal editor" sub="The editor that opens the draft inside bb’s terminal.">
        <InstalledEditors
          path={settings.path}
          candidates={env?.candidates ?? null}
          onPick={(candidate) => candidate.path && update({ path: candidate.path, args: candidate.args })}
        />
        <Field title="Path" htmlFor="external-editor-path" hints={[pathHint(settings.path, env)]}>
          <input
            id="external-editor-path"
            style={style.input}
            value={settings.path}
            spellCheck={false}
            placeholder={env?.autoEditor?.path ?? "/opt/homebrew/bin/nvim"}
            onChange={(event) => update({ path: event.target.value })}
          />
        </Field>
        <Field
          title="Arguments"
          htmlFor="external-editor-args"
          hints={[
            <>
              <Code>%p</Code> becomes the draft file; without it, the file is added at the end. Quote an argument
              that has spaces, and write <Code>%%</Code> for a literal %.
            </>,
          ]}
        >
          <input
            id="external-editor-args"
            style={style.input}
            value={settings.args}
            spellCheck={false}
            onChange={(event) => update({ args: event.target.value })}
          />
        </Field>
        <FontField value={settings.fontFamily} onChange={(fontFamily) => update({ fontFamily })} />
      </Panel>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 10 }}>
        {error ? (
          <span style={style.error}>{error}</span>
        ) : dirty ? (
          <span style={style.hint}>Unsaved changes</span>
        ) : (
          justSaved && <span style={style.hint}>Saved</span>
        )}
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={() => {
            setSettings(saved);
            setError(null);
          }}
          style={buttonStyle(false, dirty && !saving)}
        >
          Revert
        </button>
        <button type="button" disabled={!dirty || saving} onClick={save} style={buttonStyle(true, dirty && !saving)}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
