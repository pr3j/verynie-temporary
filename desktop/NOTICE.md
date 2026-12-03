# Third-Party Notices

Verynie is built on the following open-source software. This file is a
starting point, not a substitute for legal review before distribution.
Run `cargo license` (Rust) and `npx license-checker` (JS) against the
actual locked dependency trees once `cargo build` / `npm install` have
run, and reconcile against this list before shipping.

## Fonts (bundled locally, see public/fonts/)

- **Bricolage Grotesque**: SIL Open Font License 1.1
  https://fonts.google.com/specimen/Bricolage+Grotesque
- **IBM Plex Sans**: SIL Open Font License 1.1
  https://fonts.google.com/specimen/IBM+Plex+Sans
- **IBM Plex Mono**: SIL Open Font License 1.1
  https://fonts.google.com/specimen/IBM+Plex+Mono

  The OFL permits bundling and redistribution (including in a commercial,
  closed-source app) provided the font's own OFL.txt travels with it and
  the font isn't sold on its own. Keep each family's OFL.txt in
  `public/fonts/` alongside its woff2 files.

## JavaScript / Frontend

- **React / React DOM**: MIT (Meta Platforms, Inc.)
- **lucide-react**: ISC
- **@tauri-apps/api** and **@tauri-apps/plugin-\***: MIT OR Apache-2.0 (Tauri Programme)
- **Vite**: MIT
- **Tailwind CSS**: MIT
- **TypeScript**: Apache-2.0

## Rust / Backend (src-tauri)

- **tauri** and official plugins (store, dialog, fs, updater): MIT OR Apache-2.0
- **serde**, **serde_json**: MIT OR Apache-2.0
- **reqwest**: MIT OR Apache-2.0
- **rusqlite** (with bundled SQLite): MIT (rusqlite); SQLite itself is public domain
- **keyring**: MIT OR Apache-2.0
- **auto-launch**: MIT (run-at-login / run-at-login-as-tray)
- **image**: MIT OR Apache-2.0 (native image decoding for full-resolution palette extraction)
- **rand**: MIT OR Apache-2.0 (k-means++ seeding)
- **base64**: MIT OR Apache-2.0
- **uuid**: MIT OR Apache-2.0
- **chrono**: MIT OR Apache-2.0
- **thiserror**: MIT OR Apache-2.0

## Verynie's own code and brand assets

The Verynie name, logo, color tokens, and application source are
proprietary to their owner unless a LICENSE file in this repository says
otherwise. See `/LICENSE`.
