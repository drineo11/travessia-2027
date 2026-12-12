"""Gera app/data.js a partir do lecionário (.docx) e da planilha de séries (.xlsx).

Uso (na pasta Travessia):
    python tools/build_data.py

Rode de novo sempre que o .docx ou a planilha forem atualizados.
Os links das mensagens NÃO ficam aqui: ficam em app/mensagens.js.
"""
import json
import re
import sys
from datetime import timedelta
from pathlib import Path

import docx
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
DOCX = next(ROOT.glob("*Travessia_2027*.docx"))
XLSX = next(ROOT.glob("Series 2027*.xlsx"))
OUT = ROOT / "app" / "data.js"

MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"]


def clean(s):
    return re.sub(r"[ \t ]+", " ", s).strip()


def read_sheet():
    wb = openpyxl.load_workbook(XLSX, data_only=True)
    ws = wb["52 Domingos 2027"]
    rows = {}
    for r in ws.iter_rows(min_row=4, values_only=True):
        if not isinstance(r[0], (int, float)):
            continue
        n = int(r[0])
        rows[n] = {
            "data": r[1].date(),
            "mes": r[2],
            "bloco": r[3],
            "personagem": clean(r[4] or ""),
            "passagem": clean(r[5] or ""),
            "temaPlanilha": clean(r[6] or ""),
            "elo": clean(r[7] or ""),
            "pregador": clean(r[8] or "") if r[8] else "",
        }
    return rows


def parse_paragraphs(d):
    lines = [p.text for p in d.paragraphs if p.text.strip()]
    weeks = {}
    i = 0
    while i < len(lines):
        m = re.match(r"\s*SEMANA\s+(\d+)\s+/\s+(.+)", lines[i])
        if not m:
            i += 1
            continue
        n = int(m.group(1))
        # bloco vai até o próximo cabeçalho "TRAVESSIA  •"
        j = i + 1
        block = []
        while j < len(lines) and not lines[j].startswith("TRAVESSIA  •  NOSSOS PASSOS"):
            block.append(lines[j])
            j += 1
        w = weeks.setdefault(n, {"nomeDoc": clean(m.group(2))})
        if "domingo" not in w:
            w["domingo"] = parse_sunday(block)
        else:
            w["casa"] = parse_home(block)
        i = j
    return weeks


def parse_sunday(block):
    out = {"tema": clean(block[0]), "texto": "", "subtitulo": "", "fio": ""}
    for k, l in enumerate(block):
        if l.startswith("TEXTO-BASE DA SEMANA"):
            rest = l[len("TEXTO-BASE DA SEMANA"):]
            parts = rest.split("•", 1)
            out["texto"] = clean(parts[0])
            if len(parts) > 1:
                out["subtitulo"] = clean(parts[1])
        if l.strip() == "FIO DA REDENÇÃO" and k + 1 < len(block):
            out["fio"] = clean(block[k + 1])
    return out


def parse_home(block):
    out = {"titulo": clean(block[0]), "leitura": "", "comecar": "", "abrir": "",
           "perguntas": [], "pratica": {"titulo": "", "texto": ""}, "missao": "", "oracao": ""}
    sec = None
    for l in block[1:]:
        s = l.strip()
        if s.startswith("DESCOBERTAS EM CASA"):
            m = re.search(r"Leitura:\s*(.+)$", s)
            out["leitura"] = clean(m.group(1)) if m else ""
            continue
        m = re.match(r"^([1-5])\s{2,}(.+)$", s)
        if m and m.group(2).isupper():
            sec = int(m.group(1))
            continue
        if s in ("A DESCOBERTA QUE QUEREMOS GUARDAR", "POR QUEM VAMOS ORAR"):
            sec = None
            continue
        if sec == 1:
            out["comecar"] = clean(s)
        elif sec == 2:
            out["abrir"] = clean(s)
        elif sec == 3:
            out["perguntas"].append(clean(re.sub(r"^\d+\.\s*", "", s)))
        elif sec == 4:
            parts = re.split(r"\.\s{2,}", s, maxsplit=1)
            if len(parts) != 2:
                m = re.match(r"^([^.]{3,40})\.\s+(.+)$", s)
                parts = [m.group(1), m.group(2)] if m else [s]
            if len(parts) == 2:
                out["pratica"] = {"titulo": clean(parts[0]), "texto": clean(parts[1])}
            else:
                out["pratica"] = {"titulo": "", "texto": clean(s)}
        elif sec == 5:
            if s.startswith("Nossa missão"):
                out["missao"] = clean(s[len("Nossa missão"):])
            elif s.startswith("Oração da semana"):
                out["oracao"] = clean(s[len("Oração da semana"):])
    return out


def parse_day(text):
    ls = [l for l in text.split("\n") if l.strip()]
    m = re.match(r"^(\S+)\s+/\s+(.+?)\s{3,}(.+)$", ls[0])
    mov, titulo = clean(m.group(2)), clean(m.group(3))
    leitura = clean(ls[1].replace("LEITURA", "", 1))
    corpo = clean(" ".join(ls[2:-1]))
    m2 = re.match(r"^Descobrir\s+(.+?)\s+Viver\s+(.+)$", ls[-1].strip())
    return {"movimento": mov, "titulo": titulo, "leitura": leitura, "reflexao": corpo,
            "descobrir": clean(m2.group(1)), "viver": clean(m2.group(2))}


def fmt_range(start):
    end = start + timedelta(days=6)
    if start.month == end.month:
        return f"{start.day:02d}–{end.day:02d} {MESES[start.month-1]}"
    return f"{start.day:02d} {MESES[start.month-1]} – {end.day:02d} {MESES[end.month-1]}"


def main():
    d = docx.Document(DOCX)
    sheet = read_sheet()
    weeks = parse_paragraphs(d)
    tables = [t.cell(0, 0).text for t in d.tables]
    assert len(tables) == 52 * 6, len(tables)
    assert len(weeks) == 52, len(weeks)

    data = []
    for n in range(1, 53):
        chunk = tables[(n - 1) * 6:(n - 1) * 6 + 6]
        assert chunk[5].startswith("ENCONTRO"), (n, chunk[5][:40])
        dias = []
        for k, t in enumerate(chunk[:5]):
            day = parse_day(t)
            day["dia"] = DIAS[k]
            day["data"] = (sheet[n]["data"] + timedelta(days=k + 1)).isoformat()
            dias.append(day)
        w, s = weeks[n], sheet[n]
        casa = w["casa"]
        casa["data"] = (s["data"] + timedelta(days=6)).isoformat()
        data.append({
            "n": n,
            "domingo": s["data"].isoformat(),
            "periodo": fmt_range(s["data"]),
            "mes": s["mes"],
            "bloco": s["bloco"],
            "personagem": s["personagem"],
            "tema": w["domingo"]["tema"],
            "texto": w["domingo"]["texto"] or s["passagem"],
            "subtitulo": w["domingo"]["subtitulo"],
            "fio": w["domingo"]["fio"],
            "elo": s["elo"],
            "dias": dias,
            "casa": casa,
        })
        for key in ("comecar", "abrir", "missao", "oracao"):
            if not casa[key]:
                print(f"aviso: semana {n} sem '{key}'", file=sys.stderr)
        if len(casa["perguntas"]) != 3:
            print(f"aviso: semana {n} com {len(casa['perguntas'])} perguntas", file=sys.stderr)

    js = "/* Gerado por tools/build_data.py — não edite à mão. */\nwindow.TRAVESSIA_SEMANAS = " + \
        json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
    OUT.write_text(js, encoding="utf-8")
    print(f"ok: {len(data)} semanas -> {OUT}")


if __name__ == "__main__":
    main()
