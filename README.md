# tv.ze.gs

This is a small web app for home control.
It uses Vue 3 and Vite.
Build output is one file: `dist/index.html`.

## Tech stack
- Vue 3 (Composition API)
- Vite
- vite-plugin-singlefile
- Vitest with jsdom
- JavaScript (no TypeScript)

## Main files
- `index.html`: Vite entry
- `src/main.js`: starts Vue
- `src/App.vue`: UI template
- `src/*.js`: app logic modules
- `src/styles.css`: styles
- `vite.config.js`: Vite config
- `tests/*.test.js`: unit tests

## Install
```bash
npm install
```

## Test
```bash
npm test
```

## Build
```bash
npm run build
```

Output:
- `dist/index.html` (CSS and JS are inlined)

## Notes
- If you use images/files, inline them if you want one true single HTML file.
- Avoid dynamic imports for single-file output.
- External API URLs are not inlined.

## WebMCP tools
The page registers read-only [WebMCP](https://developer.chrome.com/docs/ai/webmcp) tools, so an AI agent in the browser can read the remote panel without clicking.
They never press a button or send a command to the TV.
- `list_remote_buttons`: the remote buttons grouped as on screen, with the key each one sends (`group` filters by group name)
- `get_remote_status`: whether the API token is saved in this browser, and how many buttons the panel has (the panel cannot know if the TV is on)

Code: `src/webmcp.js` (shared helper) and `src/webmcp-tools.js` (tools).
WebMCP is a Chrome origin trial: it works with the Chrome flag or an origin-trial token. Other browsers are not affected.

## Deploy
CI should run:
- `npm test`
- `npm run build`

Then deploy `dist/`.
