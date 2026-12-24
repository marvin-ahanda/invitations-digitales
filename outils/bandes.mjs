// Compose les trois bandes de cartons qui défilent en haut de l'accueil, dans public/bandes/1.webp à 3.webp.
// Les cartons sont dessinés avec le vrai catalogue (src/themes.ts) et les vrais styles : rien d'inventé.
// Usage : node outils/bandes.mjs   (Node 22.18 ou plus, Playwright avec Chromium, Python avec Pillow)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { lireModele, tailleTitre } from "../src/themes.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const racine = path.join(import.meta.dirname, "..");
const H = 360;
const QUALITE = 44;

const DATE = "samedi 24 avril 2027, 15 h";
const T = {
	mariage: "ont la joie de vous convier à la célébration de leur mariage",
	coutume: "vous invitent à partager la cérémonie de leur mariage coutumier",
	bapteme: "Nous serions heureux de vous compter parmi nous pour ce baptême",
	joie: "Nous serions heureux de vous compter parmi nous",
};
/** modele : [qui invite, titre, occasion, phrase, lieu] */
const TEXTES = {
	"roses-blush": ["Avec leurs parents", "Sandra & Yannick", "", T.mariage, "Domaine des Manguiers"],
	"roses-grenat": [
		"Les familles Ndzana et Fotso",
		"Carine & Hervé",
		"",
		T.mariage,
		"Villa des Roses, Yaoundé",
	],
	"marbre-blanc": ["Avec leurs familles", "Claire & David", "", T.mariage, "Hôtel du Parc, Douala"],
	"marbre-noir": [
		"La maison Étoile",
		"Dîner de gala",
		"",
		"Une soirée à vivre ensemble",
		"Hôtel du Parc, Douala",
	],
	"ndop-indigo": ["Les familles Tchoumi et Kamga", "Mireille & Boris", "", T.coutume, "Bafoussam"],
	"ndop-terre": ["Leurs enfants", "Papa Jean & Mama Rose", "Noces d'or", T.joie, "Dschang"],
	"toghu-ebene": ["Les familles Nfor et Mbah", "Grace & Collins", "", T.coutume, "Bamenda"],
	"arche-terracotta": [
		"Avec leurs parents",
		"Léa & Moussa",
		"Fiançailles",
		T.joie,
		"Plage de Kribi",
	],
	"arche-olive": [
		"Monsieur et Madame Essomba",
		"Baptême de Maya",
		"",
		T.bapteme,
		"Chapelle Sainte-Anne",
	],
	"deco-onyx": [
		"Ses enfants vous invitent",
		"Solange a 50 ans",
		"",
		"Orchestre, dîner et piste de danse",
		"Salle des fêtes d'Akwa",
	],
	"deco-emeraude": [
		"Le comité des fêtes",
		"Gala du Nouvel An",
		"",
		"Une soirée à vivre ensemble",
		"Hôtel du Parc, Douala",
	],
	"nuage-ciel": ["Papa, maman et Lucas", "Baptême de Nathan", "", T.bapteme, "Paroisse Saint-Marc"],
	"nuage-rose": [
		"",
		"C'est une fille !",
		"",
		"Venez fêter avec nous l'arrivée de notre bébé",
		"Chez Rose et Paul",
	],
	"aura-boreale": [
		"Studio Lagune",
		"Nuit blanche à Douala",
		"",
		"Une soirée à vivre ensemble",
		"Rooftop Bonanjo",
	],
	"aura-aube": [
		"Le réseau des entrepreneures",
		"Forum des créatrices",
		"",
		"Nous avons le plaisir de vous convier à cet événement",
		"Maison des associations",
	],
	"hibiscus-foret": ["Avec leurs parents", "Inès & Karim", "", T.mariage, "Jardin des Hibiscus"],
	"palmes-aurore": [
		"Ses amis vous invitent",
		"Sarah a 40 ans",
		"",
		"Ambiance tropicale, les pieds dans le sable",
		"Plage de Limbé",
	],
	"confettis-fete": [
		"",
		"Noah a 7 ans",
		"",
		"Gâteau, jeux et musique tout l'après-midi",
		"Chez Mamie Rose",
	],
	"wax-cobalt": ["Les familles Mballa et Diop", "Aïcha & Samuel", "", T.coutume, "Ebolowa"],
	"nuit-minuit": [
		"Sa famille",
		"Brice est ingénieur !",
		"",
		"Venez fêter avec nous la fin de ses études",
		"Salle des Palmiers",
	],
	"classique-ivoire": [
		"Monsieur et Madame Ndiaye",
		"Alice & Thierry",
		"",
		T.mariage,
		"Église Saint-Paul",
	],
};

const texte = (s) => s.replaceAll("&", "&amp;");
/** Le même balisage que src/vues/carte.tsx. */
function carte(modele, largeur, style = "") {
	const [surtitre, titre, occasion, phrase, lieu] = TEXTES[modele],
		{ theme: t, variante: v } = lireModele(modele),
		p = (classe, contenu) => (contenu ? `<p class="${classe}">${texte(contenu)}</p>` : "");
	return `<article class="carte" style="width:${largeur}px;flex:none;--fond:${v.fond};--encre:${v.encre};--accent:${v.accent};--titre:'${t.police}';--corps:'${t.corps}';--taille:${tailleTitre(titre, t, !!occasion)}cqw;--interligne:${t.interligne};--haut:${t.haut}%;--bas:${100 - t.bas}%;--cote:${(100 - t.largeur) / 2}%;background-image:url(/decors/${modele}.webp);${style}"><div class="carte-texte">${p("surtitre", surtitre)}<h2 class="titre">${texte(titre)}</h2>${p("occasion", occasion)}${p("phrase", phrase)}${p("quand", DATE)}${p("lieu", lieu)}</div></article>`;
}

let numero = 0;
/** Une surface tirée d'un bruit : marbre, lin ou velours. */
function surface(genre, a, b, c) {
	const id = `s${numero++}`,
		bruit = {
			marbre: `<feTurbulence type="fractalNoise" baseFrequency=".004 .009" numOctaves="5" seed="${numero * 3}"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0"/><feComponentTransfer result="v"><feFuncA type="table" tableValues="0 0 0 0 .1 .9 .2 .55 .1 0 0 0"/></feComponentTransfer><feComposite in="SourceGraphic" in2="v" operator="in"/>`,
			lin: `<feTurbulence type="fractalNoise" baseFrequency=".9 .06" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .9 0 0 0 -.32"/><feComposite in="SourceGraphic" operator="in" in2="b"/>`,
			velours: `<feTurbulence type="fractalNoise" baseFrequency=".0035 .012" numOctaves="3" seed="${numero * 5}"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.4 0 0 0 -.9" result="v"/><feComposite in="SourceGraphic" in2="v" operator="in"/>`,
		}[genre].replace('in2="b"', "");
	return `<svg style="position:absolute;inset:0;width:100%;height:100%"><defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">${bruit}</filter></defs><rect width="100%" height="100%" fill="url(#g${id})"/><rect width="100%" height="100%" fill="${c}" filter="url(#${id})"/></svg>`;
}
/** Une enveloppe ouverte : corps, rabat, doublure dorée et cachet. */
const enveloppe = (l, corps, fonce, doublure, style, cachet = "") =>
	`<svg viewBox="0 0 420 480" style="position:absolute;width:${l}px;${style};filter:drop-shadow(0 10px 14px rgba(0,0,0,.38))"><path d="M6 196L210 8L414 196Z" fill="${fonce}"/><path d="M30 196L210 30L390 196Z" fill="${doublure}"/><path d="M6 192H414V470H6Z" fill="${corps}"/><path d="M6 192L210 356L414 192V470H6Z" fill="${corps}" stroke="${fonce}" stroke-width="2.5"/><path d="M6 470L178 330M414 470L242 330" stroke="${fonce}" stroke-width="2.5"/>${cachet && `<circle cx="210" cy="352" r="40" fill="${cachet}"/><circle cx="210" cy="352" r="30" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/><path d="M210 330c-9-14-30-6-24 12 4 12 24 24 24 24s20-12 24-24c6-18-15-26-24-12Z" fill="#fff" fill-opacity=".4"/>`}</svg>`;
/** L'ombre d'un feuillage, comme sous une fenêtre. */
const feuillage = (x, y, rot, force = 0.2) =>
	`<svg viewBox="-200 -400 400 420" style="position:absolute;left:${x}px;top:${y}px;width:380px;transform:rotate(${rot}deg);filter:blur(5px);opacity:${force};mix-blend-mode:multiply">${Array.from({ length: 13 }, (_, i) => `<path transform="rotate(${(i - 6) * 13})" d="M0 0C26 -120 20 -280 0 -370C-20 -280 -26 -120 0 0" fill="#000"/>`).join("")}</svg>`;
const telephone = (modele, l, style) =>
	`<div style="position:absolute;${style};width:${l}px;padding:${l * 0.035}px;border-radius:${l * 0.15}px;background:#0b0b0d;box-shadow:0 0 0 1.5px #4a4a52,0 18px 30px rgba(0,0,0,.45)"><div style="border-radius:${l * 0.12}px;overflow:hidden">${carte(modele, l * 0.93)}</div></div>`;
const pose = (modele, l, style) =>
	carte(
		modele,
		l,
		`position:absolute;box-shadow:0 14px 26px rgba(0,0,0,.42),0 2px 5px rgba(0,0,0,.3);border-radius:4px;${style}`,
	);

const tuile = (l, contenu, fond = "#222") =>
	`<div style="position:relative;flex:none;width:${l}px;height:${H}px;border-radius:16px;overflow:hidden;background:${fond}">${contenu}</div>`;
const L = Math.round((H * 16) / 9),
	P = Math.round((H * 9) / 16);
const portrait = (modele) => tuile(P, carte(modele, P));
/** Gros plan carré sur le texte : l est la largeur du carton entier, haut le milieu du texte. */
const carre = (modele, l = H * 1.25, haut = 0.5) =>
	tuile(
		H,
		carte(
			modele,
			l,
			`position:absolute;left:${(H - l) / 2}px;top:${H / 2 - (l * 16 * haut) / 9}px`,
		),
	);
const fond = (modele, taille, position) =>
	`<div style="position:absolute;inset:0;background:url(/decors/${modele}.webp) ${position}/${taille}"></div>`;

const BANDES = [
	[
		tuile(
			L,
			surface("marbre", "#fbf9f6", "#e9e3db", "#b9b1a6") +
				enveloppe(
					236,
					"#f3cdc6",
					"#dba49c",
					"#d8b163",
					"left:70px;top:44px;transform:rotate(-11deg)",
					"#a8434f",
				) +
				pose("roses-blush", 176, "left:318px;top:22px;transform:rotate(7deg)") +
				feuillage(420, -150, -38, 0.16),
		),
		portrait("deco-onyx"),
		carre("ndop-indigo", H * 1.2),
		portrait("nuage-ciel"),
		tuile(
			L,
			`<div style="position:absolute;inset:0;background:radial-gradient(60% 90% at 78% 18%,#4f78ff,transparent),radial-gradient(60% 90% at 14% 82%,#ff4f9a,transparent),radial-gradient(50% 80% at 46% 40%,#7a35ff,transparent),#0a1230"></div>` +
				telephone("aura-boreale", 172, "left:118px;top:34px;transform:rotate(-9deg)") +
				telephone("marbre-noir", 172, "left:340px;top:16px;transform:rotate(7deg)"),
		),
		portrait("hibiscus-foret"),
		portrait("arche-olive"),
		carre("toghu-ebene", H * 1.16),
	],
	[
		portrait("marbre-blanc"),
		tuile(
			L,
			surface("velours", "#5b0c22", "#2c0410", "#8e1c3a") +
				enveloppe(
					230,
					"#7c0b26",
					"#4b0516",
					"#e0b260",
					"left:352px;top:52px;transform:rotate(12deg)",
					"#d8a748",
				) +
				pose("roses-grenat", 180, "left:138px;top:20px;transform:rotate(-7deg)"),
		),
		portrait("confettis-fete"),
		carre("deco-emeraude", H * 1.24, 0.525),
		tuile(
			L,
			fond("ndop-terre", "860px", "50% 0%") +
				`<div style="position:absolute;inset:0;background:url(/decors/ndop-indigo.webp) 50% 3%/900px auto"></div>` +
				pose("wax-cobalt", 164, "left:92px;top:38px;transform:rotate(-13deg)") +
				pose("ndop-terre", 164, "left:392px;top:38px;transform:rotate(13deg)") +
				pose("toghu-ebene", 178, "left:234px;top:18px"),
		),
		portrait("palmes-aurore"),
		carre("roses-blush", H * 1.06, 0.505),
		portrait("nuit-minuit"),
	],
	[
		carre("marbre-noir", H * 1.22, 0.53),
		portrait("wax-cobalt"),
		tuile(
			L,
			surface("lin", "#ecd9c3", "#dcbf9f", "#a77f58") +
				enveloppe(
					232,
					"#d98a63",
					"#b5623d",
					"#f6e2c4",
					"left:360px;top:46px;transform:rotate(9deg)",
					"#8d3a1c",
				) +
				pose("arche-terracotta", 178, "left:150px;top:20px;transform:rotate(-6deg)") +
				feuillage(-60, -110, 32, 0.22) +
				feuillage(390, 60, -60, 0.16),
		),
		portrait("nuage-rose"),
		portrait("aura-aube"),
		tuile(
			L,
			surface("marbre", "#1d2f28", "#0c1a15", "#4d7264") +
				telephone("ndop-indigo", 172, "left:96px;top:32px;transform:rotate(-8deg)") +
				pose("deco-emeraude", 172, "left:352px;top:28px;transform:rotate(9deg)"),
		),
		carre("classique-ivoire", H * 1.08),
		portrait("roses-grenat"),
	],
];

const types = { ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2" };
const serveur = http.createServer((q, r) => {
	const n = /^\/(\d)$/.exec(q.url)?.[1];
	if (n) {
		r.setHeader("Content-Type", "text/html; charset=utf-8");
		r.end(
			`<link rel="stylesheet" href="/carte.css"><style>body{margin:0;background:#1b1d1c;display:flex;width:max-content}</style><div id="b" style="display:flex;gap:22px;padding-right:22px">${BANDES[Number(n) - 1].join("")}</div>`,
		);
		return;
	}
	const fichier = path.join(racine, "public", path.normalize(q.url));
	if (!fs.existsSync(fichier)) {
		r.statusCode = 404;
		r.end();
		return;
	}
	r.setHeader("Content-Type", types[path.extname(fichier)] ?? "text/plain");
	r.end(fs.readFileSync(fichier));
});
await new Promise((ok) => {
	serveur.listen(0, "127.0.0.1", ok);
});
const nav = await chromium.launch();
const page = await nav.newPage({ viewport: { width: 3200, height: H } });
fs.mkdirSync(path.join(racine, "public/bandes"), { recursive: true });
for (const n of [1, 2, 3]) {
	await page.goto(`http://127.0.0.1:${serveur.address().port}/${n}`);
	await page.evaluate(() => document.fonts.ready);
	const png = await page.locator("#b").screenshot();
	const sortie = path.join(racine, `public/bandes/${n}.webp`);
	execFileSync(
		"python3",
		[
			"-c",
			`import sys,io
from PIL import Image
Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB").save(sys.argv[1],quality=int(sys.argv[2]),method=6)`,
			sortie,
			String(QUALITE),
		],
		{ input: png },
	);
	const { width, height } = await page.locator("#b").boundingBox();
	console.log(
		`${n}.webp : ${width} × ${height}, ${Math.round(fs.statSync(sortie).size / 1024)} Ko`,
	);
}
await nav.close();
serveur.close();
