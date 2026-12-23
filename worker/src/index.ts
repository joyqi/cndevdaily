const DISPATCH_URL =
	"https://api.github.com/repos/joyqi/cndevdaily/actions/workflows/daily.yml/dispatches";

export default {
	async scheduled(_controller, env) {
		const response = await fetch(DISPATCH_URL, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${env.GITHUB_TOKEN}`,
				Accept: "application/vnd.github+json",
				"X-GitHub-Api-Version": "2022-11-28",
				"Content-Type": "application/json",
				// GitHub API 拒绝没有 User-Agent 的请求，而 Workers 的 fetch 不会自动带上
				"User-Agent": "cloudflare-worker",
			},
			body: JSON.stringify({ ref: "main" }),
		});

		if (!response.ok) {
			throw new Error(
				`workflow_dispatch failed: HTTP ${response.status} ${await response.text()}`,
			);
		}

		console.log(`workflow_dispatch triggered: HTTP ${response.status}`);
	},
} satisfies ExportedHandler<Cloudflare.Env>;
