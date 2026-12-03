# Verynie (desktop)

A Tauri v2 + Rust port of the Verynie color-intelligence web app. This
repo is the result of following the original
`Verynie-Tauri-Handoff-Prompt.md`, steps 1-5 of that doc's build order
are scaffolded and wired below; **step 6 (packaging/signing) and the
"stretch" items are not started.**

**Important - read before building:** this project was assembled in a
sandbox with no network access, so `cargo build` / `npm install` /
`tauri dev` have **never actually been run** against it. Rust and
TypeScript code were written carefully and syntax-checked where
possible (see "What's actually been verified" below), but real compiler
errors -- wrong crate versions, a missed import, a Tauri v2 API detail
that drifted since training -- are likely on the first build. Budget a
Claude Code (or manual) session to run `cargo build` and `npm run build`,
read the real errors, and fix them. This is exactly the "why Claude
Code, not chat" reasoning from the original handoff doc -- it applies
here too, for the same reason.

## Roadmap (the actual current plan)

Work is proceeding in three deliberate phases, in this order:

1. **Finish every requested feature in JS/React** (Tauri shell, no
   engine logic in Rust yet). Tthis phase. Feature-complete as of this
   commit: all 25 engines ported, persistence, Projects/SQLite, native
   AI Assistant, secure keys, native save/open dialogs, theme
   import/export, and tray/close-to-tray/run-at-login.
2. **A serious UI/UX pass**, underway. Same JS/React, same Tauri
   shell. Goal: the app should feel approachable and calm on first
   launch despite being extremely feature-dense, a new user should
   never feel confused or overwhelmed, even though the tool underneath
   is genuinely powerful. So far:
   - **Sidebar redesigned**: the 25-item flat icon-only rail (no
     labels, just a wall of icons) is now a labeled, grouped list by
     default, "Start here", "Design & produce", "Check & compare",
     "Organize", "Automate", "Customize", "Learn", with a one-click
     compact mode (the original icon rail) for anyone who wants the
     screen space back. Auto-compacts on narrow windows.
   - **First-run Welcome modal**: shown once, ever (persisted, never
     forced again), plain-language framing of how the app is
     organized, three concrete "start here" picks, easy to dismiss.
   - **Overview rebuilt**: instead of dumping all 24 engines into one
     grid, it now leads with 3 curated "Start here" cards, then the
     rest grouped using the *same* taxonomy as the sidebar (one
     mental model, not two). Removed the dev-facing "25 of ~30 spec
     engines" / internal roadmap callout from the end-user screen,
     that kind of build-tracking language belongs here in the README,
     not in front of someone just trying to make a palette.
   - Still to do: empty-state pass, tooltips/contextual help review,
     visual hierarchy and spacing pass, and a general "does this look
     like something a beginner would bail on" review of the denser
     tabs (Labs, Batch, Plugins especially).
   - Small but real fixes along the way: Algorithm Labs' intro
     referenced an internal "research roadmap" that no longer exists
     anywhere in the UI (removed along with the Overview roadmap box)
    , rewritten to stand on its own, with an upfront "you don't need
     any of this to use Verynie well" for what's a genuinely academic
     topic. Plugins now says plainly, before anything else, that it's
     the one tab requiring code and that skipping it is fine. Cleaned
     up a few more leftover "saved in this browser" / "your browser
     tab" lines from the web build that no longer described this app
     accurately. Added a persistent "Getting started guide" button
     (top bar, next to Settings), previously, dismissing the Welcome
     modal once meant it was gone forever with no way back.
   - Empty-state audit: checked Workflows, Export Center, Assets, and
     Health Report specifically, all already handle their empty/first
     states well (clear CTAs, no jargon), so left alone rather than
     changing things that weren't broken.
   - **Bigger find**: every delete action in the app, saved
     palettes, themes, macros, plugins, assets, and Projects, fired
     instantly on a single click, with zero confirmation. Projects in
     particular is SQLite-backed now, so that delete is genuinely
     permanent with no undo. Added a proper in-app `ConfirmModal`
     (matching the rest of the design, not a jarring native OS dialog)
     and wired it into all six delete paths plus Reset Workspace,
     which previously used a raw `window.confirm()` that looked out of
     place next to an otherwise fully custom UI.
3. **Port engine logic from JS to Rust for performance**, last, only
   after the UI/UX is settled, and keeping that same UI/UX exactly as
   it lands from phase 2. Underway. **Important scope decision, made
   deliberately rather than converting everything literally:**
   Every engine was checked against how much data it actually
   processes. Harmony generation, Delta-E, health scoring, the named-
   color database (54 entries), batch conversion (≤500 hex codes),
   all operate on small N and are already comfortably sub-millisecond
   in JS. Moving these to Rust would add IPC round-trip latency for
   no real speed benefit, and would force currently-synchronous,
   live-interactive code (dragging the harmony wheel, typing a hex
   code, everywhere a value updates as you type) into async
   `invoke()` calls with loading states they don't currently need,
   which would make the app feel *slower*, not faster, and would
   break the "keep the same UI/UX" instruction this phase is supposed
   to honor.

   The one genuine exception is **image color extraction**: it's the
   only engine that touches real bulk data (potentially millions of
   pixels), and the JS version already works around that by
   downscaling to a 180px thumbnail before processing, meaning a
   naive Rust port of the *same* downscaled pipeline wouldn't even be
   a real win. So this went further: `src-tauri/src/color/extract.rs`
   is a faithful port of both extraction algorithms
   (`extractColorsFromImageData` and `extractColorsKMeans`/
   `kmeansLab`), but as a genuinely new capability, a "Full
   resolution" toggle in Extract (Tauri only) that analyzes the
   actual source image instead of the shrunk preview. That's a real
   quality improvement, not just the same result computed faster.

   Also ported, for correctness rather than speed: the **Adobe ASE
   binary encoder** (`src-tauri/src/color/ase.rs`), hand-rolled
   `DataView` byte-offset math in JS is easy to get subtly wrong, and
   Rust's explicit `to_be_bytes()` calls make each field's width and
   endianness hard to fumble. Export Center uses the native encoder
   in Tauri now, with the JS one kept as a fallback if the native call
   ever fails.

   `src-tauri/src/color/mod.rs` is the shared color-space math both
   of those build on (hex↔RGB↔XYZ↔Lab, ported line-for-line from the
   same functions in `App.tsx`) and includes real `#[cfg(test)]` unit
   tests, the foundation to extend from if a future engine turns out
   to need Rust after all.

   These aren't just "looks right on paper" tests, either: since this
   sandbox has no Rust toolchain to actually compile against, the
   strongest correctness check available was to run the **real**
   original JS conversion chain (hexToRgb -> rgbToXyz -> xyzToLab, and
   the frequency-bucket extraction algorithm) under Node on a set of
   test inputs, capture its exact numeric output, and bake those
   exact values into the Rust tests as assertions, `cargo test` will
   catch it immediately if the port ever drifts from what the app
   actually ships. The ASE encoder got the same treatment: the real
   `buildAseBuffer` was run under Node for a two-color palette,
   producing an exact 104-byte sequence, which is now asserted
   byte-for-byte in `ase.rs`'s test suite (and was independently
   re-derived through a Python stand-in of the Rust byte-layout logic
   before being baked in, to rule out a transcription mistake in the
   test itself).

   Everything else stays exactly as it was: JS, synchronous, instant.

## Quick start

Prerequisites (see https://tauri.app/start/prerequisites/ for full OS-specific setup):

- Node.js 18+
- Rust (via `rustup`)
- Platform build tools: Xcode Command Line Tools (macOS), Microsoft C++
  Build Tools + WebView2 (Windows), or `webkit2gtk` + friends (Linux --
  the Tauri prerequisites page has the exact package list per distro)

```bash
npm install
npm run tauri dev
```

That should open the app in a native window. If it doesn't compile
first try, see "First-build checklist" below.

## What's implemented

- **Feature parity port**: `Verynie.jsx` -> `src/App.tsx`, converted to
  `.tsx` with minimal changes (per the handoff: working logic wasn't
  rewritten for its own sake). All 25 engine tabs, the Inspector Dock,
  themes, and macros should render identically to the web build.
- **Persistence**: `window.storage` (which the web build already
  targeted, since it was written for the artifact sandbox) is polyfilled
  in `src/lib/storage.ts` using `tauri-plugin-store` -- a JSON file in
  the OS app-data directory. This covers saved palettes, saved themes,
  macros, the plugin library, the asset library, and UI state, with
  **zero changes needed** to the ported component for this part.
- **Projects -> SQLite**: real CRUD (`src-tauri/src/commands/projects.rs`
  + `src/lib/projects.ts`), per the handoff's specific call-out that
  Projects benefits from real querying. `VerynieApp`'s
  onSaveProject/onLoadProject/onDeleteProject/onImportProject now go
  through SQLite when running in Tauri.
- **AI Assistant, native**: the web build's
  `fetch("https://api.anthropic.com/...")` only worked inside
  Anthropic's artifact sandbox. It's replaced with a Tauri command
  (`src-tauri/src/commands/ai.rs`) that makes the same kind of request
  from Rust via `reqwest`, using a key read from the OS keychain.
  Supports Anthropic and OpenAI; add a key via the **Settings** gear
  icon in the top bar.
- **Secure key storage**: `src-tauri/src/commands/keys.rs`, via the
  `keyring` crate -- Keychain (macOS) / Credential Manager (Windows) /
  Secret Service (Linux). Keys never touch localStorage or the JS
  context; the frontend only ever learns whether a key is set.
- **Native Save As dialogs**: Export Center's ASE/PNG/CSS/etc. downloads
  and Projects import/export now use `tauri-plugin-dialog` +
  `tauri-plugin-fs` when running in Tauri (`src/lib/files.ts`), instead
  of the old Blob-download trick. The Blob fallback is kept for the
  browser-preview mode (see below).
- **App icons**: generated from `verynie.png` (repo root, transparent
  brand mark) at `src-tauri/icons/` (32/64/128/256px PNGs, a real Windows
  `.ico`, and a valid `.icns` for macOS). Regenerate with
  `npx tauri icon verynie.png` after any brand change.
- **Offline fonts**: `src/styles/fonts.css` declares local `@font-face`
  rules using the exact family names `App.tsx` already references, so
  once the font files are dropped in `public/fonts/` (see that folder's
  README), no App.tsx changes are needed either.
- **System tray, close-to-tray, run at login**
  (`src-tauri/src/commands/autostart.rs`, tray setup in `lib.rs`): a
  tray icon with Show/Quit, closing the window optionally hides to
  tray instead of quitting, and "run at login" / "run at login,
  straight to tray" are both toggles in **Settings**. Built on the
  `auto-launch` crate directly rather than `tauri-plugin-autostart`,
  specifically so the `--tray` launch argument (which decides whether
  a login-triggered launch shows the window or stays tray-only) is
  fully under our control rather than guessed at from an unfamiliar
  plugin API surface.
- **Theme import/export**: Theme Studio's live color editor + mini
  preview already existed in the web build; export (any saved theme,
  or whatever's live in the editor right now) and import (native Open
  dialog in Tauri, drag-and-drop file input in browser-preview mode)
  are new, so a theme can be saved to a file and shared/reused by
  someone else.
- **Native Open dialogs**: Projects and Theme import now use
  `tauri-plugin-dialog`'s native Open picker in Tauri (previously only
  Exports had gone native: Imports still used a plain
  `<input type="file">`, which worked but wasn't native).

## What's explicitly NOT done

- **History tab / undo-redo timeline** is intentionally left as
  in-memory `useReducer` state, exactly as it was in the web build (it
  wasn't cross-session-persisted there either -- only the *current*
  palette was). Migrating it to SQLite is a reasonable follow-up, but it
  touches `paletteReducer`, which is the app's single source of truth --
  not something to restructure blind, without a compiler in the loop.
- **Code signing / notarization** for macOS and Windows -- required if
  you intend to distribute outside your own machine. See
  https://tauri.app/distribute/sign/ per platform.
- **Auto-update** -- `tauri-plugin-updater` is registered in `lib.rs` but
  not configured with an update endpoint/keys yet.
- **Native menu bar, system tray, global shortcuts, multi-panel/floating
  windows** -- the "stretch" items from the handoff's step 7. Not
  started.
- **A LICENSE decision** -- see `/LICENSE`, which is deliberately left as
  a placeholder; that's a legal call, not a technical one.
- **Font files themselves** -- not bundled (no network access to fetch
  them from this environment). See `public/fonts/README.md`.

## First-build checklist

Things to check/fix, roughly in the order they'll bite:

1. **`cargo build` in `src-tauri/`** first, standalone, before `tauri
   dev` -- faster iteration on Rust errors alone. Likely trouble spots:
   - `keyring` crate: its default feature set (which OS backend it
     compiles in) has shifted across 2.x releases, especially the Linux
     Secret Service vs. plain-text-fallback backend. If it fails to
     build or panics with "no keyring backend", check
     https://docs.rs/keyring for current feature flags for your target
     and add them to `Cargo.toml`.
   - `rusqlite`'s `bundled` feature needs a C compiler available (cc/
     clang/MSVC) to build SQLite from source -- should already be present
     if you have the Rust toolchain + platform build tools installed.
   - **Tray/menu APIs** (`lib.rs`): `tauri::tray` and `tauri::menu` are
     one of the areas most likely to have drifted slightly across
     Tauri 2.x point releases (method names, closure signatures). If
     `cargo build` reports a mismatch here, check the current
     `tauri::tray::TrayIconBuilder` / `tauri::menu::Menu` docs for your
     installed version -- the `tray-icon` Cargo feature is already
     enabled.
   - **`on_window_event`'s store read** (`lib.rs`, close-to-tray): reads
     the store file directly via `tauri_plugin_store::StoreExt` rather
     than round-tripping to the frontend. This is the one spot in the
     Rust code most likely to need a signature tweak, double check
     `store.get()`'s return type/API against the installed
     `tauri-plugin-store` version.
   - **`auto-launch` crate** (`commands/autostart.rs`): re-enabling
     with different args (toggling "start minimized to tray" while
     "run at login" is already on) is written assuming the OS-level
     identity is keyed by app name, not by args, so it overwrites
     rather than duplicates the login entry. Worth a manual check on
     each platform the first time.
   - **`image` crate** (`color/extract.rs`): pinned with
     `default-features = false` plus an explicit format feature list
     (png/jpeg/webp/gif/bmp) to keep the binary smaller, if someone
     needs to extract from a format not in that list (tiff, avif),
     add its feature flag here.
2. **`npm install`** -- package.json pins reasonable version ranges but
   wasn't resolved against the real npm registry from this environment.
3. **`npm run tauri dev`** -- this is where any remaining TSX issues in
   the ported `App.tsx` will surface (missing prop, etc.).
4. **~~Regenerate the full icon set properly~~ Done.** Icons are
   regenerated from `verynie.png` at the repo root with:
   ```bash
   npx tauri icon verynie.png
   ```
   This regenerates everything in `src-tauri/icons/` including a
   correctly-encoded `.icns`, from the one transparent source PNG.
5. **Add the font files** -- see `public/fonts/README.md`. Until then the
   app falls back to the OS default sans/mono stack; it still works,
   it just won't be pixel-identical to the web build.
6. **Test AI Assistant end-to-end** with a real key in Settings -- the
   Rust <-> Anthropic/OpenAI request/response parsing in
   `src-tauri/src/commands/ai.rs` was written to match the web build's
   prompt/schema exactly, but has never actually round-tripped against
   the live API.

## What's actually been verified

Everything above was written carefully, but the strongest thing that
could actually be checked in this sandbox (no network, no Rust
toolchain) was: `src/App.tsx` passes a TypeScript **syntax** check
(`tsc --noEmit --noResolve`, i.e. parse-only, no type resolution) with
zero parse errors. That confirms the ported file is well-formed
JS/TSX -- it does *not* confirm it type-checks cleanly once real
`node_modules` are present, or that the Rust side compiles at all.
Treat everything else as "written to the best of available knowledge,
not compiler-verified."

## Project structure

```
verynie-desktop/
├── src/                        frontend (Vite + React + TS)
│   ├── App.tsx                   the ported Verynie.jsx, minimally edited
│   ├── main.tsx                   entry point -- installs window.storage before render
│   └── lib/
│       ├── storage.ts               window.storage polyfill (tauri-plugin-store)
│       ├── ai.ts                     AI Assistant -> native command wrapper
│       ├── keys.ts                    API key management (OS keychain)
│       ├── files.ts                    native Save As dialogs
│       ├── projects.ts                  SQLite Projects CRUD wrapper
│       └── tauri-env.ts                  isTauri() runtime check
├── src-tauri/                  backend (Rust)
│   ├── src/
│   │   ├── lib.rs                 app builder, plugin registration, command list
│   │   ├── db.rs                    SQLite connection + migrations
│   │   └── commands/
│   │       ├── ai.rs                   native AI HTTP call (reqwest)
│   │       ├── keys.rs                  OS keychain (keyring crate)
│   │       └── projects.rs               Projects CRUD (rusqlite)
│   ├── icons/                     app icons (generated from verynie.png)
│   ├── capabilities/default.json  Tauri v2 permission grants
│   └── tauri.conf.json            app config, window, bundle settings
└── public/fonts/                drop the OFL font files here (see its README)
```

## Brand identity (reference -- see the original handoff doc for full detail)

| Token | Dark theme | Light theme |
|---|---|---|
| canvas | `#111827` | `#F7F9FC` |
| primary | `#3D32B8` | `#1646A3` |
| accent | `#00C7C2` | `#7446E8` |

Fonts: Bricolage Grotesque (display), IBM Plex Sans (body), IBM Plex
Mono (all numeric/color-code data).
