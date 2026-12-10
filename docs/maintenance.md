# Runtime and dependency maintenance

## Runtime and build settings

- Use Workers APIs in production and Node 24 LTS for local tools. Keep `node = "24"` in
  [`mise.toml`](../mise.toml), the GitHub Actions Node version, and the Cloudflare `NODE_VERSION`
  build variable aligned. Do not add `.node-version`, `.nvmrc`, or `.tool-versions`. Cloudflare tries
  to install tools from `.tool-versions` before the build, and the build image can lack the pnpm plugin.
- Keep the pnpm pins in `mise.toml` and [`package.json`](../package.json) at `12.18.0` until you can
  verify the Workers Builds version. The owner decided that pnpm follows Cloudflare. The
  [README](../README.md) lists the expected settings, not the live settings. The Workers Builds
  API returned HTTP 403 on 2026-12-10. The latest policy-eligible pnpm was `12.28.0`. Revisit when
  you can read the live build variables. Do not change Cloudflare settings without approval.
- Use `pnpm install --frozen-lockfile` and the scripts in `package.json`. Approve required dependency
  build scripts explicitly in [`pnpm-workspace.yaml`](../pnpm-workspace.yaml). Do not enable all
  dependency scripts.
- Keep the compatibility date in [`wrangler.jsonc`](../wrangler.jsonc) and
  [`vitest.config.ts`](../vitest.config.ts) aligned. Use a date supported by Wrangler and the Vite
  plugin. The plugin can use an older workerd than Wrangler. On 2026-12-10 the plugin used
  workerd `1.20261201.1`, which supports `2026-12-01`.
- Vite builds `src/prod.tsx` into `dist/dicer/`. For an approved deployment, `pnpm run deploy` builds
  before Wrangler deploys the generated configuration. Do not restore a custom Wrangler build command.
- Per the README, Cloudflare Workers Builds deploys pushes to `master` to production, and preview
  branch deployments are disabled. The GitHub Actions workflow also registers global Discord
  commands on pushes to `master`. Obtain approval before a push or merge to `master`.

## Temporary pins and upstream constraints

- Pin `@cloudflare/vite-plugin` to `1.72.1`. Version `2.0.1` rejects `wrangler.jsonc` and requires
  `cloudflare.config.ts`. Revisit when the project can migrate the build, deploy, and local D1
  configuration together. Checked 2026-12-10.
- Keep `@types/node` on major 24 to match the local and CI runtime. The lockfile uses `24.19.4`
  because `24.19.5` does not yet pass pnpm's release-age policy. Update when the policy accepts it
  without an exclusion. Checked 2026-12-10.
- Vite plugin `1.72.1` pins Miniflare `5.20261201.0-beta`; Wrangler and the Vitest plugin use stable
  `5.20261207.1`. The remaining beta can go when the Vite plugin migrates. Both Miniflare versions
  pin youch `4.1.0-beta.10` despite stable `4.1.1`. Revisit when Miniflare updates its pin.
  Checked 2026-12-10.
- The Vite plugin, Wrangler, and `@cloudflare/unenv-preset` pin unenv `2.0.0-rc.24`. Revisit when
  they adopt a newer v2 release. Checked 2026-12-10.
- Wrangler's Cloudflare SDK uses `formdata-node 4.4.1`, which pins `web-streams-polyfill` to
  `4.0.0-beta.3` and depends on deprecated `node-domexception`. Revisit when the SDK updates or
  removes `formdata-node`. Checked 2026-12-10.

## Audit

- The full and production pnpm audits reported no findings on 2026-12-10. The Cloudflare toolchain
  update resolves the high-severity [ws advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)
  with `ws 8.23.1`, without an override. GitHub withdrew the prior
  [picomatch advisory](https://github.com/advisories/GHSA-fc5q-39xc-vjpf); `picomatch 4.0.7` remains
  in the development toolchain.
- GitHub Dependabot alerts returned HTTP 403 (disabled) on 2026-12-10. Use the full local audit until
  alerts are enabled.

## Verification

Run the frozen install, `pnpm run check`, `pnpm test`, and `pnpm run build`. The test suite uses local
D1 and fake Discord bindings. Its Node socket test uses temporary storage and does not connect to
Discord. For a migration or Workers HTTP smoke test, use separate local D1 storage, fake bindings,
and a unique port. Remove temporary storage after the check.
