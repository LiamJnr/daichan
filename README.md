# DaiChan

Mobile-first anime fan chat. Vanilla JavaScript and CSS, Vite, Cloudflare Pages, Workers and SQLite-backed Durable Objects. No frontend runtime framework.

## Local development

Requires a current Node.js release (Node 22.12+ recommended).

1. Run `npm install`.
2. Copy `worker/.dev.vars.example` to `worker/.dev.vars` and replace both values with separate random secrets.
3. Run `npm run api` in one terminal and `npm run dev` in another.
4. Open the Vite URL in two separate browser profiles or on two devices. Complete the adult declaration and choose genres in each session.
5. Run `npm run build` to produce the static site in `dist`.

Vite proxies `/api` and WebSocket upgrades to Wrangler at port 8787. For phone testing over a LAN, open the Vite network URL. Use separate browser profiles for separate guest identities.

With both servers running, `npm run test:chat` checks guest sessions, matching, message delivery and reporting through the Vite proxy. Set `TEST_URL` to test another local environment.

## Deployment

1. Set `SESSION_SECRET` and `MODERATOR_TOKEN` as Worker secrets with Wrangler or in the Cloudflare dashboard. Never commit them.
2. Deploy the Worker with `npm run deploy:api`.
3. Create a Cloudflare Pages project with build command `npm run build` and output directory `dist`.
4. Add a Pages **Service binding** named `API` pointing to `daichan-api`. The Pages Function in `functions/api/[[path]].js` forwards requests to it.
5. Test session creation, two-device matching, WebSockets, skip, block and report on the deployed URL.

The Worker exposes `GET /api/reports` with `Authorization: Bearer <MODERATOR_TOKEN>` for private review. Reports include up to three recent messages from the reported participant. Restrict access to the token.

## Beta scope

The coordinator uses one Durable Object for the small beta, preferring shared genres when available. It keeps live chat out of an external database. Session cookies identify guests and support blocks across visits in the same browser. Clearing cookies can bypass guest blocks.

Neon is intentionally deferred until persistent accounts, profiles or friendships are needed. Durable Object storage currently holds blocks and reports.

Before inviting a public community, add Turnstile verification, stronger abuse and connection rate limits, moderator suspension tools, report triage and a documented retention/deletion policy. An 18+ declaration does not verify age. Review applicable privacy and safety obligations. Free-tier quotas can interrupt service; monitor usage before expanding.
