import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "dicer",
		compatibilityDate: "2026-12-01",
		compatibilityFlags: [
			"nodejs_compat",
		],
		entrypoint: "./src/prod.tsx",
		observability: {
			enabled: true,
			headSamplingRate: 1,
		},
		env: {
			DISCORD_APPLICATION_ID: bindings.secret(),
			DISCORD_PUBLIC_KEY: bindings.secret(),
			DISCORD_BOT_TOKEN: bindings.secret(),
			DEVELOPMENT: bindings.text("false"),
			DB: bindings.d1({
				name: "dicer",
				id: "b8819b86-af53-49f3-8678-6a472deb1d18",
			}),
		},
	},
});
