# fps-shooting

LAN browser FPS. The host's browser runs the match; a Cloudflare Worker serves the page and room codes.

```bash
npm ci
npm run build && npm run signal   # http://localhost:8787
npm test && npm run typecheck
npm run e2e                       # needs: npx playwright install chromium
```

Layout: `src/core` game rules (no DOM or network), `src/content` weapons and maps,
`src/net` WebRTC, `src/host` host game, `src/client` screen and controls, `signal` room codes.

Testing on two laptops needs an https address, so deploy the Worker first.
