# Assemble les lignes du carrousel et les compresse. Appelé par outils/bandes.mjs, qui lui envoie la liste des images.
import json
import sys
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw


def coller(images, hauteur, ecart, arrondi):
    """Les images à la même hauteur, côte à côte, coins arrondis, sur fond transparent, et leurs bords gauches."""
    reduites = [i.resize((round(i.width * hauteur / i.height), hauteur), Image.LANCZOS) for i in images]
    bande = Image.new("RGBA", (sum(i.width + ecart for i in reduites), hauteur))
    x, places = 0, []
    for i in reduites:
        places.append(x)
        masque = Image.new("L", (i.width * 4, i.height * 4), 0)
        ImageDraw.Draw(masque).rounded_rectangle(
            (0, 0, i.width * 4 - 1, i.height * 4 - 1), arrondi * 4, fill=255
        )
        bande.paste(i, (x, 0), masque.resize(i.size, Image.LANCZOS))
        x += i.width + ecart
    return bande, places


c = json.load(sys.stdin)
sortie = c["sortie"]
taches, mesures = [], {}
for nom, fichiers in c["bandes"].items():
    images = [Image.open(f).convert("RGB") for f in fichiers]
    for genre, r in (("avif", c["image"]), ("webp", c["secours"])):
        h = r["hauteur"]
        bande, places = coller(images, h, round(h * c["ecart"]), round(h * 0.045))
        if genre == "avif":
            mesures[nom] = {"largeur": bande.width, "places": places}
            options = {"quality": r["qualite"], "speed": 2, "subsampling": "4:2:0"}
        else:
            options = {"quality": r["qualite"], "method": 6, "alpha_quality": 60}
        taches.append((bande, f"{sortie}/{nom}.{genre}", options))
with ThreadPoolExecutor(4) as equipe:
    list(equipe.map(lambda t: t[0].save(t[1], **t[2]), taches))
print(json.dumps(mesures))
