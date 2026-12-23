declare namespace Cloudflare {
	interface Env {
		MIGRATIONS: Array<{ name: string; queries: Array<string> }>;
	}
}
