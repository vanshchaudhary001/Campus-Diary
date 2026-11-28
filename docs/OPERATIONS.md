# Local operations and launch handoff

## Local run

1. Install the documented Node.js/npm versions and run `npm install`.
2. Copy `.env.example` to `.env` only if a local `.env` does not already exist. Do not overwrite the existing file or place real values in Git.
3. For an offline run, set `AI_MODE=demo`; set `DATABASE_PATH` to a local SQLite file under `data/`.
4. Run `npm run build`, then `npm start`. The default host is loopback (`127.0.0.1`) and the default port is 4000.
5. Use the Demo Sandbox button or run `npm run seed:demo` to create an optional password-based demo login. A newly generated password is printed once to the terminal.
6. Run `npm test`. For fixture smoke checks, use a fresh database and the already-running server: `node scripts/smoke.mjs http://127.0.0.1:4000`.

The smoke script writes synthetic demo records. Do not run it against a database containing student data. Use a separate file path for validation.

## Production activation remains unverified

- Configure `AI_MODE=live` and the chosen server-side provider/model explicitly. Keep credentials out of browser bundles and Git. Live notice text, images, or copilot context may be sent to the configured provider.
- Configure a mail transport. Until then, password recovery is local-demo-only; production HTTP responses never return reset tokens.
- Place the API behind TLS and a same-origin reverse proxy, set the production origin allowlist, verify secure cookies and forwarding headers, and test session revocation.
- Configure persistent SQLite storage or select a production database, then rehearse migrations and restore from backup on a copy.
- Add structured error monitoring and cost/abuse controls appropriate to the host; no external monitoring is currently configured.
- Complete privacy/retention and legal review. Do not claim statutory compliance or institutional affiliation.

No public deployment, real-user email, live model request, or public sharing is authorized by this handoff.
