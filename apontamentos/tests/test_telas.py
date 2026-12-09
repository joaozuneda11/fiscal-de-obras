import re
from datetime import date

from django.test import TestCase
from django.urls import reverse

from apontamentos.models import Apontamento, Coleta, Fonte, Tipo
from obras.models import Municipio


def criar(coleta, chave, fonte, tipo, municipio=None, **campos):
    return Apontamento.objects.create(
        coleta=coleta, chave=chave, fonte=fonte, tipo=tipo, municipio=municipio,
        municipio_nome=municipio.nome if municipio else "Atlântida", titulo=f"Apontamento {chave}",
        cnpj="03585905000169", url_fonte=f"https://exemplo.gov.br/{chave}", **campos,
    )


class TelasVaziasTest(TestCase):
    def test_abrem_sem_coleta(self):
        r = self.client.get(reverse("apontamentos:mapa"))
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.context["dados"]["municipios"], {})
        r = self.client.get(reverse("apontamentos:lista"))
        self.assertContains(r, "Ainda não há apontamentos coletados")

    def test_menu_tem_os_apontamentos(self):
        self.assertContains(self.client.get(reverse("obras:mapa")), reverse("apontamentos:mapa"))


class ComApontamentos(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.cant = Municipio.objects.create(cod_ibge=4104055, nome="Cantagalo", nome_normalizado="cantagalo", lat=-25.37, lon=-52.12)
        cls.pin = Municipio.objects.create(cod_ibge=4119152, nome="Pinhais", nome_normalizado="pinhais", lat=-25.44, lon=-49.19)
        cls.aba = Municipio.objects.create(cod_ibge=4100103, nome="Abatiá", nome_normalizado="abatia", lat=-23.30, lon=-50.31)
        t = Coleta.objects.create(fonte=Fonte.TCEPR, status=Coleta.Status.OK)
        u = Coleta.objects.create(fonte=Fonte.TCU, status=Coleta.Status.OK)
        criar(t, "1", Fonte.TCEPR, Tipo.PARALISADA, cls.cant, itaipu=True, numero="958150/2024", data_referencia=date(2026, 7, 3),
              dados_fonte={"convenios": [{"N° Convênio": "958150/2024", "Objeto": "Programa Mais que Energia Itaipu Binacional"}]})
        criar(t, "2", Fonte.TCEPR, Tipo.PARALISADA, cls.pin)
        criar(t, "3", Fonte.TCEPR, Tipo.PARALISADA, cls.pin, ativo=False)
        criar(u, "4", Fonte.TCU, Tipo.CONTAS_IRREGULARES, cls.pin, processo="033.645/2015-9", url_extra="https://exemplo.gov.br/acordao")
        criar(u, "5", Fonte.TCU, Tipo.INIDONEA, None)


class TelasTest(ComApontamentos):
    def dados(self, **params):
        r = self.client.get(reverse("apontamentos:mapa"), params)
        self.assertEqual(r.status_code, 200)
        return r.context["dados"], r.context["totais"]

    def test_mapa_conta_por_municipio_e_ignora_inativos(self):
        dados, totais = self.dados()
        self.assertEqual(dados["municipios"]["4119152"], {"nome": "Pinhais", "lat": -25.44, "lon": -49.19, "tcepr": 1, "tcu": 1})
        self.assertEqual(dados["municipios"]["4104055"]["tcepr"], 1)
        self.assertEqual(totais["total"], 4)
        self.assertEqual(totais["sem_municipio"], 1)
        self.assertEqual(totais["municipios"], 2)

    def test_filtros(self):
        dados, totais = self.dados(fonte="tcu")
        self.assertEqual(totais["total"], 2)
        self.assertEqual(list(dados["municipios"]), ["4119152"])
        self.assertEqual(dados["filtros"], {"fonte": "tcu"})
        _, totais = self.dados(itaipu="1")
        self.assertEqual(totais["total"], 1)
        _, totais = self.dados(fonte="invalida")
        self.assertEqual(totais["total"], 4)
        dados, _ = self.dados(municipio="²")
        self.assertIsNone(dados["aberto"])
        self.assertEqual(self.client.get(reverse("apontamentos:lista"), {"municipio": "²"}).status_code, 200)

    def test_municipio_aberto_nao_esconde_os_outros_do_mapa(self):
        dados, totais = self.dados(municipio="4119152")
        self.assertEqual(len(dados["municipios"]), 2)
        self.assertEqual(dados["aberto"], "4119152")
        self.assertEqual(totais["total"], 4)  # o resumo acima do mapa vale para o mapa inteiro

    def test_painel_do_municipio_tem_link_da_fonte(self):
        r = self.client.get(reverse("apontamentos:municipio", args=[4119152]))
        self.assertContains(r, "https://exemplo.gov.br/2")
        self.assertContains(r, "https://exemplo.gov.br/4")
        self.assertContains(r, "https://exemplo.gov.br/acordao")
        self.assertNotContains(r, "https://exemplo.gov.br/3")  # inativo
        self.assertContains(r, "03.585.905/0001-69")
        r = self.client.get(reverse("apontamentos:municipio", args=[4119152]), {"fonte": "tcepr"})
        self.assertNotContains(r, "https://exemplo.gov.br/4")
        self.assertEqual(self.client.get(reverse("apontamentos:municipio", args=[1])).status_code, 404)

    def test_ver_em_lista_do_painel_leva_o_codigo_sem_separador(self):
        # Com USE_THOUSAND_SEPARATOR, {{ municipio.pk }} saía 4.119.152 e a lista ignorava o filtro.
        r = self.client.get(reverse("apontamentos:municipio", args=[4119152]), {"fonte": "tcepr"})
        self.assertRegex(r.content.decode(), r'href="/apontamentos/lista/\?municipio=4119152&(amp;)?fonte=tcepr"')

    def test_painel_com_rolagem_e_bloco_de_contencao(self):
        # Sem position, os .sr-only (absolutos) do painel escapam da rolagem e esticam a página.
        r = self.client.get(reverse("apontamentos:mapa"))
        self.assertRegex(r.content.decode(), r'data-mapa-rolagem class="relative [^"]*overflow-y-auto')

    def test_legenda_rotulada_tem_papel(self):
        # aria-label num div sem papel é ignorado (aria-prohibited-attr): a legenda é um <details> com resumo.
        h = self.client.get(reverse("apontamentos:mapa")).content.decode()
        self.assertNotIn('aria-label="Legenda"', h)
        self.assertRegex(h, r'data-mapa-legenda[^>]*>\s*<details open>\s*<summary>Legenda')

    def test_lista_agrupa_por_municipio_e_mostra_sem_municipio(self):
        r = self.client.get(reverse("apontamentos:lista"))
        self.assertContains(r, "Cita a Itaipu")
        self.assertContains(r, "Aba Convênio, Objeto (convênio 958150/2024):")
        self.assertContains(r, "<mark")
        self.assertContains(r, "Município não reconhecido")
        self.assertContains(r, "Convênio federal")
        self.assertContains(r, "Município na fonte")
        # Grafias diferentes do mesmo município ficam no mesmo grupo, com o nome do IBGE.
        Apontamento.objects.filter(chave="2").update(municipio_nome="PINHAIS ")
        r = self.client.get(reverse("apontamentos:lista"))
        self.assertEqual(r.content.decode().count(">Pinhais</a></h2>"), 1)
        r = self.client.get(reverse("apontamentos:lista"), {"municipio": "4104055"})
        self.assertContains(r, "Apontamentos em Cantagalo")
        self.assertNotContains(r, "https://exemplo.gov.br/2")


class TokensDoMapaTest(TestCase):
    """Tokens da padronização dos mapas (docs/ui/DESIGN.md §10), lidos do CSS compilado que vai ao site."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        from django.conf import settings
        cls.css = (settings.BASE_DIR / "obras/static/obras/css/app.css").read_text()

    def test_tce_pr_em_teal_fora_da_paleta_de_situacao(self):
        # D8: o laranja do TCE-PR se confundia com "atrasada"; o TCU continua índigo e "os dois", fúcsia.
        self.assertIn("--color-fonte-tcepr:var(--color-teal-700)", self.css)
        self.assertIn("--color-fonte-tcu:var(--color-indigo-600)", self.css)
        self.assertIn("--color-fonte-ambos:var(--color-fuchsia-700)", self.css)

    def test_tokens_de_layout_e_de_cor_dos_mapas(self):
        for token in ("--largura-painel:24rem", "--altura-topo:", "--altura-painel:", "--shadow-overlay:",
                      "--color-mapa-selecao:", "--color-mapa-foco:", "--color-mapa-limite-municipio:",
                      "--color-mapa-separador:", "--color-mapa-magnitude:"):
            self.assertIn(token, self.css)
        self.assertNotIn("--fiscal-calor", self.css)  # sem leitor (04 #11)


class MapaComMolduraTest(ComApontamentos):
    """O mapa de apontamentos na moldura comum (docs/ui/DESIGN.md, seção Mapas)."""

    def pagina(self, **params):
        r = self.client.get(reverse("apontamentos:mapa"), params)
        self.assertEqual(r.status_code, 200)
        return r.content.decode()

    def secao(self, html, inicio):
        """O trecho de html que começa no marcador dado e termina no fechamento da <section>."""
        i = html.index(inicio)
        return html[i:html.index("</section>", i)]

    def test_moldura_com_painel_padrao_e_ranking(self):
        h = self.pagina()
        self.assertIn("data-mapa-moldura", h)
        self.assertIn('id="mapa-apontamentos" data-mapa class="fiscal-mapa"', h)
        padrao = self.secao(h, "<section data-mapa-padrao")
        self.assertIn("Municípios com mais apontamentos", padrao)
        # Ordem do ranking: mais apontamentos primeiro; o link funciona sem JS e o JS seleciona.
        self.assertLess(padrao.index(">Pinhais<"), padrao.index(">Cantagalo<"))
        self.assertRegex(padrao, r'<li data-mapa-item="4119152">\s*<a href="\?municipio=4119152"')
        self.assertNotIn("Clique num círculo", h)
        # Busca de município no padrão: caminho por nome e por teclado (D5a).
        self.assertRegex(padrao, r'<select[^>]*name="municipio"[^>]*id="busca-municipio-municipio"')
        self.assertIn('<option value="4100103">Abatiá</option>', padrao)

    def test_ranking_corta_nos_dez_primeiros(self):
        coleta = Coleta.objects.first()
        for i in range(12):
            m = Municipio.objects.create(cod_ibge=4120000 + i, nome=f"Município {i:02d}", nome_normalizado=f"m{i}", lat=-24, lon=-51)
            criar(coleta, f"r{i}", Fonte.TCEPR, Tipo.PARALISADA, m)
        padrao = self.secao(self.pagina(), "<section data-mapa-padrao")
        self.assertEqual(padrao.count("<li data-mapa-item="), 10)

    def test_legenda_com_as_cinco_faixas(self):
        h = self.pagina()
        legenda = h[h.index("data-mapa-legenda"):h.index("</details>", h.index("data-mapa-legenda"))]
        self.assertIn("Apontamentos por município (nº)", legenda)
        for t in ("Só TCE-PR", "Só TCU", "Os dois tribunais", "Município aberto no painel", "círculo na sede do município"):
            self.assertIn(t, legenda)
        rotulos = re.findall(r'<span class="fiscal-faixas__circulo" style="--raio: (\d+)px"></span>([^<]+)</span>', legenda)
        self.assertEqual(rotulos, [("4", "1"), ("6", "2–4"), ("9", "5–9"), ("13", "10–49"), ("19", "50+")])
        self.assertIn("o tamanho indica a faixa", legenda)
        self.assertNotIn("cresce com o número", h)
        # As mesmas faixas vão para o JS desenhar os círculos.
        self.assertEqual([(f["de"], f["raio"]) for f in self.client.get(reverse("apontamentos:mapa")).context["dados"]["faixas"]],
                         [(1, 4), (2, 6), (5, 9), (10, 13), (50, 19)])

    def test_municipio_na_url_abre_o_painel_ja_pronto(self):
        h = self.pagina(municipio="4119152", fonte="tcu")
        self.assertIn("data-selecionado", h)
        sel = self.secao(h, '<section id="painel-municipio"')
        self.assertIn('<h2 class="', sel)
        self.assertIn(">Pinhais</h2>", sel)
        self.assertRegex(sel, r'href="/apontamentos/lista/\?municipio=4119152&(amp;)?fonte=tcu"')
        self.assertIn("https://exemplo.gov.br/4", sel)
        self.assertRegex(self.secao(h, "<section data-mapa-padrao"), r"^<section data-mapa-padrao[^>]*hidden")

    def test_links_do_painel_sem_separador_de_milhar_e_com_os_filtros(self):
        r = self.client.get(reverse("apontamentos:municipio", args=[4119152]), {"fonte": "tcepr", "itaipu": "1"})
        h = r.content.decode()
        self.assertRegex(h, r'href="/apontamentos/lista/\?municipio=4119152&(amp;)?fonte=tcepr&(amp;)?itaipu=1"')
        self.assertNotIn("4.119.152", h)

    def test_ver_o_municipio_nos_outros_mapas(self):
        h = self.client.get(reverse("apontamentos:municipio", args=[4119152])).content.decode()
        self.assertIn("Ver Pinhais em:", h)
        self.assertRegex(h, r'<a href="/\?municipio=4119152"[^>]*>Obras federais</a>')
        self.assertRegex(h, r'<a href="/itaipu/mapa/\?municipio=4119152"[^>]*>Itaipu</a>')

    def test_limpar_equivale_a_esc(self):
        h = self.pagina(municipio="4119152", fonte="tcu")
        self.assertRegex(self.secao(h, '<section id="painel-municipio"'),
                         r'<a href="\?fonte=tcu" data-mapa-limpar data-mapa-limpar-painel[^>]*>[\s\S]*?Limpar</a>')

    def test_municipio_sem_itens(self):
        h = self.client.get(reverse("apontamentos:municipio", args=[4100103])).content.decode()
        self.assertIn("Nenhum apontamento em Abatiá com estes filtros.", h)
        self.assertIn("Ver todos os municípios", h)
        h = self.pagina(municipio="4100103")
        self.assertIn("Nenhum apontamento em Abatiá com estes filtros.", self.secao(h, '<section id="painel-municipio"'))
        self.assertEqual(self.client.get(reverse("apontamentos:mapa"), {"municipio": "4100103"}).context["dados"]["aberto"], "4100103")

    def test_codigo_inexistente_da_aviso_neutro(self):
        r = self.client.get(reverse("apontamentos:mapa"), {"municipio": "9999999"})
        h = r.content.decode()
        self.assertIsNone(r.context["dados"]["aberto"])
        self.assertNotIn("data-selecionado", h)
        self.assertIn("Não há município do Paraná com o código 9999999.", self.secao(h, "<section data-mapa-padrao"))

    def test_filtro_sem_resultado_avisa_no_mapa_e_no_painel(self):
        h = self.pagina(fonte="tcu", itaipu="1")
        self.assertIn("data-vazio", h)
        self.assertIn("Nenhum apontamento com estes filtros.", self.secao(h, "<section data-mapa-padrao"))
        self.assertRegex(h, r'<a href="\?"[^>]*>Limpar filtros</a>')
        self.assertNotIn("Municípios com mais apontamentos", h)
        self.assertNotIn("Clique", h)
        self.assertIn(">Nenhum apontamento com estes filtros.</p>", h[h.index('id="mapa-anuncio"'):])

    def test_anuncio_curto_e_painel_sem_aria_live(self):
        h = self.pagina()
        self.assertRegex(h, r'<p id="mapa-anuncio" class="sr-only" aria-live="polite">Mostrando 4 apontamentos em 2 municípios\.</p>')
        self.assertEqual(h.count("aria-live"), 1)
        h = self.pagina(municipio="4119152")
        self.assertRegex(h, r'aria-live="polite">Pinhais: 2 apontamentos\.</p>')

    def test_links_de_filtro_e_ver_em_lista_acompanham_a_selecao(self):
        h = self.pagina(fonte="tcu")
        # O JS troca o município nesses links (data-mapa-recorte); os filtros já vêm no href.
        self.assertRegex(h, r'<a\s[^>]*data-mapa-recorte[^>]*href="/apontamentos/lista/\?fonte=tcu"[^>]*>|<a\s[^>]*href="/apontamentos/lista/\?fonte=tcu"[^>]*data-mapa-recorte')
        filtros = h[h.index('aria-label="Filtrar apontamentos"'):h.index("</nav>", h.index('aria-label="Filtrar apontamentos"'))]
        self.assertEqual(filtros.count("data-mapa-recorte"), filtros.count("<a "))

    def test_botao_de_modo_apresentacao_no_cabecalho(self):
        self.assertIn("data-fiscal-apresentacao", self.pagina())
