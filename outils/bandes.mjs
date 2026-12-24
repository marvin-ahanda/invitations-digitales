// Compose les trois lignes du carrousel en haut de l'accueil, une par thème : mariages, anniversaires, autres fêtes.
// Chacune mêle les affiches de outils/affiches et des cartons du vrai catalogue (src/themes.ts), dessinés avec les
// vrais styles. Une seule image par ligne : l'offre gratuite compte chaque fichier servi, et limite leur poids total.
// Écrit public/bandes/*.avif, une version légère en .webp pour les vieux navigateurs, et src/bandes.ts.
// Usage : node outils/bandes.mjs   (Node 22.18 ou plus, Playwright avec Chromium, Python avec Pillow 11.3 ou plus)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { lireModele, tailleTitre } from "../src/themes.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const racine = path.join(import.meta.dirname, "..");
/** Hauteur de dessin des cartons. Les images, elles, sont à la taille des cadres du carrousel : 290 px au plus. */
const H = 360;
const IMAGE = { hauteur: 300, qualite: 29 },
	SECOURS = { hauteur: 150, qualite: 24 },
	ECART = 0.061; // entre deux cartons, en part de la hauteur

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
	`<div style="position:relative;width:${l}px;height:${H}px;overflow:hidden;background:${fond}">${contenu}</div>`;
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

/** Une ligne par thème, dans l'ordre d'affichage. Un nom désigne une affiche de outils/affiches. */
const BANDES = {
	mariages: [
		"mariage-titilayo",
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
		"mariage-nancy",
		"mariage-portrait",
		"mariage-thabo",
		portrait("hibiscus-foret"),
		"mariage-edwin",
		"mariage-chisom",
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
		"mariage-andrew",
		"mariage-ogochukwu",
		portrait("marbre-blanc"),
		"mariage-josephine",
		"mariage-linus",
		tuile(
			L,
			fond("ndop-terre", "860px", "50% 0%") +
				`<div style="position:absolute;inset:0;background:url(/decors/ndop-indigo.webp) 50% 3%/900px auto"></div>` +
				pose("wax-cobalt", 164, "left:92px;top:38px;transform:rotate(-13deg)") +
				pose("ndop-terre", 164, "left:392px;top:38px;transform:rotate(13deg)") +
				pose("toghu-ebene", 178, "left:234px;top:18px"),
		),
		"mariage-lawrence",
		portrait("arche-terracotta"),
	],
	anniversaires: [
		"anniversaire-tosa",
		"anniversaire-prince",
		"anniversaire-25",
		portrait("confettis-fete"),
		"anniversaire-celine",
		"anniversaire-nicholas",
		"anniversaire-mabel",
		"anniversaire-manfred",
		portrait("deco-onyx"),
		"anniversaire-juin",
		"anniversaire-oluwatobiloba",
		"anniversaire-rouge",
		"anniversaire-emeka",
		portrait("palmes-aurore"),
	],
	// Naissances, diplômes, puis les hommages entre deux veillées, loin des fêtes.
	autres: [
		"naissance-stephen",
		portrait("arche-olive"),
		"naissance-comfort",
		portrait("nuage-rose"),
		"naissance-mashud",
		"diplome-princilia",
		portrait("nuit-minuit"),
		"diplome-grace",
		"diplome-jography",
		"diplome-halima",
		"culte-veillee",
		"hommage-mavouba",
		"hommage-richard",
		"hommage-adewole",
		"hommage-ada",
		"culte-demain",
		portrait("aura-aube"),
		"gala-noir",
		"gala-rotaract",
		tuile(
			L,
			`<div style="position:absolute;inset:0;background:radial-gradient(60% 90% at 78% 18%,#4f78ff,transparent),radial-gradient(60% 90% at 14% 82%,#ff4f9a,transparent),radial-gradient(50% 80% at 46% 40%,#7a35ff,transparent),#0a1230"></div>` +
				telephone("aura-boreale", 172, "left:118px;top:34px;transform:rotate(-9deg)") +
				telephone("deco-emeraude", 172, "left:340px;top:16px;transform:rotate(7deg)"),
		),
		"fete-couleurs",
		"fete-afro",
		"fete-after",
	],
};
/** Les quatre cartons posés de chaque côté du bouton « Créer mon carton », découpés dans ces lignes. */
const EXTRAITS = ["nuit-minuit", "hibiscus-foret", "confettis-fete", "arche-terracotta"];

// Le vrai carton est affiché dans un navigateur, puis photographié au double de sa taille.
const types = { ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2" };
let contenu = "";
const serveur = http.createServer((q, r) => {
	if (q.url === "/") {
		r.setHeader("Content-Type", "text/html; charset=utf-8");
		r.end(
			`<link rel="stylesheet" href="/carte.css"><style>body{margin:0;width:max-content}</style>${contenu}`,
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
const page = await nav.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2 });
const temporaire = fs.mkdtempSync(path.join(os.tmpdir(), "bandes-"));
contenu = Object.values(BANDES)
	.flat()
	.filter((x) => x.startsWith("<"))
	.join("");
await page.goto(`http://127.0.0.1:${serveur.address().port}/`);
await page.evaluate(() => document.fonts.ready);
const dessins = page.locator("body > div");
const photos = [];
for (let n = 0; n < (await dessins.count()); n++) {
	photos.push(path.join(temporaire, `${n}.png`));
	await dessins.nth(n).screenshot({ path: photos[n] });
}
await nav.close();
serveur.close();

let n = 0;
const fichiers = (liste) =>
	liste.map((x) =>
		x.startsWith("<") ? photos[n++] : path.join(racine, `outils/affiches/${x}.webp`),
	);
const bandes = Object.fromEntries(Object.entries(BANDES).map(([nom, l]) => [nom, fichiers(l)]));
fs.mkdirSync(path.join(racine, "public/bandes"), { recursive: true });
const mesures = JSON.parse(
	execFileSync("python3", [path.join(import.meta.dirname, "bandes.py")], {
		input: JSON.stringify({
			sortie: path.join(racine, "public/bandes"),
			bandes,
			image: IMAGE,
			secours: SECOURS,
			ecart: ECART,
		}),
		stdio: ["pipe", "pipe", "inherit"],
	}),
);
fs.rmSync(temporaire, { recursive: true });
// Les longueurs et les positions sont en hauteurs de ligne : elles valent pour toutes les tailles d'écran.
const enHauteurs = (x) => Number((x / IMAGE.hauteur).toFixed(4));
const lignes = Object.entries(mesures).map(
	([nom, { largeur }]) => `\t{ nom: "${nom}", longueur: ${enHauteurs(largeur)} },`,
);
const extraits = EXTRAITS.map((modele) => {
	const [nom, liste] = Object.entries(BANDES).find(([, l]) => l.includes(portrait(modele)));
	const x = mesures[nom].places[liste.indexOf(portrait(modele))];
	return `\t{ nom: "${nom}", x: ${enHauteurs(x)} }, // ${modele}`;
});
fs.writeFileSync(
	path.join(racine, "src/bandes.ts"),
	`// Écrit par outils/bandes.mjs. Longueurs et positions sont comptées en hauteurs de ligne.

/** Les trois lignes du carrousel de l'accueil, une par thème : public/bandes/<nom>.avif et .webp. */
export const BANDES = [
${lignes.join("\n")}
];

/** Quatre cartons entiers à découper dans ces lignes : x est leur bord gauche. */
export const EXTRAITS = [
${extraits.join("\n")}
];
`,
);
let total = 0;
for (const f of fs.readdirSync(path.join(racine, "public/bandes")).sort()) {
	const { size } = fs.statSync(path.join(racine, "public/bandes", f));
	total += size;
	console.log(`${f.padEnd(22)} ${(size / 1024).toFixed(1).padStart(6)} Kio`);
}
console.log(`${"total".padEnd(22)} ${(total / 1024).toFixed(1).padStart(6)} Kio`);
