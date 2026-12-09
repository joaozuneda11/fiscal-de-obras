from django.contrib.humanize.templatetags.humanize import intcomma
from django.core.paginator import Paginator
from django.db.models import F
from django.shortcuts import get_object_or_404, render
from django.urls import reverse

from obras.faixas import faixas
from obras.models import Municipio

from . import consultas
from .forms import BuscaMunicipio

POR_PAGINA = 50
# Círculos do mapa: 5 faixas fixas de nº de apontamentos (D7; contagens reais em docs/ui/04-cartografia.md §10.2).
FAIXAS = faixas((1, 2, 5, 10, 50), ("1", "2–4", "5–9", "10–49", "50+"))
RANKING = 10


def _contexto(request):
    f = consultas.filtros(request.GET)
    qs = consultas.recorte(f)
    municipio = Municipio.objects.filter(pk=f["municipio"]).first() if "municipio" in f else None
    return f, qs, {
        "f": f,
        "municipio": municipio,
        "totais": consultas.totais(qs),
        "coletas": consultas.ultimas_coletas(),
    }


def _plural(n, singular, plural):
    return singular if n == 1 else plural


def anuncio_municipio(municipio, n):
    """Frase curta de #mapa-anuncio quando um município está aberto no painel."""
    if not n:
        return f"Nenhum apontamento em {municipio.nome} com estes filtros."
    return f"{municipio.nome}: {intcomma(n)} {_plural(n, 'apontamento', 'apontamentos')}."


def mapa(request):
    f, qs, ctx = _contexto(request)
    # O mapa mostra todos os municípios do recorte; o filtro de município só abre o painel dele.
    qs_mapa = consultas.recorte({k: v for k, v in f.items() if k != "municipio"})
    totais = ctx["totais"] = consultas.totais(qs_mapa)
    municipios = consultas.por_municipio(qs_mapa)
    aberto = ctx["municipio"]
    ctx["dados"] = {
        "municipios": municipios,
        "faixas": FAIXAS,
        "url_painel": reverse("apontamentos:municipio", args=[0]).replace("/0/", "/__COD__/"),
        "filtros": {k: (str(v).lower() if isinstance(v, bool) else str(v)) for k, v in f.items() if k != "municipio"},
        "aberto": str(aberto.pk) if aberto else None,
        "url_lista": reverse("apontamentos:lista"),
    }
    ctx["faixas"] = FAIXAS
    ctx["ranking"] = sorted(
        ({"cod": cod, "nome": m["nome"], "n": m["tcepr"] + m["tcu"], "tcepr": m["tcepr"], "tcu": m["tcu"]} for cod, m in municipios.items()),
        key=lambda m: (-m["n"], m["nome"]),
    )[:RANKING]
    ctx["busca"] = BuscaMunicipio(initial={"municipio": aberto.pk if aberto else None})
    ctx["codigo_inexistente"] = f["municipio"] if "municipio" in f and not aberto else None
    ctx["vazio"] = not totais["total"]
    # #mapa-anuncio: o recorte; com município aberto, o município. O JS volta à frase do recorte ao limpar.
    if ctx["vazio"]:
        geral = "Nenhum apontamento com estes filtros."
    else:
        n, m = totais["total"], totais["municipios"]
        geral = f"Mostrando {intcomma(n)} {_plural(n, 'apontamento', 'apontamentos')} em {intcomma(m)} {_plural(m, 'município', 'municípios')}."
    ctx["dados"]["anuncio"] = ctx["anuncio"] = geral
    if aberto:
        ctx["itens"] = consultas.recorte(f).order_by("fonte", "-data_referencia", "pk")
        ctx["anuncio"] = anuncio_municipio(aberto, len(ctx["itens"]))
    return render(request, "apontamentos/mapa.html", ctx)


def lista(request):
    _, qs, ctx = _contexto(request)
    # Agrupa pelo município reconhecido (nome do IBGE), não pela grafia de cada fonte; os sem município vão ao fim.
    ordem = (F("municipio__nome").asc(nulls_last=True), "municipio_id", "fonte", "-data_referencia", "pk")
    pagina = Paginator(qs.order_by(*ordem), POR_PAGINA).get_page(request.GET.get("page"))
    ctx["page_obj"] = pagina
    return render(request, "apontamentos/lista.html", ctx)


def municipio(request, cod_ibge):
    """Painel do município no mapa (HTML parcial). Respeita os filtros de fonte e Itaipu."""
    m = get_object_or_404(Municipio, pk=cod_ibge)
    f = {**consultas.filtros(request.GET), "municipio": m.pk}
    itens = consultas.recorte(f).order_by("fonte", "-data_referencia", "pk")
    return render(request, "apontamentos/_municipio.html", {"municipio": m, "itens": itens, "f": f})
