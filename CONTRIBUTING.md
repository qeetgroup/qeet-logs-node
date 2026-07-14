# Contributing

Thanks for helping improve the Qeet Logs Node SDK.

## Ground rules

- **Zero third-party runtime dependencies.** The SDK uses the Node runtime only
  (`fetch`, `node:http`/`node:https`/`node:crypto` for the live-tail WebSocket). Do
  not add a runtime dependency.
- **Match the backend.** Type request/response shapes by reading the real Qeet Logs
  handlers (and the split OpenAPI in `qeet-logs/api/openapi/`).
- **Two hosts.** Ingest goes to the ingest transport (gateway host); everything
  else to the API transport. Wire new services in `src/client/client.ts`.
- **Imports.** Use the `@/*` path alias for cross-directory imports (not
  `../../`); keep `./sibling` for same-directory imports. Keep the `.js` extension.
- Run `pnpm check` (typecheck + lint + test) before pushing.

## Adding a resource

1. **Types** — add interfaces to the group's `models.ts` (or the resource file).
2. **Service** — add a `XService` class holding a `Transport`, one method per
   endpoint (`this.t.get/post/put/delete`). Use `encodeURIComponent` on path IDs;
   unwrap list envelopes (e.g. `{ keys: [...] }`) inside the method.
3. **Wire it** — add the property to `QeetLogs` and construct it with the correct
   transport (`api` vs `ingest`).
4. **Export** — re-export the service + its types from the group `index.ts` and
   `src/index.ts`.
5. **Test** — add a `test/*.test.ts` that stubs `config.fetch` and asserts the
   method/path/headers/body and target host.
6. **Document** — update `README.md` and add a `CHANGELOG.md` entry.

## Releasing

Bump `src/version.ts` and `package.json`, update the changelog, tag `vX.Y.Z`, and
push the tag — the release workflow runs `check` + `build` and publishes to npm.
