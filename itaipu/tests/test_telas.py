import re
from decimal import Decimal as D

from django.test import TestCase
from django.urls import reverse

from apontamentos.models import Apontamento, Coleta as ColetaApontamentos, Fonte, Tipo
from itaipu import consultas
from itaipu.models import Arquivo, Coleta, Instrumento, Publicacao
from obras.models import Municipio


class TelasVaziasTest(TestCase):
    def test_abrem_sem_coleta(self):
        for nome in ("itaipu:painel", "itaipu:lista", "itaipu:mapa"):
            with self.subTest(nome=nome):
                self.assertContains(self.client.get(reverse(nome)), "python manage.py sync_itaipu")
        r = self.client.get(reverse("itaipu:mapa"))
        self.assertEqual(r.context["dados"]["municipios"], {})
        self.assertIn("data-vazio", r.content.decode())

    def test_menu_tem_a_itaipu(self):
        self.assertContains(self.client.get(reverse("obras:mapa")), reverse("itaipu:painel"))


class TelasTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.foz = Municipio.objects.create(cod_ibge=4108304, nome="Foz do Iguaçu", nome_normalizado="foz do iguacu", lat=-25.5, lon=-54.6)
        coleta = Coleta.objects.create(status=Coleta.Status.OK)
        arq = Arquivo.objects.create(conjunto="convenio", url="https://www.itaipu.gov.br/c.pdf", ano=2024, mes=5, sha256="a" * 64, caminho="a.pdf", coleta=coleta)
        parq = Arquivo.objects.create(conjunto="patrocinio", url="https://www.itaipu.gov.br/p.pdf", ano=2024, mes=6, sha256="b" * 64, caminho="b.pdf", coleta=coleta)
        n = iter(range(1, 100))

        def inst(numero, conjunto="convenio", **campos):
            a = arq if conjunto == "convenio" else parq
            p = Publicacao.objects.create(arquivo=a, pagina=2, linha=next(n), tipo="Convênio", categoria="original", numero=numero,
                                          valores={"itaipu": {"status": "valor", "valor": "1", "de": None, "para": None, "bruto": "R$ 1,00"}})
            padrao = {"soma": True, "ano": 2024, "mes": 5, "base_valor": "itaipu", "beneficiario": f"Entidade {numero}",
                      "beneficiario_normalizado": f"entidade {numero}", "objeto": "Objeto"}
            campos.setdefault("valor_total", campos.get("valor_atual"))
            campos.setdefault("valor_total_original", campos.get("valor_original"))
            return Instrumento.objects.create(conjunto=conjunto, numero=numero, primeira_publicacao=p, **{**padrao, **campos})

        inst("1", valor_atual=D("1000000"), valor_original=D("900000"), destino="municipio_pr", municipio=cls.foz,
             evidencia={"onde": "conveniado", "trecho": "MUNICÍPIO DE FOZ DO IGUAÇU", "regra": "prefeitura"})
        inst("2", valor_atual=D("300000000"), destino="fora_pr", beneficiario="MUNICIPIO DE BELEM")
        inst("3", valor_atual=D("500"), soma=False, ano=None, destino="sem_local")  # aditamento sem original: não soma
        inst("4", conjunto="patrocinio", valor_atual=D("150000"), destino="municipio_pr", municipio=cls.foz, base_valor="valor")
        inst("5", valor_atual=None, valor_legivel=False, destino="sem_local")
        ca = ColetaApontamentos.objects.create(fonte=Fonte.TCEPR, status=ColetaApontamentos.Status.OK)
        Apontamento.objects.create(coleta=ca, chave="x", fonte=Fonte.TCEPR, tipo=Tipo.PARALISADA, municipio=cls.foz, municipio_nome="Foz do Iguaçu",
                                   titulo="Obra parada do Programa Mais que Energia", itaipu=True, url_fonte="https://exemplo.gov.br/x")

    def test_painel_soma_so_originais(self):
        r = self.client.get(reverse("itaipu:painel"))
        t = r.context["totais"]
        self.assertEqual((t["convenios"], t["n_convenios"], t["patrocinios"], t["sem_valor"]), (D("301000000"), 3, D("150000"), 1))
        fora = next(d for d in r.context["por_destino"] if d["destino"] == "fora_pr")
        self.assertEqual((fora["valor"], fora["n"]), (D("300000000"), 1))
        self.assertContains(r, "MUNICIPIO DE BELEM")

    def test_filtro_destino(self):
        r = self.client.get(reverse("itaipu:lista"), {"destino": "fora_pr"})
        self.assertEqual([i.numero for i in r.context["page_obj"]], ["2"])

    def test_mapa_por_municipio(self):
        r = self.client.get(reverse("itaipu:mapa"))
        self.assertEqual(r.context["dados"]["municipios"]["4108304"], {"nome": "Foz do Iguaçu", "lat": -25.5, "lon": -54.6, "valor": 1000000, "n": 1, "patrocinios": 1})

    def test_painel_do_municipio_liga_obras_do_tcepr(self):
        r = self.client.get(reverse("itaipu:municipio", args=[4108304]))
        self.assertContains(r, "Mais que Energia")
        self.assertContains(r, reverse("apontamentos:mapa") + "?municipio=4108304&amp;itaipu=1")
        self.assertContains(r, "prefeitura")  # evidência do local
        self.assertEqual(self.client.get(reverse("itaipu:municipio", args=[999])).status_code, 404)

    def test_detalhe_tem_link_do_pdf_com_pagina(self):
        r = self.client.get(reverse("itaipu:detalhe", args=["convenio", "1"]))
        self.assertContains(r, "https://www.itaipu.gov.br/c.pdf#page=2")
        self.assertContains(r, "R$\u00a0900.000,00")
        self.assertEqual(self.client.get(reverse("itaipu:detalhe", args=["outro", "1"])).status_code, 404)

    def test_detalhe_de_numero_repetido_mostra_so_a_sua_publicacao(self):
        from itaipu.sync.coleta import consolidar

        arq = Arquivo.objects.get(conjunto="convenio")
        for linha, nome in ((50, "MUNICÍPIO DE CORBÉLIA"), (51, "MUNICÍPIO DE IVATUBA")):
            Publicacao.objects.create(arquivo=arq, pagina=7, linha=linha, tipo="Convênio", categoria="original", numero="4800003975",
                                      beneficiario=nome, valores={"itaipu": {"status": "valor", "valor": "1", "bruto": "R$ 1,00"}})
        consolidar()
        r = self.client.get(reverse("itaipu:detalhe", args=["convenio", "4800003975-2"]))
        self.assertEqual([p.beneficiario for p in r.context["publicacoes"]], ["MUNICÍPIO DE IVATUBA"])
        r = self.client.get(reverse("itaipu:detalhe", args=["convenio", "4800003975"]))
        self.assertEqual([p.beneficiario for p in r.context["publicacoes"]], ["MUNICÍPIO DE CORBÉLIA"])

    def test_avisos_da_ultima_coleta_aparecem(self):
        Coleta.objects.update(avisos=["O link de 05/2023 aponta para o mesmo arquivo de 04/2023"])
        self.assertContains(self.client.get(reverse("itaipu:painel")), "O link de 05/2023 aponta")

    def test_links_mantem_os_filtros(self):
        r = self.client.get(reverse("itaipu:mapa"), {"ano": "2024"})
        self.assertContains(r, "ano=2024")
        r = self.client.get(reverse("itaipu:municipio", args=[4108304]), {"ano": "2024", "conjunto": "convenio"})
        self.assertContains(r, "ano=2024")
        self.assertContains(r, "conjunto=convenio")

    def test_lista_tem_h2_antes_dos_instrumentos(self):
        # Cada instrumento é um h3; sem um h2 antes, a página pula de h1 para h3 (heading-order).
        html = self.client.get(reverse("itaipu:lista")).content.decode()
        self.assertIn("<h3", html)
        self.assertLess(html.index("<h2"), html.index("<h3"))

    def test_valor_sem_original_nao_e_ilegivel(self):
        self.assertContains(self.client.get(reverse("itaipu:detalhe", args=["convenio", "3"])), "Ilegível", count=0)
        Instrumento.objects.filter(numero="3").update(valor_atual=None, valor_total=None, valor_legivel=True)
        r = self.client.get(reverse("itaipu:detalhe", args=["convenio", "3"]))
        self.assertNotContains(r, "Ilegível")
        self.assertContains(r, "Não informado")

    def test_filtros_invalidos_ignorados(self):
        r = self.client.get(reverse("itaipu:lista"), {"municipio": "²", "ano": "abc", "destino": "x"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.context["f"], {})


class ValorTotalTest(TestCase):
    """Somas, séries e rankings usam o valor total; a parte da Itaipu é série à parte, só do formato novo."""

    @classmethod
    def setUpTestData(cls):
        coleta = Coleta.objects.create(status=Coleta.Status.OK)
        n = iter(range(1, 100))

        def inst(numero, ano, mes, valor_total, valor_atual, base_valor, conjunto="convenio", **campos):
            a = Arquivo.objects.create(conjunto=conjunto, url=f"https://www.itaipu.gov.br/{numero}.pdf", ano=ano, mes=mes,
                                       sha256=numero.ljust(64, "0"), caminho="x.pdf", coleta=coleta)
            p = Publicacao.objects.create(arquivo=a, pagina=1, linha=next(n), tipo="Convênio", categoria="original", numero=numero, valores={})
            return Instrumento.objects.create(
                conjunto=conjunto, numero=numero, primeira_publicacao=p, soma=True, ano=ano, mes=mes, beneficiario=f"Entidade {numero}",
                beneficiario_normalizado=f"entidade {numero}", destino="sem_local", valor_total=valor_total, valor_atual=valor_atual,
                base_valor=base_valor, valor_legivel=valor_total is not None, **campos)

        inst("antigo", 2021, 5, D("1000"), D("1000"), "total")
        inst("trocado", 2021, 8, D("3000"), D("900"), "itaipu")  # formato antigo; aditamento novo trouxe a parte da Itaipu
        inst("novo", 2023, 4, D("2000"), D("1500"), "itaipu")
        inst("sem_total", 2023, 6, None, D("700"), "itaipu")
        inst("patro", 2023, 7, D("50"), D("50"), "valor", conjunto="patrocinio")

    def test_totais_somam_o_valor_total(self):
        t = consultas.totais(consultas.recorte({}))
        self.assertEqual((t["convenios"], t["patrocinios"], t["sem_valor"]), (D("6000"), D("50"), 1))
        self.assertEqual(t["convenios_itaipu"], D("2200"))  # só formato novo (nov/2022 em diante): 1500 + 700

    def test_por_ano_tem_total_e_parte_da_itaipu_separados(self):
        linhas = {r["ano"]: r for r in consultas.por_ano(consultas.recorte({}))}
        self.assertEqual((linhas[2021]["convenios"], linhas[2021]["convenios_itaipu"]), (D("4000"), None))
        self.assertEqual((linhas[2023]["convenios"], linhas[2023]["convenios_itaipu"], linhas[2023]["sem_total"]), (D("2000"), D("2200"), 1))
        self.assertEqual(linhas[2023]["patrocinios"], D("50"))

    def test_rankings_e_destino_usam_o_valor_total(self):
        qs = consultas.recorte({})
        self.assertEqual([i.numero for i in consultas.maiores(qs)], ["trocado", "novo", "antigo"])
        self.assertEqual(consultas.maiores_beneficiarios(qs)[0]["valor"], D("3000"))
        sem_local = next(d for d in consultas.por_destino(qs) if d["destino"] == "sem_local")
        self.assertEqual(sem_local["valor"], D("6000"))

    def test_lista_por_valor_ordena_pelo_total(self):
        r = self.client.get(reverse("itaipu:lista"), {"conjunto": "convenio", "ordem": "valor"})
        self.assertEqual([i.numero for i in r.context["page_obj"]][:3], ["trocado", "novo", "antigo"])

    def test_painel_rotula_as_duas_medidas(self):
        r = self.client.get(reverse("itaipu:painel"))
        self.assertContains(r, "Valor total")
        self.assertContains(r, "Parte da Itaipu")

    def test_detalhe_e_lista_mostram_total_e_parte_da_itaipu(self):
        r = self.client.get(reverse("itaipu:detalhe", args=["convenio", "novo"]))
        self.assertContains(r, "R$\u00a02.000,00")
        self.assertContains(r, "Parte da Itaipu")
        self.assertContains(r, "R$\u00a01.500,00")
        r = self.client.get(reverse("itaipu:detalhe", args=["convenio", "sem_total"]))
        self.assertContains(r, "Sem número")
        self.assertContains(r, "R$\u00a0700,00")
        r = self.client.get(reverse("itaipu:lista"), {"q": "novo"})
        self.assertContains(r, "R$\u00a02.000,00")
        self.assertContains(r, "parte da Itaipu R$\u00a01.500,00")


class MapaComMolduraTest(TestCase):
    """O mapa da Itaipu na moldura comum (docs/ui/DESIGN.md, seção Mapas)."""

    @classmethod
    def setUpTestData(cls):
        mun = lambda cod, nome, norm: Municipio.objects.create(cod_ibge=cod, nome=nome, nome_normalizado=norm, lat=-25, lon=-52)
        cls.foz = mun(4108304, "Foz do Iguaçu", "foz do iguacu")
        cls.cascavel = mun(4104808, "Cascavel", "cascavel")
        cls.curitiba = mun(4106902, "Curitiba", "curitiba")
        cls.abatia = mun(4100103, "Abatiá", "abatia")
        coleta = Coleta.objects.create(status=Coleta.Status.OK)
        arq = Arquivo.objects.create(conjunto="convenio", url="https://www.itaipu.gov.br/c.pdf", ano=2024, mes=5, sha256="a" * 64, caminho="a.pdf", coleta=coleta)
        n = iter(range(1, 1000))

        def inst(numero, municipio, valor, conjunto="convenio", ano=2024):
            p = Publicacao.objects.create(arquivo=arq, pagina=1, linha=next(n), tipo="Convênio", categoria="original", numero=numero, valores={})
            return Instrumento.objects.create(
                conjunto=conjunto, numero=numero, primeira_publicacao=p, soma=True, ano=ano, mes=5, beneficiario=f"Entidade {numero}",
                beneficiario_normalizado=f"entidade {numero}", objeto="Objeto", destino="municipio_pr", municipio=municipio,
                valor_total=D(valor), valor_atual=D(valor), base_valor="itaipu" if conjunto == "convenio" else "valor")

        inst("f1", cls.foz, "2800000000")
        inst("f2", cls.foz, "4000000")
        inst("c1", cls.cascavel, "250000000", ano=2023)
        inst("p1", cls.curitiba, "150000", conjunto="patrocinio")
        ca = ColetaApontamentos.objects.create(fonte=Fonte.TCEPR, status=ColetaApontamentos.Status.OK)
        Apontamento.objects.create(coleta=ca, chave="x", fonte=Fonte.TCEPR, tipo=Tipo.PARALISADA, municipio=cls.foz, municipio_nome="Foz do Iguaçu",
                                   titulo="Obra parada do Programa Mais que Energia", itaipu=True, url_fonte="https://exemplo.gov.br/x")

    def pagina(self, **params):
        r = self.client.get(reverse("itaipu:mapa"), params)
        self.assertEqual(r.status_code, 200)
        return r.content.decode()

    def secao(self, html, inicio):
        """O trecho de html que começa no marcador dado e termina no fechamento da <section>."""
        i = html.index(inicio)
        return html[i:html.index("</section>", i)]

    def test_moldura_com_painel_padrao_e_ranking(self):
        h = self.pagina()
        self.assertIn("data-mapa-moldura", h)
        self.assertIn('id="mapa-itaipu" data-mapa class="fiscal-mapa"', h)
        self.assertIn("xl:grid-cols-[minmax(0,1fr)_var(--largura-painel)]", h)
        padrao = self.secao(h, "<section data-mapa-padrao")
        self.assertIn("Municípios com mais recursos dos convênios", padrao)
        # Resumo em municípios, como o mapa (o valor do mapa inclui convênios do Estado com um único município).
        self.assertRegex(padrao, r'>2</span> municípios com convênio e <span[^>]*>1</span> só com patrocínio\.')
        # Ordem por valor dos convênios; quem só tem patrocínio não entra no ranking.
        self.assertLess(padrao.index(">Foz do Iguaçu<"), padrao.index(">Cascavel<"))
        self.assertNotIn(">Curitiba<", padrao[:padrao.index("<form")])
        self.assertRegex(padrao, r'<li data-mapa-item="4108304">\s*<a href="\?municipio=4108304"')
        self.assertNotIn("Clique num círculo", h)
        # Caixa de município: caminho por nome e por teclado (D5a).
        self.assertRegex(padrao, r'<select[^>]*name="municipio"[^>]*id="busca-municipio-municipio"')
        self.assertIn('<option value="4100103">Abatiá</option>', padrao)

    def test_ranking_corta_nos_dez_primeiros(self):
        arq = Arquivo.objects.get()
        for i in range(12):
            m = Municipio.objects.create(cod_ibge=4120000 + i, nome=f"Município {i:02d}", nome_normalizado=f"m{i}", lat=-24, lon=-51)
            p = Publicacao.objects.create(arquivo=arq, pagina=1, linha=500 + i, tipo="Convênio", categoria="original", numero=f"r{i}", valores={})
            Instrumento.objects.create(conjunto="convenio", numero=f"r{i}", primeira_publicacao=p, soma=True, ano=2024, mes=5, beneficiario="E",
                                       beneficiario_normalizado="e", destino="municipio_pr", municipio=m, valor_total=D(1000 + i), base_valor="itaipu")
        padrao = self.secao(self.pagina(), "<section data-mapa-padrao")
        self.assertEqual(padrao.count("<li data-mapa-item="), 10)

    def test_municipio_na_url_abre_o_painel_ja_pronto(self):
        h = self.pagina(municipio="4108304", ano="2024")
        self.assertIn("data-selecionado", h)
        sel = self.secao(h, '<section id="painel-municipio"')
        self.assertIn(">Foz do Iguaçu</h2>", sel)
        self.assertIn("Mais que Energia", sel)  # obras paralisadas do TCE-PR que citam a Itaipu
        self.assertRegex(sel, r'href="/itaipu/lista/\?[^"]*municipio=4108304')
        self.assertRegex(self.secao(h, "<section data-mapa-padrao"), r"^<section data-mapa-padrao[^>]*hidden")

    def test_links_do_painel_sem_separador_de_milhar_e_com_os_filtros(self):
        h = self.client.get(reverse("itaipu:municipio", args=[4108304]), {"ano": "2024", "conjunto": "convenio"}).content.decode()
        lista = re.search(r'<a href="(/itaipu/lista/\?[^"]*)"[^>]*>Ver em lista</a>', h).group(1)
        for parte in ("municipio=4108304", "ano=2024", "conjunto=convenio"):
            self.assertIn(parte, lista)
        self.assertNotIn("4.108.304", h)

    def test_ver_o_municipio_nos_outros_mapas(self):
        h = self.client.get(reverse("itaipu:municipio", args=[4108304])).content.decode()
        self.assertIn("Ver Foz do Iguaçu em:", h)
        self.assertRegex(h, r'<a href="/\?municipio=4108304"[^>]*>Obras federais</a>')
        self.assertRegex(h, r'<a href="/apontamentos/\?municipio=4108304"[^>]*>Apontamentos</a>')

    def test_limpar_equivale_a_esc(self):
        h = self.pagina(municipio="4108304", ano="2024")
        self.assertRegex(self.secao(h, '<section id="painel-municipio"'),
                         r'<a href="\?ano=2024" data-mapa-limpar data-mapa-limpar-painel[^>]*>[\s\S]*?Limpar</a>')

    def test_corte_em_trinta_itens_com_link_para_a_lista(self):
        arq = Arquivo.objects.get()
        for i in range(31):
            p = Publicacao.objects.create(arquivo=arq, pagina=1, linha=700 + i, tipo="Convênio", categoria="original", numero=f"k{i}", valores={})
            Instrumento.objects.create(conjunto="convenio", numero=f"k{i}", primeira_publicacao=p, soma=True, ano=2024, mes=5, beneficiario="E",
                                       beneficiario_normalizado="e", destino="municipio_pr", municipio=self.cascavel, valor_total=D(1000 + i), base_valor="itaipu")
        h = self.client.get(reverse("itaipu:municipio", args=[4104808])).content.decode()
        self.assertRegex(h, r'href="/itaipu/lista/\?[^"]*municipio=4104808[^"]*"[^>]*>Ver os 32 na lista</a>')

    def test_anuncio_curto_e_painel_sem_aria_live(self):
        h = self.pagina()
        self.assertRegex(h, r'<p id="mapa-anuncio" class="sr-only" aria-live="polite">Mostrando 3 municípios com convênios ou patrocínios da Itaipu\.</p>')
        self.assertEqual(h.count("aria-live"), 1)
        h = self.pagina(municipio="4108304")
        self.assertRegex(h, r'aria-live="polite">Foz do Iguaçu: R\$\xa02,8\xa0bi em 2 convênios\.</p>')

    def test_links_do_cabecalho_e_filtros_acompanham_a_selecao(self):
        h = self.pagina(ano="2024")
        # O JS troca o município nesses links e formulários (data-mapa-recorte); os filtros já vêm no href.
        for destino in ("/itaipu/lista/", "/itaipu/"):
            self.assertRegex(h, r'<a\s[^>]*href="%s\?ano=2024"[^>]*data-mapa-recorte|<a\s[^>]*data-mapa-recorte[^>]*href="%s\?ano=2024"' % (destino, destino))
        filtros = h[h.index('aria-label="Filtrar por tipo e destino"'):h.index("</nav>", h.index('aria-label="Filtrar por tipo e destino"'))]
        self.assertEqual(filtros.count("data-mapa-recorte"), filtros.count("<a "))
        self.assertRegex(h, r'<form method="get"[^>]*role="search"[^>]*data-mapa-recorte')

    def test_botao_de_modo_apresentacao_no_cabecalho(self):
        self.assertIn("data-fiscal-apresentacao", self.pagina())

    def test_filtro_sem_resultado_avisa_no_mapa_e_no_painel(self):
        h = self.pagina(q="zzzzqqq")
        self.assertIn("data-vazio", h)
        self.assertIn("Nenhum convênio ou patrocínio com estes filtros.", self.secao(h, "<section data-mapa-padrao"))
        self.assertRegex(h, r'<a href="\?"[^>]*>Limpar filtros</a>')
        self.assertNotIn("Municípios com mais recursos", h)
        self.assertNotIn("Clique", h)
        self.assertIn(">Nenhum convênio ou patrocínio com estes filtros.</p>", h[h.index('id="mapa-anuncio"'):])

    def test_filtro_sem_resultado_no_mapa_mas_com_itens_fora_dele(self):
        arq = Arquivo.objects.get()
        p = Publicacao.objects.create(arquivo=arq, pagina=1, linha=900, tipo="Convênio", categoria="original", numero="fora", valores={})
        Instrumento.objects.create(conjunto="convenio", numero="fora", primeira_publicacao=p, soma=True, ano=2024, mes=5, beneficiario="Belém",
                                   beneficiario_normalizado="belem", destino="fora_pr", valor_total=D(10), base_valor="itaipu")
        h = self.pagina(q="Belém")
        self.assertIn("Nenhum convênio ou patrocínio com município do PR com estes filtros.", self.secao(h, "<section data-mapa-padrao"))

    def test_municipio_sem_itens(self):
        h = self.client.get(reverse("itaipu:municipio", args=[4100103])).content.decode()
        self.assertIn("Nenhum convênio ou patrocínio em Abatiá com estes filtros.", h)
        self.assertIn("Ver todos os municípios", h)
        self.assertNotIn("R$\xa00", h)
        r = self.client.get(reverse("itaipu:mapa"), {"municipio": "4100103"})
        h = r.content.decode()
        self.assertIn("Nenhum convênio ou patrocínio em Abatiá com estes filtros.", self.secao(h, '<section id="painel-municipio"'))
        self.assertEqual(r.context["dados"]["aberto"], "4100103")
        self.assertIn('aria-live="polite">Nenhum convênio ou patrocínio em Abatiá com estes filtros.</p>', h)

    def test_codigo_inexistente_da_aviso_neutro(self):
        r = self.client.get(reverse("itaipu:mapa"), {"municipio": "9999999"})
        h = r.content.decode()
        self.assertIsNone(r.context["dados"]["aberto"])
        self.assertNotIn("data-selecionado", h)
        self.assertIn("Não há município do Paraná com o código 9999999.", self.secao(h, "<section data-mapa-padrao"))

    def test_legenda_com_as_cinco_faixas(self):
        h = self.pagina()
        legenda = h[h.index("data-mapa-legenda"):h.index("</details>", h.index("data-mapa-legenda"))]
        self.assertIn("Convênios da Itaipu por município (R$)", legenda)
        rotulos = re.findall(r'<span class="fiscal-faixas__circulo" style="--raio: (\d+)px"></span>([^<]+)</span>', legenda)
        self.assertEqual(rotulos, [("4", "até R$\xa05\xa0mi"), ("6", "R$\xa05–20\xa0mi"), ("9", "R$\xa020–100\xa0mi"),
                                   ("13", "R$\xa0100\xa0mi–1\xa0bi"), ("19", "acima de R$\xa01\xa0bi")])
        self.assertIn("o tamanho indica a faixa de valor", legenda)
        # Ordem do DESIGN §8: faixas, só patrocínio (anel vazado), anel de seleção, nota de local.
        ordem = [legenda.index(t) for t in ("fiscal-faixas", "fiscal-amostra-vazado", "fiscal-amostra-selecao", "círculo na sede do município")]
        self.assertEqual(ordem, sorted(ordem))
        self.assertIn("Só patrocínio", legenda)
        self.assertIn("convênios do Estado do PR com um único município no objeto contam nesse município", legenda)
        self.assertNotIn("A área do círculo cresce", h)
        # As mesmas faixas vão para o JS desenhar os círculos.
        dados = self.client.get(reverse("itaipu:mapa")).context["dados"]
        self.assertEqual([(f["de"], f["raio"]) for f in dados["faixas"]],
                         [(1, 4), (5_000_000, 6), (20_000_000, 9), (100_000_000, 13), (1_000_000_000, 19)])
