"""Prepara as artes da pasta CAPAS/ para o app.

Uso (na pasta Travessia):
    python tools/build_capas.py

Os arquivos devem se chamar "<semana> - <PERSONAGEM>.png" (ex.: "21 - JOSIAS.png").
Gera versões leves em app/assets/semanas/ e preenche o campo `imagem` em
app/mensagens.js, sem mexer em links, pregadores ou outros dados.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DESTINO = ROOT / "app" / "assets" / "semanas"
MENSAGENS = ROOT / "app" / "mensagens.js"
LARGURA = 1280


def slug(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def main():
    js = (ROOT / "app" / "data.js").read_text(encoding="utf-8")
    nomes = {w["n"]: w["personagem"] for w in json.loads(js[js.index("["):js.rindex("]") + 1])}
    txt = MENSAGENS.read_text(encoding="utf-8")
    feitas = []
    for arq in (ROOT / "CAPAS").iterdir():
        m = re.match(r"(\d+)\s*-\s*(.+)\.(?:png|jpe?g|webp)$", arq.name, re.I)
        if not m:
            continue
        n, nome = int(m.group(1)), slug(m.group(2))
        if n not in nomes or not slug(nomes[n]).startswith(nome):
            sys.exit(f"'{arq.name}' não corresponde à semana {n} ({nomes.get(n)})")
        saida = DESTINO / f"{n:02d}-{nome}.webp"
        im = Image.open(arq).convert("RGB")
        im.resize((LARGURA, round(LARGURA * im.height / im.width)), Image.LANCZOS).save(saida, quality=82, method=6)
        txt, k = re.subn(rf'(?m)^(\s*{n}:.*?imagem: ")[^"]*"', rf'\g<1>assets/semanas/{saida.name}"', txt)
        assert k == 1, n
        feitas.append(n)
    MENSAGENS.write_text(txt, encoding="utf-8", newline="\n")
    print("semanas com capa:", sorted(feitas))
    print("ainda sem capa:", [n for n in nomes if n not in feitas])


if __name__ == "__main__":
    main()
