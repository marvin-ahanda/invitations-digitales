/** « Bleu ciel » : un grand portrait, un panneau bleu et des touches de jaune. */
import { Image, Ligne, LigneAjustee, Marque, Personne, Pile, Programme } from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { ajuster } from "./texte.ts";
import { TITRES } from "./titres.ts";

const BLANC = "#ffffff",
	JAUNE = "#ffc800",
	NUIT = "#143f5e";
/** Le haut garde les places et les tailles de l'affiche d'origine, large de 736. */
const K = 1.4674;
/** « M. et Mme Mballa » reçoit « La famille de » ; « Les familles Kamga et Diop » ou « Ses parents » se suffisent. */
const DES_NOMS = /^(?!(?:l[ea]s?|leurs?|ses|son|sa|nos|notre|avec|familles?)\b)\p{Lu}/iu;
const LIEU_DE_CULTE = /\b([ée]glise|chapelle|cath[ée]drale|basilique|paroisse|temple|culte)\b/i;

const Etiquette = ({ y, children }: { y: number; children: string }) => (
	<>
		<path d={`M208 ${y + 14}l12 11l-12 11z`} fill="#6fb2df" />
		<rect x="84" y={y} width="126" height="50" rx="8" fill="url(#ci-barre)" />
		<LigneAjustee x={147} y={y + 30} l={110} p="montserrat-800" c={14} e={1.6} f={BLANC}>
			{children}
		</LigneAjustee>
	</>
);

export const Ciel: Dessin = ({ d, photo }) => {
	const grace = /action de gr[aâ]ces?/i.test(`${d.e.surtitre} ${d.e.phrase} ${d.e.titre}`),
		hotes = d.e.surtitre.split(/ (?:&|et) (?=\p{Lu})/u).map((h) => h.toUpperCase()),
		sujet =
			d.type === "bapteme" ? d.e.titre.replace(/^bapt[êe]me (?:de |d['’]|du )/i, "") : d.e.titre,
		rangs = Math.min(d.etapes.length, 6);
	return (
		<>
			<Image src="ciel-fond" />
			<circle cx="540" cy="-211" r="323" fill="none" stroke="#7cb4e0" stroke-width="82" />
			<Personne photo={photo}>
				<radialGradient id="ci-lune" cx=".36" cy=".34" r=".8">
					<stop stop-color="#ffffff" />
					<stop offset=".6" stop-color="#eaf5fd" />
					<stop offset="1" stop-color="#b9dcf3" />
				</radialGradient>
				<path fill="url(#ci-lune)" d="M386 252a236 236 0 1 0 150 404a196 196 0 1 1-150-404z" />
				<g fill={BLANC}>
					<path d="M36 842a62 62 0 0 1 60-78a88 88 0 0 1 166-22a72 72 0 0 1 108 46a50 50 0 0 1-6 100H78a46 46 0 0 1-42-46z" />
					<path
						opacity=".72"
						d="M330 340a32 32 0 0 1 32-40a46 46 0 0 1 86-10a36 36 0 0 1 54 24a26 26 0 0 1-4 52H352a24 24 0 0 1-22-26z"
					/>
				</g>
				<g fill={JAUNE}>
					<path d="M452 470l9 25l26 1l-21 16l8 26l-22-15l-22 15l8-26l-21-16l26-1z" />
					<path d="M126 356l6 17l18 1l-14 11l5 17l-15-10l-15 10l5-17l-14-11l18-1z" />
					<path d="M300 250l5 13l14 1l-11 8l4 13l-12-8l-12 8l4-13l-11-8l14-1z" />
				</g>
			</Personne>
			<linearGradient id="ci-panneau" x2="1" y2="1">
				<stop stop-color="#1473bd" />
				<stop offset="1" stop-color="#7ebbe3" />
			</linearGradient>
			<linearGradient id="ci-barre">
				<stop stop-color="#1473bd" />
				<stop offset="1" stop-color="#5fa7da" />
			</linearGradient>
			<linearGradient id="ci-titre" gradientUnits="userSpaceOnUse" x1="120" x2="620" y1="0" y2="0">
				<stop stop-color="#1b7ec4" />
				<stop offset="1" stop-color="#4f9fd8" />
			</linearGradient>
			<g transform={`scale(${K})`}>
				<LigneAjustee x={526} y={193} l={246} p="great-vibes" c={27} e={4} f="#2a5f86">
					Invitation spéciale
				</LigneAjustee>
				<path
					fill="url(#ci-panneau)"
					d="M397 229H627a45 45 0 0 1 45 45V543a12 12 0 0 1-12 12H430a45 45 0 0 1-45-45V241a12 12 0 0 1 12-12z"
				/>
				<g fill="none" stroke={BLANC} stroke-width="1.300">
					<path d="M522 265c-10 0-12-10-5-12c5-1 7 5 3 7M522 265c10 0 12-10 5-12c-5-1-7 5-3 7M508 262c-10-14-22-8-20 0c2 6 9 4 8-1M536 262c10-14 22-8 20 0c-2 6-9 4-8-1M488 260c-14-2-22 10-34 6c-16-6-28-16-40-8c-6 5-2 12 4 9M556 260c14-2 22 10 34 6c16-6 28-16 40-8c6 5 2 12-4 9" />
				</g>
				<path fill={BLANC} d="M522 239c5 6 5 10 0 13c-5-3-5-7 0-13z" />
				{DES_NOMS.test(d.e.surtitre) && (
					<Ligne x={523} y={294.5} p="montserrat-600" c={9.3} e={3.2} f={BLANC}>
						LA FAMILLE DE
					</Ligne>
				)}
				<Pile
					x={523}
					y={302}
					l={262}
					h={62}
					rangs={hotes.flatMap((h, n) => [
						{ t: n ? "&" : "", p: "montserrat-700" as const, c: 14, f: BLANC, i: 1 },
						{ t: h, p: "montserrat-800" as const, c: 15.5, f: BLANC, i: 1.08 },
					])}
				/>
				<Pile
					x={523}
					y={d.e.surtitre ? 372 : 288}
					l={256}
					h={d.e.surtitre ? 84 : 168}
					rangs={[
						{ t: d.e.phrase, p: "montserrat-500", c: 16.3, f: BLANC, i: 0.98, apres: 4 },
						{
							t: sujet.toUpperCase(),
							p: "montserrat-700",
							c: d.e.surtitre ? 16.6 : 27,
							f: BLANC,
							i: 1.08,
						},
					]}
				/>
				<path fill={JAUNE} d="M522 462h16l-8 14z" />
				<rect x="452" y="486" width="153" height="139" rx="12" fill="#1a6bac" />
				<path fill="#5a9fd4" d="M484 625a48 24 0 0 1 90 0z" />
				<LigneAjustee x={528} y={515} l={130} p="montserrat-400" c={19.3} f={BLANC}>
					{d.jourSemaine.toUpperCase()}
				</LigneAjustee>
				<Ligne x={528} y={549} p="montserrat-900" c={33.9} f={JAUNE}>
					{d.jour.toUpperCase()}
				</Ligne>
				<LigneAjustee x={528} y={575} l={136} p="montserrat-500" c={27.9} f={JAUNE}>
					{d.mois.toUpperCase()}
				</LigneAjustee>
				<Ligne x={528} y={600} p="montserrat-900" c={22.2} f={BLANC}>
					{d.annee}
				</Ligne>
				<rect x="66" y="753" width="592" height="74" rx="37" fill="url(#ci-barre)" />
				<rect x="456" y="753" width="202" height="74" rx="37" fill={JAUNE} />
				<g
					transform="translate(92 773)"
					fill="none"
					stroke={BLANC}
					stroke-width="1.700"
					stroke-linejoin="round"
				>
					{LIEU_DE_CULTE.test(d.lieu) ? (
						<path d="M14 0v6M11 3h6M4 26V14l10-8l10 8v12M0 26V19l4-3M28 26V19l-4-3M0 26h28M11 26v-7a3 3 0 0 1 6 0v7" />
					) : (
						<path d="M14 27C6 18 4 14 4 10a10 10 0 0 1 20 0c0 4-2 8-10 17zM14 6a4 4 0 1 0 0 8a4 4 0 0 0 0-8z" />
					)}
				</g>
				<Lieu lieu={d.lieu} />
				<Ligne x={557} y={783} p="montserrat-500" c={20.4} f="#17405a">
					{d.heure}
				</Ligne>
				<Ligne x={557} y={808} p="montserrat-900" c={21.1} f="#17405a">
					PRÉCISES
				</Ligne>
				{d.theme && (
					<>
						<Etiquette y={852}>THÈME</Etiquette>
						<Pile
							x={236}
							y={850}
							l={420}
							h={54}
							a="start"
							rangs={[
								{ t: d.theme, p: "montserrat-700", c: 23, f: NUIT, i: 1.15, pastilles: d.couleurs },
							]}
						/>
					</>
				)}
				{!d.etapes.length && (
					<LigneAjustee x={368} y={1010} l={560} p="great-vibes" c={46} f="#2a5f86">
						{d.type === "hommage"
							? "Votre présence nous touchera"
							: "Votre présence fera notre joie"}
					</LigneAjustee>
				)}
				{d.etapes.length > 0 && (
					<>
						<Etiquette y={d.theme ? 926 : 852}>PROGRAMME</Etiquette>
						<Programme
							d={d}
							x={236}
							y={d.theme ? 959 : 885}
							l={420}
							pas={Math.min(44, 210 / rangs)}
							max={6}
							heure={{ p: "montserrat-800", c: 23, f: NUIT }}
							titre={{ p: "montserrat-500", c: 23, f: NUIT }}
						/>
					</>
				)}
			</g>
			{d.type === "bapteme" ? (
				<g fill="url(#ci-titre)" fill-rule="evenodd">
					<path d={TITRES.bapteme} />
					<path d={grace ? TITRES.actionDeGrace : TITRES.baptemePoint} />
				</g>
			) : (
				<Pile
					x={120}
					y={850}
					l={510}
					h={220}
					a="start"
					rangs={[{ t: `${d.fete}.`, p: "parkinsans", c: 74, f: "url(#ci-titre)", i: 0.96 }]}
				/>
			)}
			{d.type === "bapteme" && grace && (
				<g transform={`scale(${K})`}>
					<path
						fill={JAUNE}
						stroke="#1b7ec4"
						stroke-width="1.200"
						d="M334 585h39a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H342l-3 6l-2-6h-3a6 6 0 0 1-6-6v-20a6 6 0 0 1 6-6z"
					/>
					<Ligne x={353.5} y={607} p="parkinsans" c={19} f="#1b6cae">
						et
					</Ligne>
				</g>
			)}
			<g fill={BLANC}>
				<path
					opacity=".55"
					d="M0 1766c40-50 110-46 138-6c30-44 104-44 128 8c44-18 88 6 92 48c60-34 124-10 140 40H0zM1080 1700c-46-34-112-16-122 36c-46-26-100 2-100 50c-50-10-92 18-96 70h318z"
				/>
				<path d="M0 1842c30-34 84-34 108-2c24-40 96-42 122 2c30-24 74-16 90 14c40-30 98-22 122 14c30-26 78-22 100 8c26-32 84-34 108-2c24-36 88-38 112 0c30-32 84-30 106 4c22-40 86-44 112-4c24-30 68-34 100-12v56H0z" />
			</g>
			{d.invite && (
				<LigneAjustee x={540} y={1802} l={800} p="montserrat-700" c={34} f={NUIT}>
					{`Pour ${d.invite}`}
				</LigneAjustee>
			)}
			<Marque x={540} y={1890} sombre />
		</>
	);
};

/** Le nom du lieu en grand et, après la première virgule, le reste en petit. */
function Lieu({ lieu }: { lieu: string }) {
	const i = lieu.indexOf(","),
		nom = ajuster((i > 0 ? lieu.slice(0, i) : lieu).toUpperCase(), "montserrat-700", 16.8, 318, 2),
		haut = nom.lignes.length > 1 ? 783 : i > 0 ? 787.5 : 796;
	return (
		<>
			{nom.lignes.map((s, n) => (
				<Ligne
					x={130}
					y={haut + n * nom.corps}
					a="start"
					p="montserrat-700"
					c={nom.corps}
					f={BLANC}
				>
					{s}
				</Ligne>
			))}
			{i > 0 && (
				<LigneAjustee
					x={130}
					y={haut + (nom.lignes.length - 1) * nom.corps + 14}
					l={318}
					a="start"
					p="montserrat-500"
					c={12.5}
					f={BLANC}
				>
					{lieu
						.slice(i + 1)
						.trim()
						.toUpperCase()}
				</LigneAjustee>
			)}
		</>
	);
}
