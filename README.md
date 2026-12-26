# Office Strike

LAN browser FPS. The host's browser runs the match; a Cloudflare Worker serves the page and room codes.

```bash
npm ci
npm run build && npm run signal   # http://localhost:8787
npm test && npm run typecheck
npm run e2e                       # needs: npx playwright install chromium
```

Layout: `src/core` game rules (no DOM or network), `src/content` weapons and maps,
`src/net` WebRTC, `src/host` host game, `src/client` screen and controls, `signal` room codes.

Add a control: one line in `src/client/controls/actions.ts` (it appears on the Controls page and players
can rebind it), then what it does in `src/client/input.ts`. Saved keys live in the browser (`fps.keys`).

Add a weapon: a file in `src/content/weapons` and a line in its `index.ts`, plus its model and hold
pose in `src/client/scene` (`assets.ts`, `viewModel.ts`). Add a map: a file in `src/content/maps` and a
line in its `index.ts`.

Add a throwable (banana, brick, ...): a file in `src/content/throwables` (damage, how many at spawn,
sound, a model or a plain block) and one entry in its `index.ts`. A model goes in `public/assets/models`.

Add an object (car, barrel, ...): put `<id>.glb` in `public/assets/models` (metres, long side on x, base
at y=0, centred), add one line with its collision shape in `src/content/props.ts`, then place it in a map
with `b.prop(id, x, z, turn)`. Credit it in `public/assets/LICENSES.md`.

Two laptops on one Wi-Fi (not tested yet): `npm run signal -- --ip 0.0.0.0`, then both open
`http://<host-laptop-ip>:8787`.

## Hosting on Vercel

The site is static. `api/server.ts` serves room codes over WebSockets and needs Redis (`REDIS_URL`).
Deploy with `vercel --prod`. `signal/worker.ts` stays as the Cloudflare version and for local `npm run signal`.

## License

Code: MIT (see `LICENSE`). Models, textures and skies in `public/assets` keep their own licenses,
listed in `public/assets/LICENSES.md`.
