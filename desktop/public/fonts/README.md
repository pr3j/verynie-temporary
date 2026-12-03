Drop the woff2 files referenced by `src/styles/fonts.css` in this folder:

- BricolageGrotesque-Variable.woff2
- IBMPlexSans-Regular.woff2
- IBMPlexSans-Medium.woff2
- IBMPlexSans-SemiBold.woff2
- IBMPlexMono-Regular.woff2
- IBMPlexMono-Medium.woff2
- IBMPlexMono-SemiBold.woff2

Sources (SIL Open Font License; keep each OFL.txt alongside its font, see
`/NOTICE.md`):

- https://fonts.google.com/specimen/Bricolage+Grotesque
- https://fonts.google.com/specimen/IBM+Plex+Sans
- https://fonts.google.com/specimen/IBM+Plex+Mono

Until these are added, the app falls back to the OS default sans/mono stack.
It still works, it just won't be pixel-identical to the web build.
