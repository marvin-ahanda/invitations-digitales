import { env } from "cloudflare:workers";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { creer, inviter, Navigateur, organisateur } from "./outils.ts";

const secrets = env as unknown as Record<string, string>;
let envois: Array<{ from: string; to: Array<string>; subject: string; text: string }> = [];
beforeEach(() => {
	envois = [];
	secrets["RESEND_CLE"] = "cle-essai";
	vi.spyOn(globalThis, "fetch").mockImplementation((url, init) => {
		expect(url).toBe("https://api.resend.com/emails");
		expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer cle-essai");
		envois.push(JSON.parse(init?.body as string));
		return Promise.resolve(new Response("{}"));
	});
});
afterEach(() => {
	delete secrets["RESEND_CLE"];
	vi.restoreAllMocks();
});

it("prévient l'organisateur par e-mail, sans épuiser les envois du jour", async () => {
	const n = await organisateur(),
		code = await creer(n, { titre: "Awa & Paul" }),
		[rose, jean, lea] = await inviter(
			n,
			code,
			"Rose;677000001;1\nJean;677000002;1\nLéa;677000003;1",
		),
		repondre = async (jeton: string) =>
			expect(
				(await new Navigateur().envoyer(`/i/${code}/${jeton}`, { reponse: "oui", presents: "1" }))
					.status,
			).toBe(303);
	await repondre(rose.jeton);
	await vi.waitFor(() => expect(envois).toHaveLength(1));
	expect(envois[0]).toMatchObject({
		from: "Carton237 <ne-pas-repondre@carton237.com>",
		subject: "Rose viendra : Awa & Paul",
	});
	// Cinquante réponses de plus le même jour : l'e-mail s'arrête, la réponse est bien notée.
	await env.DB.prepare(
		`WITH RECURSIVE x(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM x WHERE n < 50)
		INSERT INTO alertes (evenement_id, invite_id, reponse, presents, le)
		SELECT evenement_id, invite_id, reponse, presents, le FROM alertes, x`,
	).run();
	await repondre(jean.jeton);
	await new Promise((r) => setTimeout(r, 150));
	expect(envois).toHaveLength(1);
	// Le lendemain, il reprend.
	await env.DB.prepare("UPDATE alertes SET le = le - 86400001").run();
	await repondre(lea.jeton);
	await vi.waitFor(() => expect(envois).toHaveLength(2));
});
