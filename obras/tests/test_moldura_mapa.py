"""Moldura comum dos mapas (<c-mapa.moldura>, docs/ui/DESIGN.md §1, §4, §6 e §7)."""

import re

from django.template import engines
from django.test import SimpleTestCase, TestCase
from django.urls import reverse
from django_cotton.compiler_regex import CottonCompiler


def renderizar(fonte, **contexto):
    return engines["django"].from_string(CottonCompiler().process(fonte)).render(contexto)


MOLDURA = """
<c-mapa.moldura id="mapa-teste" rotulo="Mapa de teste. A mesma informação está na lista." malha="/malha.geojson"
                url_lista="/lista/?fonte=tcu" anuncio="Mostrando 3 itens." texto_vazio="Nenhum item com estes filtros."
                url_limpar="?" :vazio="vazio" :selecionado="selecionado">
  <c-slot name="legenda"><p>Legenda de teste</p></c-slot>
  <c-slot name="painel_padrao"><p>Ranking de teste</p></c-slot>
  <c-slot name="painel_selecionado">{% if selecionado %}<h2>Curitiba</h2>{% endif %}</c-slot>
  <c-slot name="rodape"><p>Rodapé de teste</p></c-slot>
</c-mapa.moldura>
"""


class MolduraTest(SimpleTestCase):
    def html(self, vazio=False, selecionado=False):
        return renderizar(MOLDURA, vazio=vazio, selecionado=selecionado)

    def test_grade_com_mapa_painel_e_rodape(self):
        h = self.html()
        self.assertIn("data-mapa-moldura", h)
        self.assertIn("xl:grid-cols-[minmax(0,1fr)_var(--largura-painel)]", h)
        self.assertRegex(h, r'<div id="mapa-teste" data-mapa class="fiscal-mapa" data-malha="/malha.geojson" role="region" aria-label="Mapa de teste\.')
        for parte in ("Legenda de teste", "Ranking de teste", "Rodapé de teste"):
            self.assertIn(parte, h)
        self.assertIn("data-mapa-previa", h)
        self.assertIn("data-mapa-legenda", h)

    def test_painel_rola_por_dentro_com_bloco_de_contencao_e_sem_aria_live(self):
        h = self.html()
        painel = re.search(r"<aside[^>]*data-mapa-painel[^>]*>", h).group(0)
        self.assertNotIn("aria-live", painel)
        self.assertRegex(h, r'data-mapa-rolagem class="relative [^"]*overflow-y-auto')
        self.assertNotIn("aria-live", re.search(r'<section id="painel-municipio"[^>]*>', h).group(0))

    def test_anuncio_unico_e_curto(self):
        h = self.html()
        self.assertEqual(h.count('id="mapa-anuncio"'), 1)
        self.assertRegex(h, r'<p id="mapa-anuncio" class="sr-only" aria-live="polite">Mostrando 3 itens\.</p>')

    def test_veus_de_carregando_e_de_erro_com_link_para_a_lista(self):
        h = self.html()
        self.assertIn("Carregando o mapa…", h)
        self.assertIn("Não foi possível carregar o mapa.", h)
        self.assertRegex(h, r'<a href="/lista/\?fonte=tcu" data-mapa-recorte[^>]*>Ver os mesmos dados na lista</a>')

    def test_vazio_mostra_aviso_no_mapa(self):
        self.assertNotIn("data-vazio", self.html())
        h = self.html(vazio=True)
        self.assertIn("data-vazio", h)
        self.assertIn("Nenhum item com estes filtros.", h)
        self.assertRegex(h, r'<a href="\?"[^>]*>Limpar filtros</a>')

    def test_estado_selecionado_esconde_o_padrao(self):
        h = self.html()
        self.assertRegex(h, r'<section id="painel-municipio"[^>]*hidden')
        h = self.html(selecionado=True)
        self.assertIn("data-selecionado", h)
        self.assertRegex(h, r'<section data-mapa-padrao[^>]*hidden')
        self.assertIn("<h2>Curitiba</h2>", h)

    def test_folha_do_celular_tem_alca_e_fechar(self):
        h = self.html(selecionado=True)
        self.assertRegex(h, r'<button type="button" data-mapa-alca aria-expanded="true"')
        self.assertRegex(h, r'<button type="button" data-mapa-limpar[^>]*aria-label="Fechar o painel"')


class BotaoApresentacaoTest(SimpleTestCase):
    def test_botao_comeca_escondido_ate_o_js(self):
        h = renderizar("<c-mapa.apresentacao />")
        self.assertRegex(h, r'<button type="button" data-fiscal-apresentacao aria-pressed="false" hidden')
        self.assertIn("Modo apresentação", h)


class MapasNaMolduraTest(TestCase):
    """Os três mapas usam a mesma moldura: painel padrão, anúncio único e legenda dentro do mapa."""

    @classmethod
    def setUpTestData(cls):
        from datetime import date

        from obras.models import Municipio
        from obras.sync.servico import sincronizar

        from .fixtures import ClienteFalso, geometria, projeto

        Municipio.objects.create(cod_ibge=4128104, nome="Umuarama", nome_normalizado="umuarama", lat=-23.76, lon=-53.32)
        sincronizar(cliente=ClienteFalso([projeto("A", situacao="Paralisada")], geometrias=[geometria("A")]), hoje=date(2026, 11, 28))

    def test_tres_mapas_com_moldura_painel_padrao_e_um_anuncio(self):
        for nome in ("obras:mapa", "apontamentos:mapa", "itaipu:mapa"):
            html = self.client.get(reverse(nome)).content.decode()
            with self.subTest(mapa=nome):
                self.assertEqual(html.count("data-mapa-moldura"), 1)
                self.assertIn("<section data-mapa-padrao", html)
                self.assertIn("data-mapa-legenda", html)
                self.assertEqual(html.count('id="mapa-anuncio"'), 1)
                self.assertEqual(html.count("data-fiscal-apresentacao "), 1)

    def test_painel_padrao_do_mapa_de_obras_tem_o_ranking(self):
        html = self.client.get(reverse("obras:mapa")).content.decode()
        padrao = html[html.index("<section data-mapa-padrao"):html.index('id="painel-municipio"')]
        self.assertIn("Municípios com mais obras mostradas", padrao)
        self.assertIn('<li data-mapa-item="4128104">', padrao)
