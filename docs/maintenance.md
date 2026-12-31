# Runtime and dependency maintenance

## Runtime and build settings

- Use Workers APIs in production and Node 26 LTS for local tools. Keep Node `26.15.1` aligned
  across [`mise.toml`](../mise.toml), [`.node-version`](../.node-version), the minimum in
  [`package.json`](../package.json), and GitHub Actions. Do not add `.nvmrc` or `.tool-versions`.
  The Cloudflare build image can lack the pnpm plugin for `.tool-versions`.
- Keep the pnpm pins in `mise.toml` and `package.json` equal. Workers Builds uses the project
  pin. On 2026-12-31 the build trigger had no build variables, so it takes Node and pnpm from
  the repository.
- Use `pnpm install --frozen-lockfile` and the scripts in `package.json`. Approve required dependency
  build scripts explicitly in [`pnpm-workspace.yaml`](../pnpm-workspace.yaml). Do not enable all
  dependency scripts.
- Keep the compatibility date in [`cloudflare.config.ts`](../cloudflare.config.ts),
  [`wrangler.dev.jsonc`](../wrangler.dev.jsonc), and [`vitest.config.ts`](../vitest.config.ts) aligned. Use a date supported by Wrangler and the Vite
  plugin. The plugin can use an older workerd than Wrangler. The current toolchain uses workerd
  `1.20261217.1`, which supports `2026-12-17`.
- Vite builds `src/prod.tsx` into `.cloudflare/output/v1/`. For an approved deployment, `pnpm run deploy` builds
  and then runs `cf deploy --prebuilt`. Do not restore a custom Wrangler build command.
- `cloudflare.config.ts` is the production configuration. Wrangler only reads `wrangler.dev.jsonc`, for
  the Node socket client's local D1 proxy. `bindings.secret()` entries declare the Discord secrets.
- Workers Builds deploys `master` only. The trigger (build `pnpm run build`, deploy
  `pnpm run deploy`) has no other branch, so branches and PRs get no preview. Verified with the
  Builds API on 2026-12-31. GitHub Actions registers global Discord commands on pushes to
  `master`. Obtain approval before a push or merge to `master`.

## Temporary pins and upstream constraints

- Keep `@types/node` on the major version of the runtime (26).
- [`pnpm-workspace.yaml`](../pnpm-workspace.yaml) overrides `ws` below `8.23.4`. Miniflare
  `5.20261217.1` (the latest) pins the vulnerable `8.23.1`. Remove the override when Miniflare
  pins `8.23.4` or later. Checked 2026-12-31.
- Miniflare `5.20261217.1` pins youch `4.1.0-beta.10` despite stable `4.1.1`. Revisit when
  Miniflare updates its pin. Checked 2026-12-31.
- The Vite plugin, Wrangler, and `@cloudflare/unenv-preset` pin unenv `2.0.0-rc.24`.
  Revisit when they adopt a newer v2 release. Checked 2026-12-31.

## Audit

- The full and production pnpm audits reported no findings on 2026-12-31. The `ws` override
  above fixes four high advisories.
- GitHub Dependabot alerts returned HTTP 403 (disabled) on 2026-12-31. Use the full local audit
  until alerts are enabled.

## Verification

The `Lints and checks / test` job runs the frozen install, `pnpm run check` (TypeScript),
`pnpm run build` (Worker bundle), and `pnpm test` on PRs to `master` and pushes to `master`.
The test suite uses local D1 and fake Discord bindings. The Node socket test uses temporary
storage and does not connect to Discord. This job does not deploy or register commands.
For a local migration or HTTP smoke test, use separate D1 storage, fake bindings, and a
unique port. Remove temporary storage after the check.
