# Security Policy

## Reporting a vulnerability

Report security issues privately to **security@qeet.in**. Do not open a public
GitHub issue for vulnerabilities. We aim to acknowledge reports within two business
days.

## Handling credentials

- This is a **server-side** SDK. Never ship a Qeet Logs API key (`ql_…`) to the
  browser — it grants tenant-wide access. Load it from the environment or a secrets
  manager.
- Prefer the narrowest scope per key (`logs:ingest` for shippers, `logs:read` for
  dashboards, `logs:admin` only for management).
- Rotate keys via `client.apiKeys` and revoke leaked keys immediately.

## Supported versions

Pre-1.0: the latest minor release receives security fixes. Pin a version and watch
releases.
