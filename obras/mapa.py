"""Dados da tela do mapa: pontos, contagens por município e ranking.

Tudo sai do mesmo recorte filtrado que alimenta os indicadores, para o mapa nunca mostrar
outra coisa. O JSON vai inteiro na página (bloco #obras-dados) e é trocado pelo HTMX a cada
filtro; por isso cada ponto leva só o mínimo e o resto (nome, órgão, valor) vem no balão.
"""

from collections import Counter

from django.db.models import Count, Sum
from django.urls import reverse

from .models import Municipio, Obra

# Ordem de gravidade: legenda, anel dos grupos e barras do ranking.
ORDEM = [
    Obra.Categoria.PARADA,
    Obra.Categoria.ATRASADA,
    Obra.Categoria.SEM_INICIO,
    Obra.Categoria.EM_EXECUCAO,
    Obra.Categoria.CADASTRADA,
    Obra.Categoria.CONCLUIDA,
    Obra.Categoria.CANCELADA,
    Obra.Categoria.OUTRA,
]
TAMANHO_RANKING = 10


def _pontos(qs):
    pontos = []
    for id_projeto, lat, lon, categoria, origem in qs.exclude(lat=None).values_list(
        "id_projeto", "lat", "lon", "categoria", "origem_localizacao"
    ):
        p = {"id": id_projeto, "lat": round(lat, 5), "lon": round(lon, 5), "c": categoria}
        if origem == Obra.OrigemLocalizacao.CENTRO_MUNICIPIO:
            p["a"] = 1  # local aproximado: o mapa desenha com outro símbolo
        pontos.append(p)
    return pontos


def _por_municipio(qs):
    """{cod_ibge: {"nome", "c": {categoria: n}, "v": {categoria: reais}}}, numa consulta só."""
    linhas = (
        qs.exclude(municipio=None)
        .values("municipio_id", "municipio__nome", "categoria")
        .annotate(n=Count("id_projeto", distinct=True), v=Sum("valor_previsto"))
        .order_by()
    )
    municipios = {}
    for linha in linhas:
        m = municipios.setdefault(linha["municipio_id"], {"nome": linha["municipio__nome"], "c": {}, "v": {}})
        m["c"][linha["categoria"]] = linha["n"]
        # Reais inteiros bastam para colorir e para "R$ 12,3 mi"; o valor exato está na lista.
        # Nenhuma obra da situação com valor informado: null, não 0 (o mapa pinta "sem valor", bug 28).
        m["v"][linha["categoria"]] = None if linha["v"] is None else int(linha["v"])
    return municipios


def _tambem(qs):
    """{cod_ibge: n} das obras ligadas ao município cuja sede é outro (D9: contam só na sede)."""
    contagem = Counter(
        municipio
        for municipio, sede in Obra.municipios.through.objects.filter(obra__in=qs).values_list("municipio_id", "obra__municipio_id")
        if municipio != sede
    )
    return dict(contagem)


def _ranking(municipios, url_com, rotulos):
    ordenados = sorted(municipios.items(), key=lambda kv: (-sum(kv[1]["c"].values()), kv[1]["nome"]))[:TAMANHO_RANKING]
    if not ordenados:
        return []
    maior = sum(ordenados[0][1]["c"].values())
    ranking = []
    for cod, m in ordenados:
        n = sum(m["c"].values())
        ranking.append({
            "cod": cod,
            "nome": m["nome"],
            "n": n,
            # Abre o painel do município (sem JS, recarrega com ?aberto=); não filtra.
            "url": url_com(aberto=cod),
            # Cada parte é um pedaço da barra, em % da barra do maior município.
            "partes": [
                {"c": c, "rotulo": rotulos[c], "n": m["c"][c], "pct": round(100 * m["c"][c] / maior, 2)}
                for c in ORDEM if m["c"].get(c)
            ],
        })
    return ranking


def montar(qs, municipio_ativo, url_com):
    """Contexto do mapa. `url_com(**trocas)` monta o endereço com os filtros atuais trocados."""
    municipios = _por_municipio(qs)
    por_categoria = dict(qs.values_list("categoria").annotate(n=Count("id_projeto", distinct=True)).order_by())
    rotulos = dict(Obra.Categoria.choices)
    nome_ativo = Municipio.objects.filter(pk=municipio_ativo).values_list("nome", flat=True).first() if municipio_ativo else None
    por_cod = {str(cod): {"c": m["c"], "v": m["v"]} for cod, m in municipios.items()}
    for cod, n in _tambem(qs).items():
        por_cod.setdefault(str(cod), {"c": {}, "v": {}})["t"] = n
    dados = {
        "pontos": _pontos(qs),
        "municipios": por_cod,
        "legenda": [{"c": c, "rotulo": rotulos[c], "n": por_categoria[c]} for c in ORDEM if por_categoria.get(c)],
        "url_resumo": reverse("obras:resumo", args=["__ID__"]),
        "municipio_ativo": nome_ativo,
        "municipio_ativo_cod": municipio_ativo if nome_ativo else None,
    }
    return dados, _ranking(municipios, url_com, rotulos)


def resumo(dados):
    """Resumo do painel padrão: obras no mapa, municípios com obra e a barra por situação."""
    total = sum(i["n"] for i in dados["legenda"])
    no_mapa = len(dados["pontos"])
    return {
        "obras": no_mapa,
        "municipios": sum(1 for m in dados["municipios"].values() if m["c"]),
        "partes": [{"c": i["c"], "pct": round(100 * i["n"] / total, 2)} for i in dados["legenda"]] if total else [],
    }
