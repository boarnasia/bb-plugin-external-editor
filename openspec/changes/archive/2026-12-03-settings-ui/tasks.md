## 1. Server

- [x] 1.1 Settings schema and kv storage (no migration, see design)
- [x] 1.2 RPC `getSettings`, `saveSettings`, `environment`
- [x] 1.3 Editor detection for macOS, Linux and Windows (`src/editor-detect.ts`)
- [x] 1.4 Launch by mode in `open`; error on empty path in `cli` or `gui`

## 2. Frontend

- [x] 2.1 Settings section component (`src/settings-section.tsx`) as in the design mockup
- [x] 2.2 Client kind detection
- [x] 2.3 Initial surface by mode in `editor-window.ts`

## 3. Verify

- [x] 3.1 Unit tests: schema, migration, launch by mode, detection parsing
- [x] 3.2 Check the settings page in the bb desktop app (browser not checked)
- [x] 3.3 Update README
