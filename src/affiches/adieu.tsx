/** « Adieu » : un portrait en noir et blanc, un nom doré et une bande d'invitation, pour un hommage. */
import { useContext } from "hono/jsx";
import {
	ContexteNom,
	Details,
	Image,
	Ligne,
	LigneAjustee,
	Marque,
	nommer,
	Personne,
	Pile,
} from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { ajuster, mesure } from "./texte.ts";
import { TITRES } from "./titres.ts";

const BLANC = "#ffffff",
	GRIS = "#c9c9c9";
/** Le haut garde les places et les tailles de l'affiche d'origine, large de 736. */
const K = 1.4674;
/** « Papa Antoine » : le titre donné à la personne est d'une autre police que son nom. */
const CIVILITE =
	/^(papa|maman|mama|mami|papi|tata|tonton|monsieur|madame|mademoiselle|m\.|mme|mlle|dr|docteur|pasteur|r[ée]v[ée]rend|abb[ée]|p[èe]re|s[œo]e?ur|chef|sa majest[ée]|honorable|professeur|pr|feu|veuve|ma'a|t[âa]) (.+)$/i;

/** Le nom, doré, sur une ou deux lignes. */
function Nom({ titre }: { titre: string }) {
	const m = CIVILITE.exec(titre.trim()),
		civil = m ? m[1].toUpperCase() : "",
		{ l: or, t: nom } = nommer(
			useContext(ContexteNom),
			{ p: "zalando", c: 67.3, f: "url(#ad-or)" },
			(m ? m[2] : titre.trim()).toUpperCase(),
		);
	const devant = civil ? mesure(civil, "amarante", 52) + 14 : 0;
	// Un nom court tient avec le titre ; un nom long passe à la ligne, comme sur l'affiche d'origine.
	const seul = mesure(nom, or.p, or.c) + devant <= 563;
	const mots = nom.split(" "),
		premier = seul ? nom : mots.length > 1 ? mots[0] : "",
		second = seul ? "" : mots.length > 1 ? mots.slice(1).join(" ") : nom;
	const c1 = Math.min(or.c, (or.c * (563 - devant)) / Math.max(mesure(premier, or.p, or.c), 1)),
		l1 = mesure(premier, or.p, c1) + devant,
		x = 368.5 - l1 / 2,
		y = second ? 731 : 763;
	const bas = ajuster(second, or.p, or.c * 0.875, 563);
	return (
		<>
			{civil && (
				<Ligne x={x} y={y - 3} a="start" p="amarante" c={52} f={BLANC}>
					{civil}
				</Ligne>
			)}
			{premier && (
				<Ligne x={x + devant} y={y} a="start" p={or.p} c={c1} f={or.f}>
					{premier}
				</Ligne>
			)}
			{second && (
				<Ligne x={368.5} y={787} p={or.p} c={bas.corps} f={or.f}>
					{second}
				</Ligne>
			)}
		</>
	);
}

export const Adieu: Dessin = ({ d, photo }) => (
	<>
		<Image src="adieu-fond" />
		<linearGradient id="ad-or" gradientUnits="userSpaceOnUse" x1="87" x2="650" y1="0" y2="60">
			<stop stop-color="#fff3bd" />
			<stop offset=".2" stop-color="#f3cf6b" />
			<stop offset=".38" stop-color="#b8741c" />
			<stop offset=".52" stop-color="#ffeeb0" />
			<stop offset=".68" stop-color="#d9a13a" />
			<stop offset=".82" stop-color="#fff1b8" />
			<stop offset="1" stop-color="#c98a2b" />
		</linearGradient>
		<g transform={`translate(0 20) scale(${K})`}>
			{d.age && (
				<g transform="translate(370 465) scale(1 1.3)" opacity=".16">
					<LigneAjustee x={0} y={0} l={450} p="rokkitt" c={500} f={BLANC}>
						{d.age}
					</LigneAjustee>
				</g>
			)}
		</g>
		<Personne photo={photo}>
			<radialGradient id="ad-halo" cx="540" cy="330" r="430" gradientUnits="userSpaceOnUse">
				<stop stop-color="#fff2cf" stop-opacity=".95" />
				<stop offset=".18" stop-color="#ffdf9a" stop-opacity=".55" />
				<stop offset=".5" stop-color="#e9c27a" stop-opacity=".18" />
				<stop offset="1" stop-color="#e9c27a" stop-opacity="0" />
			</radialGradient>
			<linearGradient id="ad-cire">
				<stop stop-color="#8f8f8f" />
				<stop offset=".35" stop-color="#f4f1ea" />
				<stop offset="1" stop-color="#77736d" />
			</linearGradient>
			<linearGradient id="ad-fonte" x2="0" y2="1">
				<stop stop-color="#1b1b1b" stop-opacity="0" />
				<stop offset="1" stop-color="#1b1b1b" />
			</linearGradient>
			<path fill="url(#ad-halo)" d="M60 0h960v800H60z" />
			<path
				fill="url(#ad-cire)"
				d="M476 432c14-12 40-16 64-16s50 4 64 16c6 6 8 26 8 44v280H468V470c0-16 2-32 8-38z"
			/>
			<path
				fill="#fffaf0"
				d="M480 430c18-10 40-12 60-12s44 2 60 12c-14 10-36 14-60 14s-46-4-60-14z"
			/>
			<path fill="url(#ad-fonte)" d="M460 560h160v200H460z" />
			<path d="M540 430v-34" stroke="#3a2a1a" stroke-width="5" stroke-linecap="round" />
			<path fill="#ffb13d" d="M540 250c26 48 42 76 42 106a42 42 0 0 1-84 0c0-30 16-58 42-106z" />
			<path fill="#fff6d8" d="M540 304c14 28 22 42 22 60a22 22 0 0 1-44 0c0-18 8-32 22-60z" />
		</Personne>
		{d.type === "hommage" ? (
			<g fill-rule="evenodd">
				<path fill="url(#ad-or)" d={TITRES.rappeleADieuOr} />
				<path fill={BLANC} d={TITRES.rappeleADieuBlanc} />
			</g>
		) : (
			<Pile
				x={540}
				y={690}
				l={620}
				h={200}
				rangs={[{ t: d.fete, p: "amarante", c: 92, f: BLANC, i: 1.05 }]}
			/>
		)}
		<g transform={`translate(0 20) scale(${K})`}>
			<Nom titre={d.e.titre} />
			{d.age ? (
				<>
					<path d="M201 845h75M461 845h75" stroke="#c51a1a" stroke-width="1.300" />
					<rect x="285" y="817" width="165" height="56" fill="#ee0505" />
					<Ligne x={367.5} y={860} p="zalando" c={39} f={BLANC}>
						{`${d.age} ans`}
					</Ligne>
				</>
			) : (
				<path d="M201 845h335" stroke="#c51a1a" stroke-width="1.300" />
			)}
		</g>
		<Pile
			x={540}
			y={1318}
			l={820}
			h={104}
			rangs={[
				{ t: d.e.surtitre, p: "montserrat-600", c: 29, f: BLANC, i: 1.35 },
				{ t: d.e.phrase, p: "montserrat-400", c: 28, f: "#dedede", i: 1.4 },
			]}
		/>
		<Details
			d={d}
			x={116}
			y={1444}
			l={860}
			h={d.invite ? 270 : 312}
			s={{
				etiquette: { p: "montserrat-700", c: 24, e: 2, f: "#e7bd62" },
				fort: { p: "montserrat-700", c: 32, f: BLANC },
				texte: { p: "montserrat-400", c: 29, f: "#e6e6e6" },
				filet: "#4a4a4a",
			}}
		/>
		{d.invite && (
			<LigneAjustee x={540} y={1756} l={820} p="montserrat-600" c={31} f={GRIS}>
				{`Pour ${d.invite}`}
			</LigneAjustee>
		)}
		<path fill="#767676" d="M0 1784h1080v136H0z" />
		<LigneAjustee x={540} y={1838} l={900} p="bebas-neue" c={27.3} e={8} f={BLANC}>
			PARENTS, AMIS ET CONNAISSANCES SONT CORDIALEMENT INVITÉS
		</LigneAjustee>
		<Marque x={540} y={1892} h={30} />
	</>
);
