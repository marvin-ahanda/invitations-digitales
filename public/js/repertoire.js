// Lit les contacts d'un fichier : vCard (.vcf, iPhone et Android) ou CSV exporté de Google ou d'Outlook.

/** Un numéro mobile d'abord, puis un numéro au hasard. Sans doublon ni code court. */
export function numeros(liste) {
	const vus = new Set();
	return liste
		.map(({ tel, mobile }) => ({ tel: tel.replaceAll(/[^\d+\s().-]/g, "").trim(), mobile }))
		.filter(({ tel }) => {
			const chiffres = tel.replaceAll(/\D/g, ""),
				cle = chiffres.slice(-9);
			const bon = chiffres.length >= 6 && tel.length <= 30 && !vus.has(cle);
			vus.add(cle);
			return bon;
		})
		.toSorted((a, b) => Number(b.mobile) - Number(a.mobile))
		.map(({ tel }) => tel);
}

const imprimable = (s) => {
	const octets = [];
	for (let i = 0; i < s.length; i++) {
		if (s[i] === "=" && /^[\dA-F]{2}$/i.test(s.slice(i + 1, i + 3))) {
			octets.push(Number.parseInt(s.slice(i + 1, i + 3), 16));
			i += 2;
		} else {
			octets.push(...new TextEncoder().encode(s[i]));
		}
	}
	return new TextDecoder().decode(new Uint8Array(octets));
};
const clair = (s) =>
	s
		.replaceAll(/\\[nN]/g, " ")
		.replaceAll(/\\(.)/g, "$1")
		.replaceAll(/\s+/g, " ")
		.trim();

export function lireVcf(texte) {
	const contacts = [];
	let c = null;
	const lignes = texte
		.replaceAll(/=\r?\n(?=[^\r\n])/g, (m, i) =>
			/QUOTED-PRINTABLE[^\n]*$/i.test(texte.slice(Math.max(0, i - 400), i)) ? "" : m,
		)
		.replaceAll(/\r?\n[ \t]/g, "")
		.split(/\r?\n/);
	for (const ligne of lignes) {
		const deux = ligne.indexOf(":");
		if (deux < 0) {
			continue;
		}
		const [nom, ...options] = ligne
			.slice(0, deux)
			.replace(/^[\w-]+\./, "")
			.toUpperCase()
			.split(";");
		let valeur = ligne.slice(deux + 1);
		if (options.some((o) => o.includes("QUOTED-PRINTABLE"))) {
			valeur = imprimable(valeur);
		}
		if (nom === "BEGIN") {
			c = { nom: "", tels: [] };
		} else if (!c) {
			continue;
		} else if (nom === "FN") {
			c.nom = clair(valeur);
		} else if (nom === "N" && !c.nom) {
			const [famille = "", prenom = "", second = ""] = valeur.split(/(?<!\\);/);
			c.nom = clair(`${prenom} ${second} ${famille}`);
		} else if (nom === "ORG" && !c.nom) {
			c.nom = clair(valeur.replaceAll(";", " "));
		} else if (nom === "TEL") {
			c.tels.push({
				tel: valeur.replace(/^tel:/i, ""),
				mobile: options.some((o) => /CELL|IPHONE|MOBILE/.test(o)),
			});
		} else if (nom === "END") {
			contacts.push({ nom: c.nom, tels: numeros(c.tels) });
			c = null;
		}
	}
	return contacts;
}

function cellules(texte) {
	const sep = [",", ";", "\t"].toSorted(
			(a, b) => texte.split("\n", 1)[0].split(b).length - texte.split("\n", 1)[0].split(a).length,
		)[0],
		lignes = [[]];
	let s = "",
		cite = false;
	for (let i = 0; i < texte.length; i++) {
		const x = texte[i];
		if (cite) {
			if (x === '"' && texte[i + 1] === '"') {
				s += '"';
				i++;
			} else if (x === '"') {
				cite = false;
			} else {
				s += x;
			}
		} else if (x === '"') {
			cite = true;
		} else if (x === sep || x === "\n") {
			lignes.at(-1).push(s.trim());
			s = "";
			if (x === "\n") {
				lignes.push([]);
			}
		} else {
			s += x;
		}
	}
	lignes.at(-1).push(s.trim());
	return lignes;
}
export function lireCsv(texte) {
	const [titres, ...lignes] = cellules(texte.replace(/^\uFEFF/, "")),
		cols = titres.map((t) => t.toLowerCase()),
		trouver = (...motifs) => cols.findIndex((t) => motifs.some((m) => m.test(t))),
		entier = trouver(/^(name|nom|nom complet|full name|display name|nom d.affichage)$/),
		prenom = trouver(/^(first name|given name|prénom|prenom)$/),
		famille = trouver(/^(last name|family name|nom de famille)$/, /^nom$/),
		tels = cols.flatMap((t, i) =>
			/(phone|téléphone|telephone|mobile|tel\b)/.test(t) && !/(label|type|fax|étiquette)/.test(t)
				? [i]
				: [],
		);
	if (entier < 0 && prenom < 0 && famille < 0) {
		return [];
	}
	return lignes.map((l) => ({
		nom:
			(prenom >= 0 || famille >= 0 ? [l[prenom], l[famille]].filter(Boolean).join(" ") : "") ||
			l[entier] ||
			"",
		// Google met plusieurs numéros dans une cellule, séparés par « ::: ».
		tels: numeros(
			tels.flatMap((i) =>
				(l[i] ?? "").split(":::").map((tel) => ({ tel, mobile: /mobile|cell/.test(cols[i]) })),
			),
		),
	}));
}

/** Les contacts d'un fichier, avec un nom, par ordre alphabétique. */
export function lireRepertoire(texte) {
	const lus = /^\s*BEGIN:VCARD/im.test(texte) ? lireVcf(texte) : lireCsv(texte);
	return ranger(lus);
}
export function ranger(contacts) {
	const vus = new Set();
	return contacts
		.map((c) => ({ nom: c.nom.slice(0, 100).trim(), tels: c.tels }))
		.filter((c) => {
			const cle = `${c.nom}|${c.tels[0] ?? ""}`;
			const bon = c.nom && !vus.has(cle);
			vus.add(cle);
			return bon;
		})
		.toSorted((a, b) => a.nom.localeCompare(b.nom, "fr"));
}
