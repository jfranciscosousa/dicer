# Runtime and dependency maintenance

## Runtime and build settings

- Use Workers APIs in production and Node 26 LTS for local tools. Keep Node `26.15.1` aligned
  across [`mise.toml`](../mise.toml), [`.node-version`](../.node-version), the minimum in
  [`package.json`](../package.json), GitHub Actions, and the Cloudflare `NODE_VERSION` build
  variable. Do not add `.nvmrc` or `.tool-versions`. The Cloudflare build image can lack the
  pnpm plugin for `.tool-versions`.
- Keep the pnpm pins in `mise.toml` and `package.json` at `12.18.0` to match the documented
  Workers Builds setting. The owner requires pnpm to follow Cloudflare. The Workers Builds
  settings API still returned HTTP 403 on 2026-12-18; pnpm `12.30.1` is available. Revisit when
  you can verify the live build variable. Do not change Cloudflare settings without approval.
- Use `pnpm install --frozen-lockfile` and the scripts in `package.json`. Approve required dependency
  build scripts explicitly in [`pnpm-workspace.yaml`](../pnpm-workspace.yaml). Do not enable all
  dependency scripts.
- Keep the compatibility date in [`cloudflare.config.ts`](../cloudflare.config.ts),
  [`wrangler.dev.jsonc`](../wrangler.dev.jsonc), and [`vitest.config.ts`](../vitest.config.ts) aligned. Use a date supported by Wrangler and the Vite
  plugin. The plugin can use an older workerd than Wrangler. The current toolchain uses workerd
  `1.20261210.1`, which supports `2026-12-10`.
- Vite builds `src/prod.tsx` into `.cloudflare/output/v1/`. For an approved deployment, `pnpm run deploy` builds
  and then runs `cf deploy --prebuilt`. Do not restore a custom Wrangler build command.
- `cloudflare.config.ts` is the production configuration. Wrangler only reads `wrangler.dev.jsonc`, for
  the Node socket client's local D1 proxy. `bindings.secret()` entries declare the Discord secrets.
- The [README](../README.md) documents `master` as the production branch with branch previews
  disabled. The Builds settings API returned HTTP 403 on 2026-12-18. The Cloudflare checks for
  [PR #9](https://github.com/jfranciscosousa/dicer/runs/154777091190) and
  [PR #10](https://github.com/jfranciscosousa/dicer/runs/154778956271) failed without version IDs;
  the Worker version history shows uploads only after those merges. A failed Cloudflare PR
  check does not verify a preview. GitHub Actions registers global Discord commands on pushes
  to `master`. Obtain approval before a push or merge to `master`.

## Temporary pins and upstream constraints

- Keep `@types/node` on the major version of the runtime (26).
- On 2026-12-18, pnpm's release-age policy kept the new stable releases of the Vite plugin
  (`2.2.0`), Vitest plugin (`1.13.0`), Wrangler (`4.176.0`), `cf` (`1.2.0`), and Workers types
  (`5.20261217.1`) out of the lockfile. Revisit once they pass the policy without exclusions.
- Miniflare `5.20261210.1` and `5.20261216.0` pin youch `4.1.0-beta.10` despite stable `4.1.1`.
  Revisit when Miniflare updates its pin. Checked 2026-12-18.
- The Vite plugin, Wrangler, and `@cloudflare/unenv-preset` pin unenv `2.0.0-rc.24`.
  The newer `2.0.0-rc.25` does not match those pins. Revisit when they adopt a newer v2
  release. Checked 2026-12-18.
- Wrangler `4.176.0` still pins Cloudflare SDK `5.2.0`. The SDK uses `formdata-node 4.4.1`,
  which pins `web-streams-polyfill` to `4.0.0-beta.3` and depends on deprecated
  `node-domexception`. Revisit when the SDK accepts a newer `formdata-node` or removes it.
  Checked 2026-12-18.

## Audit

- The full and production pnpm audits reported no findings before or after the 2026-12-18
  update. No audit overrides are active.
- GitHub Dependabot alerts returned HTTP 403 (disabled) on 2026-12-18. Use the full local audit
  until alerts are enabled.

## Verification

The `Lints and checks / test` job runs the frozen install, `pnpm run check` (TypeScript),
`pnpm run build` (Worker bundle), and `pnpm test` on PRs to `master` and pushes to `master`.
The test suite uses local D1 and fake Discord bindings. The Node socket test uses temporary
storage and does not connect to Discord. This job does not deploy or register commands.
For a local migration or HTTP smoke test, use separate D1 storage, fake bindings, and a
unique port. Remove temporary storage after the check.
