# Product and engineering decisions

## Current release candidate

1. **Keep the existing modular monolith.** React/Vite web, Express API, shared Zod types, and SQLite remain in place. The verified scheduler and extraction review flow were retained.
2. **Every student API route requires a verified session.** Tenant identity comes from the session, never `x-profile-id` or a shared default. State-changing requests also check origin/fetch metadata.
3. **Public demo is a synthetic sandbox.** The landing-page Demo Sandbox action creates a session for the local demo profile. The optional `seed:demo` command generates a random password and prints it once only when it creates the account.
4. **Fixture extraction is the safe default in the UI.** A live provider requires explicit selection and configured credentials. Fixture output is labeled as a bundled sample, not model output.
5. **Notice capture requires human review.** Extraction drafts do not create tasks or events until the student confirms selected items.
6. **Scheduling stays deterministic.** Fixed events and locked sessions are inputs; plan preview is separate from plan apply. Applying a stale revision is rejected.
7. **No auto-send, deployment, or public release.** Live AI, production mail, hosting, domain/TLS, legal/privacy review, and public deployment remain operator-controlled gates.
8. **No decorative WebGL dependency.** The landing-page perspective effect uses CSS and reduced-motion handling; dense authenticated workflows remain flat and readable.

## Follow-up required

- Rehearse migration and backup/restore on a copy of the existing local database.
- Run visual and keyboard checks at required phone widths, with screen-reader follow-up.
- Configure a production email transport and verify reset delivery without exposing tokens in responses.
- Complete a privacy/retention review before accepting real student data.
- Confirm the chosen live AI provider, model, data-processing terms, and cost limits before enabling it in a public environment.
