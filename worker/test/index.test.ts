import { createScheduledController } from "cloudflare:test";
import { afterEach, expect, it, vi } from "vite-plus/test";
import worker from "../src/index.ts";

const env = { GITHUB_TOKEN: "test-token" };

function mockFetch(response: Response) {
	return vi.spyOn(globalThis, "fetch").mockResolvedValue(response);
}

afterEach(() => {
	vi.restoreAllMocks();
});

it("dispatches the daily workflow on main", async () => {
	const fetchMock = mockFetch(new Response(null, { status: 204 }));

	await worker.scheduled(createScheduledController(), env);

	expect(fetchMock).toHaveBeenCalledOnce();
	const [url, init] = fetchMock.mock.calls[0]!;
	expect(url).toBe(
		"https://api.github.com/repos/joyqi/cndevdaily/actions/workflows/daily.yml/dispatches",
	);
	expect(init?.method).toBe("POST");
	expect(init?.headers).toEqual({
		Authorization: "Bearer test-token",
		Accept: "application/vnd.github+json",
		"X-GitHub-Api-Version": "2022-11-28",
		"Content-Type": "application/json",
		"User-Agent": "cloudflare-worker",
	});
	expect(JSON.parse(init?.body as string)).toEqual({ ref: "main" });
});

it("throws with status and body on a non-2xx response", async () => {
	mockFetch(new Response("Bad credentials", { status: 401 }));

	await expect(worker.scheduled(createScheduledController(), env)).rejects.toThrow(
		"HTTP 401 Bad credentials",
	);
});
