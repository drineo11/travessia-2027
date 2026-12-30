"""Gera app/data.js a partir do lecionário final (.pdf) e da planilha de séries (.xlsx).

Uso (na pasta Travessia):
    python tools/build_data.py

O PDF final é a fonte de todos os textos. A planilha fornece só o mês e o bloco bíblico.
Precisa do pdftotext, que já vem com o Git para Windows.
Os links das mensagens NÃO ficam aqui: ficam em app/mensagens.js.
"""
import json
import re
import shutil
import subprocess
from datetime import date, timedelta
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "Travessia_2027_Lecionario_A5.pdf"
XLSX = ROOT / "Series 2027 oficial.xlsx"
OUT = ROOT / "app" / "data.js"

INICIO = date(2027, 1, 3)
MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
MES = "(?:%s)" % "|".join(m.upper() for m in MESES)
SIGLAS = ["SEG", "TER", "QUA", "QUI", "SEX"]
DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"]
MOVIMENTOS = ["CENÁRIO", "CHAMADO", "TENSÃO", "EIXO DA REDENÇÃO", "ECO NAS ESCRITURAS"]
# referência bíblica: "Gn 3:1–24", "1Pe 3:18–22", "Êx 3:1–12; 12:1–14", "Fm 8–21"
REF = r"[1-3]?\s?[A-ZÊ][a-zêéíôãó]+\s\d[\d:–\-,; ]*(?:[1-3]?\s?[A-ZÊ][a-zêéíôãó]+\s\d[\d:–\-,; ]*)*"


# Erros de digitação do PDF final, corrigidos só no app: (semana, como está, como fica)
CORRECOES = [
    (3, "Dêem um passo", "Deem um passo"),
    (15, "descrição da a origem", "descrição da origem"),
    (28, "e dúvida de que vale", "e duvida de que vale"),
    (31, "Vinde, pois e reedifiquemos", "Vinde, pois, e reedifiquemos"),
    (35, "de ascenção para", "de ascensão para"),
]


def clean(s):
    s = re.sub(r"\s+", " ", s).strip()
    return re.sub(r"(?<=\w)- (?=\w)", "-", s)  # palavra com hífen quebrada no fim da linha


def corrigir(semana):
    txt = json.dumps(semana, ensure_ascii=False)
    for n, errado, certo in CORRECOES:
        if n == semana["n"]:
            if errado in txt:
                txt = txt.replace(errado, certo)
            else:
                print(f"aviso: correção da semana {n} não é mais necessária: {errado!r}")
    return json.loads(txt)


def pdf_pages():
    exe = shutil.which("pdftotext") or r"C:\Program Files\Git\mingw64\bin\pdftotext.exe"
    raw = subprocess.run([exe, "-layout", "-enc", "UTF-8", str(PDF), "-"],
                         capture_output=True, check=True).stdout
    return raw.decode("utf-8").split("\f")


def sem_calendario(linha):
    """Remove o mini calendário e a aba do mês, impressos ao lado do cabeçalho."""
    l = re.sub(rf"\s+{MES}(?:[–-]{MES})? 20\d\d(?:/20\d\d)?(?:\s+{MES})?\s*$", "", linha)
    l = re.sub(rf"^{MES}\s{{1,}}(?=SEMANA)", "", l)
    l = re.sub(r"(?:^|\s{2,})D S T Q\s?Q S S\s*$", "", l)
    l = re.sub(r"(?:^|\s{2,})[\d ]{7,}$", "", l)
    return l.strip()


def linhas(pagina):
    ls = [l.rstrip() for l in pagina.splitlines() if l.strip()]
    if re.fullmatch(r"\s*\d+", ls[-1]):  # número da página
        ls.pop()
    return ls


def parse_cabecalho(ls):
    """['SEMANA 38 / JOÃO (O APÓSTOLO)', ...resto] -> (número, resto sem o nome)."""
    m = re.match(r"SEMANA (\d+) / (.+)", ls[0])
    resto = ls[1:]
    nome = m.group(2)
    while resto and (nome.count("(") > nome.count(")") or resto[0].startswith("(")):
        nome += " " + resto.pop(0)
    return int(m.group(1)), clean(nome), resto


def parse_domingo(pagina):
    ls = linhas(pagina)
    k = next(i for i, l in enumerate(ls) if re.search(r"S\s?E\s?M\s?A\s?N\s?A\s+" + REF, l) and "B A S E" in l)
    n, nome, tema = parse_cabecalho([x for x in map(sem_calendario, ls[:k]) if x])
    j = next(i for i, l in enumerate(ls) if re.match(r"\s*SEG\s", l))
    base = re.sub(r"^.*?S\s?E\s?M\s?A\s?N\s?A\s+(?=[1-3A-ZÊ])", "", clean(" ".join(ls[k:j])))
    m = re.match(rf"({REF})(.*)$", base)
    texto, sub = clean(m.group(1)), clean(m.group(2)).lstrip("• ")
    out = {"n": n, "personagem": nome, "tema": clean(" ".join(tema)), "texto": texto,
           "subtitulo": sub[:1].upper() + sub[1:], "dias": []}

    inicios = [i for i, l in enumerate(ls) if re.match(rf"\s*(?:{'|'.join(SIGLAS)})\s{{2,}}", l)]
    assert len(inicios) == 5, (n, inicios)
    for d, ini in enumerate(inicios):
        bloco = ls[ini:(inicios + [len(ls)])[d + 1]]
        m = re.match(rf"\s*{SIGLAS[d]}\s+{MOVIMENTOS[d]}\s+({REF})$", bloco[0])
        assert m, (n, bloco[0])
        dia = INICIO + timedelta(days=7 * (n - 1) + d + 1)
        m2 = re.match(rf"\s*(\d\d) ({MES})\s+(.+)$", bloco[1])
        assert m2 and int(m2.group(1)) == dia.day and m2.group(2).lower() == MESES[dia.month - 1], (n, bloco[1])
        corpo = [l.strip() for l in bloco[2:]]
        a = next(i for i, l in enumerate(corpo) if l.startswith("DESCOBRIR "))
        b = next(i for i, l in enumerate(corpo) if l.startswith("VIVER "))
        out["dias"].append({
            "movimento": MOVIMENTOS[d], "titulo": clean(m2.group(3)), "leitura": clean(m.group(1)),
            "reflexao": clean(" ".join(corpo[:a])),
            "descobrir": clean(" ".join(corpo[a:b]))[len("DESCOBRIR "):],
            "viver": clean(" ".join(corpo[b:]))[len("VIVER "):],
            "dia": DIAS[d], "data": dia.isoformat(),
        })
    return out


def parse_casa(pagina):
    ls = [l.strip() for l in linhas(pagina)]
    marcos = ["FIO DA REDENÇÃO", "1 COMEÇAR", "2 ABRIR A BÍBLIA", "3 DESCOBRIR JUNTOS",
              "4 COLOCAR EM PRÁTICA", "5 NOSSA MISSÃO E ORAÇÃO", "ORAÇÃO DA SEMANA"]
    pos = [ls.index(m) for m in marcos]
    fim = next(i for i, l in enumerate(ls) if l.startswith("A DESCOBERTA QUE QUEREMOS GUARDAR"))
    assert pos == sorted(pos) and fim > pos[-1]
    sec = [ls[a + 1:b] for a, b in zip(pos, pos[1:] + [fim])]

    s = next(i for i, l in enumerate(ls) if l.startswith("SEMANA "))
    n, _, resto = parse_cabecalho([x for x in map(sem_calendario, ls[s:pos[0]]) if x])
    k = next(i for i, l in enumerate(resto) if l.startswith("Leitura:"))

    perguntas = []
    for l in sec[3]:
        m = re.match(rf"{len(perguntas) + 1}\s+(.+)", l)
        if m:
            perguntas.append(m.group(1))
        else:
            perguntas[-1] += " " + l
    assert len(perguntas) == 3, n
    pratica = re.match(r"(.+?[.!?])\s+(.+)$", clean(" ".join(sec[4])))
    missao = clean(" ".join(sec[5]))
    assert missao.startswith("Nossa missão ")
    return n, clean(" ".join(sec[0])), {
        "titulo": clean(" ".join(resto[:k])),
        "leitura": clean(" ".join(resto[k:]))[len("Leitura:"):].strip(),
        "comecar": clean(" ".join(sec[1])), "abrir": clean(" ".join(sec[2])),
        "perguntas": [clean(p) for p in perguntas],
        "pratica": {"titulo": pratica.group(1).rstrip("."), "texto": pratica.group(2)},
        "missao": missao[len("Nossa missão "):],
        "oracao": clean(" ".join(sec[6])),
    }


def ler_planilha():
    ws = openpyxl.load_workbook(XLSX, data_only=True)["52 Domingos 2027"]
    return {int(r[0]): {"mes": r[2], "bloco": r[3], "personagem": clean(r[4])}
            for r in ws.iter_rows(min_row=4, values_only=True) if isinstance(r[0], (int, float))}


def periodo(ini):
    fim = ini + timedelta(days=6)
    if ini.month == fim.month:
        return f"{ini.day:02d}–{fim.day:02d} {MESES[ini.month - 1]}"
    return f"{ini.day:02d} {MESES[ini.month - 1]} – {fim.day:02d} {MESES[fim.month - 1]}"


def main():
    paginas = [p for p in pdf_pages() if re.search(r"SEMANA \d+ / ", p)]
    assert len(paginas) == 104, len(paginas)
    planilha = ler_planilha()
    data = []
    for i in range(52):
        w = parse_domingo(paginas[2 * i])
        n, fio, casa = parse_casa(paginas[2 * i + 1])
        assert w["n"] == n == i + 1, (w["n"], n, i + 1)
        s = planilha[n]
        # no PDF o nome vem em maiúsculas; a planilha dá a grafia normal
        assert s["personagem"].upper() == w["personagem"], (s["personagem"], w["personagem"])
        dom = INICIO + timedelta(days=7 * i)
        casa["data"] = (dom + timedelta(days=6)).isoformat()
        data.append(corrigir({
            "n": n, "domingo": dom.isoformat(), "periodo": periodo(dom), "mes": s["mes"], "bloco": s["bloco"],
            "personagem": s["personagem"], "tema": w["tema"], "texto": w["texto"], "subtitulo": w["subtitulo"],
            "fio": fio, "dias": w["dias"], "casa": casa,
        }))
    OUT.write_text("/* Gerado por tools/build_data.py — não edite à mão. */\nwindow.TRAVESSIA_SEMANAS = "
                   + json.dumps(data, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"ok: {len(data)} semanas -> {OUT.name}")


if __name__ == "__main__":
    main()
