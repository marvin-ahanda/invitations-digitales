/** Un exemple de carton en image (outils/exemples.mjs) : léger, et lisible sans ses polices. */
export const ImageExemple = ({ cle }: { cle: string }) => (
	<picture>
		<source srcset={`/exemples/${cle}.avif`} type="image/avif" />
		<img src={`/exemples/${cle}.webp`} alt="" loading="lazy" decoding="async" />
	</picture>
);
