from django.contrib.humanize.templatetags.humanize import intcomma
from django.core.paginator import Paginator
from django.db.models import F, Q
from django.http import Http404
from django.shortcuts import get_object_or_404, render
from django.urls import reverse

from apontamentos.forms import BuscaMunicipio
from apontamentos.models import Apontamento
from obras.faixas import faixas
from obras.models import Municipio
from obras.templatetags.obras_formato import reais_curto

from . import consultas
from .models import Conjunto, Destino, Instrumento, Publicacao

POR_PAGINA = 50
RANKING = 10
# Círculos do mapa: 5 faixas fixas do valor dos convênios (D7; contagens reais em docs/ui/04-cartografia.md §10.2).
_R = "R$\u00a0"
FAIXAS = faixas(
    (1, 5_000_000, 20_000_000, 100_000_000, 1_000_000_000),
    (f"até {_R}5\u00a0mi", f"{_R}5–20\u00a0mi", f"{_R}20–100\u00a0mi", f"{_R}100\u00a0mi–1\u00a0bi", f"acima de {_R}1\u00a0bi"),
)

def _contexto(request):
    f = consultas.filtros(request.GET)
    qs = consultas.recorte(f)
    return f, qs, {
        "f": f,
        "municipio": Municipio.objects.filter(pk=f["municipio"]).first() if "municipio" in f else None,
        "totais": consultas.totais(qs),
        "anos": consultas.anos_disponiveis(),
        "destinos": Destino.choices,
        "coleta": consultas.ultima_coleta(),
    }

def painel(request):
    f, qs, ctx = _contexto(request)
    ctx.update({
        "por_destino": consultas.por_destino(qs),
        "por_ano": consultas.por_ano(consultas.recorte({k: v for k, v in f.items() if k != "ano"})),
        "maiores": consultas.maiores(qs),
        "beneficiarios": consultas.maiores_beneficiarios(qs),
        "maiores_patrocinios": consultas.maiores(qs, Conjunto.PATROCINIO, 5),
    })
    return render(request, "itaipu/painel.html", ctx)

def _plural(n, singular, plural):
    return f"{intcomma(n)} {singular if n == 1 else plural}"


def anuncio_municipio(municipio, totais):
    """Frase curta de #mapa-anuncio com um município aberto no painel."""
    partes = []
    if totais["n_convenios"]:
        partes.append(f"{reais_curto(totais['convenios'])} em {_plural(totais['n_convenios'], 'convênio', 'convênios')}")
    if totais["n_patrocinios"]:
        partes.append(_plural(totais["n_patrocinios"], "patrocínio", "patrocínios"))
    if not partes:
        return f"Nenhum convênio ou patrocínio em {municipio.nome} com estes filtros."
    return f"{municipio.nome}: {' e '.join(partes)}."


def _painel_municipio(m, params):
    """Contexto do painel de um município (itaipu/_municipio.html): itens com os filtros, totais e
    obras paralisadas do TCE-PR no município que citam a Itaipu."""
    f = {**consultas.filtros(params), "municipio": m.pk}
    itens = consultas.recorte(f).order_by("conjunto", "-soma", F("valor_total").desc(nulls_last=True), "numero")
    obras = Apontamento.objects.filter(ativo=True, itaipu=True, municipio=m).order_by("-data_referencia", "pk")
    return {"municipio": m, "itens": itens, "f": f, "totais": consultas.totais(itens), "obras_itaipu": obras}


def mapa(request):
    f, _, ctx = _contexto(request)
    # O mapa mostra todos os municípios do recorte; o filtro de município só abre o painel dele.
    qs_mapa = consultas.recorte({k: v for k, v in f.items() if k != "municipio"})
    ctx["totais"] = consultas.totais(qs_mapa)
    ctx["por_destino"] = consultas.por_destino(qs_mapa)
    municipios = consultas.por_municipio(qs_mapa)
    aberto = ctx["municipio"]
    ctx["dados"] = {
        "municipios": municipios,
        "faixas": FAIXAS,
        "url_painel": reverse("itaipu:municipio", args=[0]).replace("/0/", "/__COD__/"),
        "url_lista": reverse("itaipu:lista"),
        "filtros": {k: str(v) for k, v in f.items() if k != "municipio"},
        "aberto": str(aberto.pk) if aberto else None,
    }
    com_convenio = sum(1 for m in municipios.values() if m["valor"] > 0)
    ctx["mapa_totais"] = {"municipios": com_convenio, "so_patrocinio": len(municipios) - com_convenio}
    ctx["ranking"] = sorted(
        ({"cod": cod, "nome": m["nome"], "valor": m["valor"], "n": m["n"]} for cod, m in municipios.items() if m["valor"] > 0),
        key=lambda m: (-m["valor"], m["nome"]),
    )[:RANKING]
    ctx["faixas"] = FAIXAS
    ctx["busca"] = BuscaMunicipio(initial={"municipio": aberto.pk if aberto else None})
    ctx["codigo_inexistente"] = f["municipio"] if "municipio" in f and not aberto else None
    # Recorte sem município no mapa: aviso no mapa, no painel e no anúncio (DESIGN §6). Se há itens
    # fora do mapa (Estado, fora do PR, sem local), o aviso diz que falta só o município do PR.
    ctx["vazio"] = not municipios
    if not ctx["coleta"]:
        ctx["texto_vazio"] = "Ainda não há dados da Itaipu."
    elif ctx["totais"]["n_convenios"] or ctx["totais"]["n_patrocinios"]:
        ctx["texto_vazio"] = "Nenhum convênio ou patrocínio com município do PR com estes filtros."
    else:
        ctx["texto_vazio"] = "Nenhum convênio ou patrocínio com estes filtros."
    # #mapa-anuncio: o recorte; com município aberto, o município. O JS volta à frase do recorte ao limpar.
    n = len(municipios)
    geral = ctx["texto_vazio"] if ctx["vazio"] else f"Mostrando {_plural(n, 'município', 'municípios')} com convênios ou patrocínios da Itaipu."
    ctx["dados"]["anuncio"] = ctx["anuncio"] = geral
    if aberto:
        ctx["painel"] = _painel_municipio(aberto, request.GET)
        ctx["anuncio"] = anuncio_municipio(aberto, ctx["painel"]["totais"])
    return render(request, "itaipu/mapa.html", ctx)


def lista(request):
    _, qs, ctx = _contexto(request)
    ordem = request.GET.get("ordem")
    qs = qs.order_by(F("valor_total").desc(nulls_last=True), "numero") if ordem == "valor" else qs.order_by("-ano", "-mes", "numero")
    ctx["page_obj"] = Paginator(qs, POR_PAGINA).get_page(request.GET.get("page"))
    ctx["ordem"] = ordem
    return render(request, "itaipu/lista.html", ctx)

def detalhe(request, conjunto, numero):
    if conjunto not in Conjunto.values:
        raise Http404
    i = get_object_or_404(Instrumento.objects.select_related("municipio"), conjunto=conjunto, numero=numero)

    # As ativas são as do instrumento; as versões anteriores do PDF entram pelo número, salvo
    # quando o PDF repete o número para beneficiários diferentes (não dá para saber de qual eram).
    filtro = Q(pk__in=i.publicacoes) if i.publicacoes else Q(arquivo__conjunto=conjunto, numero=i.numero, ativa=True)
    numero_fonte = i.numero_fonte or i.numero
    if i.numero == numero_fonte and not Instrumento.objects.filter(conjunto=conjunto, numero_fonte=numero_fonte).exclude(pk=i.pk).exists():
        filtro |= Q(arquivo__conjunto=conjunto, numero=numero_fonte, ativa=False)
    publicacoes = Publicacao.objects.filter(filtro).select_related("arquivo").order_by("arquivo__ano", "arquivo__mes", "arquivo_id", "linha")
    return render(request, "itaipu/detalhe.html", {"i": i, "publicacoes": publicacoes, "coleta": consultas.ultima_coleta()})

def municipio(request, cod_ibge):
    """Painel do município no mapa (HTML parcial): convênios, patrocínios e obras paralisadas do
    TCE-PR no município que citam a Itaipu."""
    m = get_object_or_404(Municipio, pk=cod_ibge)
    return render(request, "itaipu/_municipio.html", _painel_municipio(m, request.GET))
