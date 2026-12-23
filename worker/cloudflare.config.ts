import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "cndevdaily-dispatch",
		compatibilityDate: "2026-12-17",
		entrypoint,
		// UTC 05:00 = 北京时间 13:00
		triggers: [triggers.scheduled({ schedule: "0 5 * * *" })],
		env: {
			// fine-grained PAT：仅 joyqi/cndevdaily，Actions: read and write
			GITHUB_TOKEN: bindings.secret(),
		},
	},
});
