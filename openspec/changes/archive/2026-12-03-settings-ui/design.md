## Context

bb renders declarative settings (`bb.settings.define`) and plugin `settingsSection` components
on the same plugin page; a plugin cannot hide declared fields. Declarative string fields are
single-line inputs of fixed width.

## Goals / Non-Goals

Goals: one clear settings section; CLI and GUI editors configured separately; visible
environment; detected candidates on macOS, Linux and Windows.

Non-goals: remote hosts; editing arbitrary environment variables; installing editors.

## Decisions

- **Storage**: keep the values in `bb.storage.kv` under one key `settings`
  (`{ mode, cli: { path, args }, gui: { path, args }, fontFamily }`), validated with zod on
  the server. Declarative settings are removed, so only the custom section shows.
  Alternative: keep declarative settings and add the section; rejected because both sets of
  fields would show.
- **No migration**: a plugin can read declarative settings only by declaring them, and
  declared fields always show on the page. Old `editorPath`, `editorArgs` and `fontFamily`
  values are therefore not migrated; the first load uses mode `env` and the user re-enters
  paths once. Alternative: read bb's database directly; rejected as coupling to bb internals.
- **RPC**: `getSettings`, `saveSettings`, `environment`. The frontend sends only the settings
  object; the server validates it and still builds the command (path + split arguments + file)
  itself. Saving a path does not run it.
- **Detection** (server, cached for the page view, refreshed on demand):
  - CLI names resolved with `command -v` in the user's login shell (POSIX) or `where.exe`
    (Windows).
  - GUI editors: known CLI shims in PATH, plus known install paths:
    macOS app bundles under `/Applications` and `~/Applications`; Windows `%LOCALAPPDATA%`
    and `%ProgramFiles%`; Linux PATH only.
  - Each candidate carries its recommended arguments (`--wait %p`, `-w %p`, `%p`).
- **Client kind**: `navigator.userAgent` contains `Electron` for the desktop app.
- **Surface**: mode `cli` reveals the terminal immediately; mode `gui` keeps the card until an
  error; modes `env` and `system` keep today's alternate-screen detection.

## Risks / Trade-offs

- `bb.storage.kv` values are not visible in bb's generic settings export. Accepted.
- Detection runs a login shell, which can be slow; it runs only when the settings page opens.
