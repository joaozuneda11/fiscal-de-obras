#!/usr/bin/env python3
"""Linhas e blocos duplicados entre arquivos JS (método do relatório 01 §4).

Uso:
  python3 duplicadas.py arq1.js arq2.js arq3.js
  python3 duplicadas.py --rev 1795ebc --repo /caminho/do/repo obras/static/obras/js/mapa.js ...

Método: normaliza espaços, tira comentários `//` (exceto linhas que começam com http),
ignora linhas de 3 caracteres ou menos e fechamentos triviais (`}`, `});`, `try {`...).
Compara (a) conjuntos de linhas significativas e (b) blocos de >= N linhas consecutivas
idênticas (N = 4 por padrão; os blocos comparam as linhas normalizadas, inclusive as triviais).
Imprime tabelas em Markdown.
"""
import argparse
import itertools
import os
import re
import subprocess
from collections import defaultdict

TRIVIAIS = {"}", "});", "};", "{", "} catch {", "try {", "} finally {", ")", "]", "],", "})),", "},", "});"}


def norm(linha):
    linha = linha.strip()
    if not linha.startswith("http"):
        linha = re.sub(r"//.*$", "", linha).strip()
    return re.sub(r"\s+", " ", linha)


def ler(caminho, rev, repo):
    if rev:
        return subprocess.run(["git", "-C", repo, "show", f"{rev}:{caminho}"], check=True,
                              capture_output=True, text=True).stdout
    with open(caminho, encoding="utf-8") as f:
        return f.read()


def significativas(linhas):
    return [(n, l) for n, l in linhas if len(l) > 3 and l not in TRIVIAIS]


def blocos(la_num, lb_num, n_min):
    la = [l for _, l in la_num]
    lb = [l for _, l in lb_num]
    idx = defaultdict(list)
    for j in range(len(lb) - n_min + 1):
        idx[tuple(lb[j:j + n_min])].append(j)
    res, i = [], 0
    while i < len(la) - n_min + 1:
        t = tuple(la[i:i + n_min])
        if t in idx and any(x.strip() for x in t):
            j = idx[t][0]
            k = n_min
            while i + k < len(la) and j + k < len(lb) and la[i + k] == lb[j + k]:
                k += 1
            res.append((la_num[i][0], la_num[i + k - 1][0], lb_num[j][0], lb_num[j + k - 1][0], k))
            i += k
        else:
            i += 1
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("arquivos", nargs="+")
    ap.add_argument("--rev", help="lê os arquivos deste commit (git show REV:caminho)")
    ap.add_argument("--repo", default=".", help="repositório para --rev")
    ap.add_argument("--min", type=int, default=4, help="tamanho mínimo do bloco (padrão 4)")
    ap.add_argument("--maiores", type=int, default=8, help="quantos blocos maiores listar")
    a = ap.parse_args()

    nomes = [os.path.basename(x) for x in a.arquivos]
    lin, total = {}, {}
    for caminho, nome in zip(a.arquivos, nomes):
        raw = ler(caminho, a.rev, a.repo).split("\n")
        if raw and raw[-1] == "":
            raw = raw[:-1]
        total[nome] = len(raw)
        lin[nome] = [(i + 1, norm(l)) for i, l in enumerate(raw)]
    S = {k: {l for _, l in significativas(v)} for k, v in lin.items()}

    origem = f"commit `{a.rev}`" if a.rev else "arquivos no disco"
    print(f"Fonte: {origem}. Blocos de >= {a.min} linhas consecutivas idênticas.\n")
    print("| Arquivo | Linhas | Linhas significativas distintas |")
    print("|---|---|---|")
    for k in nomes:
        print(f"| {k} | {total[k]} | {len(S[k])} |")
    print()
    print("| Par | Linhas significativas idênticas | Blocos | Linhas em blocos | % do 1º arquivo em blocos |")
    print("|---|---|---|---|---|")
    todos = []
    for x, y in itertools.combinations(nomes, 2):
        b = blocos(lin[x], lin[y], a.min)
        em = sum(t[4] for t in b)
        todos += [(x, y, t) for t in b]
        print(f"| {x} × {y} | {len(S[x] & S[y])} (de {len(S[x])} e {len(S[y])}) | {len(b)} | {em} | {100 * em / total[x]:.0f}% de {total[x]} |")
    if len(nomes) >= 3:
        comum = set.intersection(*S.values())
        print(f"| Em todos os {len(nomes)} | {len(comum)} | — | — | — |")
    print()
    print(f"Blocos maiores (até {a.maiores}):\n")
    for x, y, t in sorted(todos, key=lambda z: -z[2][4])[:a.maiores]:
        print(f"- `{x}:{t[0]}-{t[1]}` == `{y}:{t[2]}-{t[3]}` ({t[4]} linhas)")


if __name__ == "__main__":
    main()
