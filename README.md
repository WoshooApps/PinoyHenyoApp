# Pinoy Henyo · Family Edition

The GitHub Pages frontend for a private family guessing game. Each team has a guesser and a helper. The game master controls the countdown and scoring.

## Layout

- `index.html` is the entry point.
- `js/` contains the interface, game rules and public OAuth client configuration.
- `css/` and `assets/` contain the styles, app icon and logo.
- `manifest.webmanifest` and `sw.js` provide home-screen and offline support.

Publish the root of the main branch. Keep relative URLs so the game works at the repository subpath. Bump the service worker cache version whenever the offline file layout changes.

The private Google Sheets database and Apps Script deployment are managed separately. Only public client configuration belongs in this repository. Never commit OAuth client secrets, tokens, private data or exported backups.
