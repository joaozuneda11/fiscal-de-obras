import re
from datetime import date

from django.test import RequestFactory, TestCase, override_settings
from django.urls import reverse
from django.views.defaults import server_error

from obras.models import CasoVerificado, Municipio, Obra
from obras.sync.servico import sincronizar

from .fixtures import ClienteFalso, geometria, projeto


class TelasTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        Municipio.objects.create(cod_ibge=4128104, nome="Umuarama", nome_normalizado="umuarama", lat=-23.76, lon=-53.32)
        Municipio.objects.create(cod_ibge=4106902, nome="Curitiba", nome_normalizado="curitiba", rmc=True, lat=-25.47, lon=-49.27)
        projetos = [
            projeto("A", situacao="Paralisada"),
            projeto("B", situacao="Em execução", dt_final_prevista="2025-01-01"),
            projeto("C", situacao="Concluída"),
            projeto("D", situacao="Cadastrada", dt_final_prevista="2024-01-01", pins=[{"pin": "POINT (-49.27 -25.43)"}]),
        ]
        geos = [geometria(p["id_projeto_investimento"]) for p in projetos[:3]] + [geometria("D", 4106902, "Curitiba")]
        sincronizar(cliente=ClienteFalso(projetos, geometrias=geos), hoje=date(2026, 11, 28))

    def test_mapa_mostra_indicadores_e_so_problemas_por_padrao(self):
        r = self.client.get(reverse("obras:mapa"))
        self.assertEqual(r.status_code, 200)
        ids = {p["id"] for p in r.context["dados_mapa"]["pontos"]}
        # Padrão de 28/11/2026: só paradas e atrasadas; "sem início" continua contado no indicador.
        self.assertEqual(ids, {"A", "B"})
        self.assertEqual((r.context["ind"]["paradas"], r.context["ind"]["atrasadas"], r.context["ind"]["sem_inicio"]), (1, 1, 1))
        self.assertContains(r, "Sem início (a confirmar)")
        # Selo de confiabilidade nos indicadores: tudo vem do Obrasgov.br, informado pelo órgão, com a data da base.
        self.assertContains(r, "Obrasgov.br · informado pelo órgão · 25/11/2026", count=4)
        self.assertNotContains(r, "SAEP")
        self.assertContains(r, "Espaço para o logotipo")

    def test_filtro_rmc(self):
        r = self.client.get(reverse("obras:mapa"), {"regiao": "rmc", "categoria": "com_sem_inicio"})
        self.assertEqual({p["id"] for p in r.context["dados_mapa"]["pontos"]}, {"D"})

    def test_htmx_devolve_so_o_fragmento(self):
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas"}, headers={"HX-Request": "true"})
        self.assertNotContains(r, "<html")
        self.assertContains(r, 'id="mapa-resultados"')
        self.assertContains(r, 'hx-swap-oob="true"')
        self.assertEqual(len(r.context["dados_mapa"]["pontos"]), 4)

    def test_parametro_invalido_e_ignorado(self):
        r = self.client.get(reverse("obras:mapa"), {"municipio": "abc", "ano": "xyz"})
        self.assertEqual(r.status_code, 200)

    def test_lista_ordenada_por_atraso(self):
        r = self.client.get(reverse("obras:lista"), {"categoria": "todas"})
        self.assertEqual(r.status_code, 200)
        ids = [o.id_projeto for o in r.context["page_obj"]]
        self.assertEqual(ids[0], "D")  # maior atraso primeiro
        self.assertEqual(len(ids), 4)

    def test_lista_ordem_invalida_usa_padrao(self):
        r = self.client.get(reverse("obras:lista"), {"ordem": "dados_fonte"})
        self.assertEqual(r.context["ordering"], "-dias_atraso")

    def test_detalhe(self):
        r = self.client.get(reverse("obras:detalhe", args=["A"]))
        self.assertContains(r, "Parada")
        self.assertEqual(self.client.get(reverse("obras:detalhe", args=["nao-existe"])).status_code, 404)

    def test_sobre(self):
        r = self.client.get(reverse("obras:sobre"))
        self.assertContains(r, "Obrasgov.br")
        self.assertContains(r, "Quanto confiar em cada número")

    def test_obra_removida_da_fonte_some_das_telas(self):
        Obra.objects.filter(pk="A").update(ativa_na_fonte=False)
        r = self.client.get(reverse("obras:mapa"))
        self.assertNotIn("A", {p["id"] for p in r.context["dados_mapa"]["pontos"]})

    def test_opcoes_de_municipio_e_ano_sem_separador_de_milhar(self):
        r = self.client.get(reverse("obras:mapa"))
        self.assertContains(r, 'value="4128104"')
        self.assertNotContains(r, "4.128.104")
        self.assertContains(r, ">2023</option>")

    def test_filtro_por_municipio(self):
        r = self.client.get(reverse("obras:mapa"), {"municipio": "4106902", "categoria": "com_sem_inicio"})
        self.assertEqual({p["id"] for p in r.context["dados_mapa"]["pontos"]}, {"D"})

    def test_htmx_atualiza_os_filtros_ativos(self):
        for nome in ("obras:mapa", "obras:lista"):
            r = self.client.get(reverse(nome), {"regiao": "rmc"}, headers={"HX-Request": "true"})
            self.assertRegex(r.content.decode(), r'<span id="filtros-ativos"[^>]*hx-swap-oob="true"')
            self.assertContains(r, "Região: Grande Curitiba")

    def test_com_sem_inicio_inclui_as_tres_categorias(self):
        r = self.client.get(reverse("obras:mapa"), {"categoria": "com_sem_inicio"})
        self.assertEqual({p["id"] for p in r.context["dados_mapa"]["pontos"]}, {"A", "B", "D"})

    def test_municipio_ativo_e_legenda(self):
        r = self.client.get(reverse("obras:mapa"), {"municipio": "4106902", "categoria": "todas"})
        self.assertEqual(r.context["dados_mapa"]["municipio_ativo"], "Curitiba")
        self.assertEqual([i["c"] for i in r.context["dados_mapa"]["legenda"]], ["sem_inicio"])

    def test_mapa_traz_a_quebra_por_municipio_e_situacao(self):
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas"})
        dados = r.context["dados_mapa"]
        # Umuarama: A (parada), B (atrasada), C (concluída), todas com o mesmo valor previsto.
        umuarama = dados["municipios"]["4128104"]
        self.assertEqual(umuarama["c"], {"parada": 1, "atrasada": 1, "concluida": 1})
        self.assertEqual(umuarama["v"], {"parada": 289394, "atrasada": 289394, "concluida": 289394})
        self.assertEqual(dados["municipios"]["4106902"]["c"], {"sem_inicio": 1})
        self.assertIsNone(dados["municipio_ativo_cod"])

    def test_obra_com_dois_casos_verificados_conta_o_valor_uma_vez(self):
        # O filtro "verificado" junta com os casos: duas verificações não podem dobrar o valor.
        for dia in (1, 2):
            CasoVerificado.objects.create(obra_id="A", conferido_em=date(2026, 12, dia), conferido_por="Teste",
                                          resultado=CasoVerificado.Resultado.INCONCLUSIVO, resumo="x")
        r = self.client.get(reverse("obras:mapa"), {"verificado": "sim"})
        dados = r.context["dados_mapa"]
        self.assertEqual(dados["municipios"]["4128104"], {"c": {"parada": 1}, "v": {"parada": 289394}})
        self.assertEqual(len(dados["pontos"]), 1)
        self.assertEqual((r.context["ind"]["total"], r.context["ind"]["valor"]), (1, 289394))

    def test_mapa_marca_localizacao_aproximada(self):
        Obra.objects.filter(pk="A").update(origem_localizacao=Obra.OrigemLocalizacao.CENTRO_MUNICIPIO)
        r = self.client.get(reverse("obras:mapa"))
        pontos = {p["id"]: p for p in r.context["dados_mapa"]["pontos"]}
        self.assertEqual(pontos["A"].get("a"), 1)
        self.assertNotIn("a", pontos["B"])  # só vai no JSON quando é aproximada

    def test_ranking_com_partes_por_situacao(self):
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas"})
        primeiro = r.context["ranking"][0]
        self.assertEqual((primeiro["nome"], primeiro["n"]), ("Umuarama", 3))
        # Na ordem de gravidade, para a barra empilhada da lateral.
        self.assertEqual([p["c"] for p in primeiro["partes"]], ["parada", "atrasada", "concluida"])
        self.assertContains(r, 'data-mapa-item="4128104"')

    def test_mapa_usa_a_moldura_comum(self):
        html = self.client.get(reverse("obras:mapa")).content.decode()
        self.assertIn("data-mapa-moldura", html)
        self.assertRegex(html, r'<div id="mapa-obras" data-mapa class="fiscal-mapa" data-malha="[^"]+municipios-pr\.geojson" role="region" aria-label="Mapa das obras filtradas\.')
        self.assertIn("data-mapa-legenda", html)
        self.assertIn("Obras por município (nº)", html)
        self.assertEqual(html.count('id="mapa-anuncio"'), 1)
        self.assertRegex(html, r'<p id="mapa-anuncio" class="sr-only" aria-live="polite">Mostrando 2 obras com estes filtros\.</p>')
        # Botão de modo apresentação da moldura comum (D3), um só.
        self.assertEqual(html.count("data-fiscal-apresentacao "), 1)
        self.assertNotIn('id="mapa-lateral"', html)

    def test_painel_padrao_tem_resumo_ranking_e_como_ler(self):
        html = self.client.get(reverse("obras:mapa"), {"categoria": "todas"}).content.decode()
        padrao = html[html.index("data-mapa-padrao"):html.index('id="painel-municipio"')]
        self.assertIn("Paraná", padrao)
        self.assertIn("Municípios com mais obras mostradas", padrao)
        self.assertRegex(padrao, r'<li data-mapa-item="4128104">')
        self.assertIn("Como ler", padrao)
        self.assertIn("Como cada obra é classificada", padrao)

    def test_filtro_sem_resultado_avisa_no_painel_e_no_json(self):
        # Bug 22: o painel diz que não há obra (sem dica de mouse) e o mapa sabe que está vazio,
        # também na troca htmx.
        for cabecalho in ({}, {"HX-Request": "true"}):
            r = self.client.get(reverse("obras:mapa"), {"q": "zzzzqqq"}, headers=cabecalho)
            html = r.content.decode()
            padrao = html[html.index('id="mapa-painel-padrao"'):]
            padrao = padrao[:padrao.index("data-mapa-busca")]
            self.assertIn("Nenhuma obra com estes filtros.", padrao)
            self.assertNotIn("Passe o mouse", padrao)
            self.assertNotIn("Municípios com mais obras mostradas", padrao)
            self.assertTrue(r.context["dados_mapa"]["vazio"])
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas"})
        self.assertFalse(r.context["dados_mapa"]["vazio"])

    def test_dicas_de_mouse_tem_versao_para_toque(self):
        # Bug 27: no celular não há mouse; cada "Passe o mouse" tem a versão de toque ao lado.
        html = self.client.get(reverse("obras:mapa"), {"categoria": "todas"}).content.decode()
        mouse = re.findall(r'<span class="fiscal-so-mouse">([^<]*)</span>', html)
        toque = re.findall(r'<span class="fiscal-so-toque">([^<]*)</span>', html)
        self.assertEqual(len(mouse), 2)
        self.assertEqual(len(toque), 2)
        self.assertTrue(all("Passe o mouse" in t for t in mouse))
        self.assertFalse(any("mouse" in t or "clique" in t.lower() for t in toque))
        sem_spans = re.sub(r'<span class="fiscal-so-mouse">[^<]*</span>', "", html)
        self.assertNotIn("Passe o mouse", sem_spans)

    def test_htmx_troca_o_painel_padrao_e_o_rodape_por_oob(self):
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas"}, headers={"HX-Request": "true"})
        html = r.content.decode()
        self.assertRegex(html, r'<div id="mapa-painel-padrao" class="[^"]*" hx-swap-oob="true">')
        self.assertIn('data-mapa-item="4106902"', html)
        self.assertRegex(html, r'<div id="mapa-rodape"[^>]*hx-swap-oob="true"')

    def test_aberto_na_url_abre_o_painel_sem_filtrar(self):
        # D1a: o clique abre o painel e a URL guarda ?aberto= (a seleção), não ?municipio= (o filtro).
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas", "aberto": "4128104"})
        html = r.content.decode()
        self.assertEqual(len(r.context["dados_mapa"]["pontos"]), 4)
        self.assertIn("data-selecionado", html)
        self.assertRegex(html, r'<section data-mapa-padrao[^>]*hidden')
        self.assertIn('<h2 class="text-lg font-semibold text-balance text-ink-900">Umuarama</h2>', html)
        self.assertIn("Ver só este município", html)
        self.assertEqual(r.context["dados_mapa"]["aberto"], "4128104")
        # "Ver em lista" do cabeçalho leva o município aberto como filtro da lista.
        self.assertIn(f'href="{reverse("obras:lista")}?categoria=todas&amp;municipio=4128104"', html)

    def test_municipio_filtrado_tambem_abre_o_painel(self):
        r = self.client.get(reverse("obras:mapa"), {"municipio": "4106902", "categoria": "com_sem_inicio"})
        html = r.content.decode()
        self.assertIn('<h2 class="text-lg font-semibold text-balance text-ink-900">Curitiba</h2>', html)
        self.assertIn("Voltar ao Paraná", html)
        self.assertEqual(r.context["dados_mapa"]["aberto"], "4106902")

    def test_codigo_aberto_inexistente_nao_abre_painel(self):
        r = self.client.get(reverse("obras:mapa"), {"aberto": "9999999"})
        self.assertEqual(r.status_code, 200)
        self.assertIsNone(r.context["dados_mapa"]["aberto"])
        self.assertNotIn("data-selecionado", r.content.decode())

    def test_dados_do_mapa_levam_o_painel_e_os_filtros_sem_campos_vazios(self):
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas", "regiao": "", "q": "", "aberto": "4128104"})
        dados = r.context["dados_mapa"]
        self.assertEqual(dados["url_painel"], reverse("obras:municipio", args=[0]).replace("/0/", "/__COD__/"))
        self.assertEqual(dados["filtros"], "categoria=todas")

    def test_ranking_abre_o_painel_pela_url(self):
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas"})
        self.assertEqual(r.context["ranking"][0]["url"], "/?categoria=todas&aberto=4128104")

    def test_painel_padrao_tem_caixa_de_municipio_com_os_filtros(self):
        html = self.client.get(reverse("obras:mapa"), {"categoria": "todas", "regiao": "", "aberto": "4128104"}).content.decode()
        busca = html[html.index("<form method=\"get\" data-mapa-busca"):]
        busca = busca[:busca.index("</form>")]
        self.assertIn('<input type="hidden" name="categoria" value="todas">', busca)
        self.assertNotIn('name="regiao"', busca)
        self.assertNotIn('name="aberto"', busca)
        self.assertIn('id="busca-municipio-municipio"', busca)
        self.assertIn('<option value="4106902">Curitiba</option>', busca)

    def test_ranking_e_previa_dizem_que_contam_pela_sede(self):
        # D9: obra com sede em Umuarama que também passa por Curitiba conta em Umuarama.
        Obra.objects.get(pk="A").municipios.add(4106902)
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas"})
        self.assertContains(r, "Contados pela sede da obra")
        self.assertEqual(r.context["dados_mapa"]["municipios"]["4106902"]["t"], 1)
        self.assertNotIn("t", r.context["dados_mapa"]["municipios"]["4128104"])
        self.assertEqual(r.context["ranking"][1]["n"], 1)  # Curitiba: só a obra D, com sede lá

    def test_municipio_ativo_manda_o_codigo(self):
        r = self.client.get(reverse("obras:mapa"), {"municipio": "4106902"})
        self.assertEqual(r.context["dados_mapa"]["municipio_ativo_cod"], 4106902)

    def test_resumo_do_balao(self):
        r = self.client.get(reverse("obras:resumo", args=["A"]))
        self.assertEqual(r.status_code, 200)
        self.assertNotContains(r, "<html")
        self.assertContains(r, "Parada")
        self.assertContains(r, reverse("obras:detalhe", args=["A"]))
        self.assertContains(r, "Obrasgov.br · informado pelo órgão")
        self.assertEqual(self.client.get(reverse("obras:resumo", args=["nao-existe"])).status_code, 404)

    def test_htmx_anuncia_so_um_resumo(self):
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas"}, headers={"HX-Request": "true"})
        self.assertContains(r, 'id="mapa-anuncio" hx-swap-oob="innerHTML">Mostrando 4 obras com estes filtros.')
        self.assertContains(r, 'id="mapa-rodape"')

    def test_lista_pagina_mantem_os_filtros(self):
        r = self.client.get(reverse("obras:lista"), {"categoria": "todas", "por_pagina": 20, "regiao": "rmc"})
        self.assertContains(r, "Linhas por página")
        # Cabeçalho ordenável preserva os filtros e volta à página 1.
        self.assertContains(r, "regiao=rmc")
        self.assertNotContains(r, "SAEP")

    def test_telas_sem_marca_e_com_espaco_do_logotipo(self):
        for nome, args in (("obras:lista", []), ("obras:sobre", []), ("obras:detalhe", ["A"])):
            r = self.client.get(reverse(nome, args=args))
            self.assertEqual(r.status_code, 200)
            self.assertContains(r, "Espaço para o logotipo")
            self.assertNotContains(r, "saep")

    def test_filtro_usa_caixa_propria_com_select_nativo_por_baixo(self):
        r = self.client.get(reverse("obras:mapa"), {"municipio": "4106902"})
        self.assertContains(r, 'x-data="fiscalSelect"')
        # Sem JS, o select nativo continua no formulário com o valor certo.
        self.assertContains(r, '<option value="4106902" selected>Curitiba</option>', html=False)

    def test_restauracao_do_historico_recebe_a_pagina_inteira(self):
        # O htmx 2 manda HX-Request também ao restaurar o histórico; aí a resposta vira o <body> inteiro.
        for nome in ("obras:mapa", "obras:lista"):
            r = self.client.get(
                reverse(nome), {"categoria": "parada"},
                headers={"HX-Request": "true", "HX-History-Restore-Request": "true"},
            )
            self.assertContains(r, "<html")
            self.assertContains(r, 'id="filtros-obras"')

    def test_parcial_htmx_continua_parcial(self):
        for nome in ("obras:mapa", "obras:lista"):
            r = self.client.get(reverse(nome), {"categoria": "parada"}, headers={"HX-Request": "true"})
            self.assertNotContains(r, "<html")

    def test_resposta_varia_com_hx_request(self):
        # A mesma URL devolve página ou parcial: o cache do navegador precisa separar as duas.
        for nome in ("obras:mapa", "obras:lista"):
            for cabecalhos in ({}, {"HX-Request": "true"}):
                r = self.client.get(reverse(nome), headers=cabecalhos)
                self.assertIn("HX-Request", r.get("Vary", ""))

    def test_historico_do_htmx_nao_guarda_copia_do_body(self):
        # A cópia do <body> levava o DOM do mapa sem a instância do MapLibre; o Voltar recarrega a URL.
        r = self.client.get(reverse("obras:mapa"))
        self.assertContains(r, '"historyCacheSize":0,"refreshOnHistoryMiss":true')

    def test_filtros_tem_aviso_de_falha_ao_atualizar(self):
        # filtros.js escreve o aviso quando a troca htmx falha (erro, rede ou resposta sem o alvo).
        for nome in ("obras:mapa", "obras:lista"):
            r = self.client.get(reverse(nome))
            self.assertRegex(r.content.decode(), r'<p id="filtros-obras-erro" role="alert"[^>]*hidden')
            self.assertContains(r, "obras/js/filtros.js")

    def test_controles_da_lista_tem_id_estavel_para_o_foco(self):
        # O htmx devolve o foco ao elemento de mesmo id depois da troca outerHTML.
        r = self.client.get(reverse("obras:lista"), {"categoria": "todas", "por_pagina": 20}, headers={"HX-Request": "true"})
        html = r.content.decode()
        self.assertIn('id="lista-ordem-valor_previsto"', html)
        self.assertIn('id="lista-por-pagina"', html)
        self.assertIn('id="lista-pagina-1"', html)
        self.assertIn('data-foco-resultados tabindex="-1"', html)

    def test_botao_do_cabecalho_acompanha_o_filtro_na_troca_htmx(self):
        # "Ver em lista" (mapa) e "Ver no mapa" (lista) vão por OOB com a querystring do filtro.
        casos = (("obras:mapa", "botao-ver-lista", reverse("obras:lista")), ("obras:lista", "botao-ver-mapa", reverse("obras:mapa")))
        for nome, id_botao, destino in casos:
            r = self.client.get(reverse(nome), {"categoria": "atrasada", "regiao": "rmc"}, headers={"HX-Request": "true"})
            self.assertRegex(r.content.decode(), rf'<span id="{id_botao}" class="contents" hx-swap-oob="true">\s*<a[^>]*href="{destino}\?categoria=atrasada&amp;regiao=rmc"')
            # Na página inteira, o mesmo botão sem OOB.
            r = self.client.get(reverse(nome), {"categoria": "atrasada"})
            self.assertRegex(r.content.decode(), rf'<span id="{id_botao}" class="contents">\s*<a[^>]*href="{destino}\?categoria=atrasada"')


    def test_situacao_vem_logo_depois_da_obra(self):
        # Em 375 px a tabela rola no próprio contêiner; a situação precisa caber na primeira tela.
        html = self.client.get(reverse("obras:lista"), {"categoria": "todas"}).content.decode()
        cabecalho = html[html.index("<thead>"):html.index("</thead>")]
        self.assertLess(cabecalho.index(">Situação<"), cabecalho.index(">Município<"))
        linha = html[html.index("<tbody>"):]
        linha = linha[:linha.index("</tr>")]
        segunda_celula = linha.split("<td")[2]
        self.assertIn("rounded-control text-xs", segunda_celula)  # o selo da situação

    def test_kpi_quebra_a_linha_de_apoio_em_vez_de_cortar(self):
        # A linha de apoio é a ressalva do número ("pode ser cadastro desatualizado"): não pode sumir em reticências.
        html = self.client.get(reverse("obras:mapa")).content.decode()
        apoio = re.search(r'<p class="([^"]*)">Prazo vencido; pode ser cadastro desatualizado</p>', html)
        self.assertIsNotNone(apoio)
        self.assertNotIn("truncate", apoio.group(1))
        self.assertNotIn("line-clamp", apoio.group(1))

@override_settings(DEBUG=False)
class PaginasDeErroTest(TestCase):
    def test_404_proprio_em_portugues_com_menu(self):
        r = self.client.get("/caminho-que-nao-existe/")
        self.assertEqual(r.status_code, 404)
        self.assertContains(r, '<html lang="pt-BR">', status_code=404)
        self.assertContains(r, "Página não encontrada", status_code=404)
        self.assertContains(r, 'aria-label="Menu principal"', status_code=404)
        self.assertContains(r, f'href="{reverse("obras:mapa")}"', status_code=404)

    def test_500_proprio_em_portugues_sem_depender_de_contexto(self):
        r = server_error(RequestFactory().get("/"))
        self.assertEqual(r.status_code, 500)
        html = r.content.decode()
        self.assertIn('<html lang="pt-BR">', html)
        self.assertIn("Erro no servidor", html)
        self.assertIn('href="/"', html)



class PainelMunicipioTest(TestCase):
    """Painel do município no mapa de obras (D1a): números por situação, maiores obras e atalhos."""

    @classmethod
    def setUpTestData(cls):
        Municipio.objects.create(cod_ibge=4128104, nome="Umuarama", nome_normalizado="umuarama", lat=-23.76, lon=-53.32)
        Municipio.objects.create(cod_ibge=4123303, nome="Santa Cruz de Monte Castelo", nome_normalizado="santa cruz de monte castelo", lat=-22.95, lon=-53.29)
        projetos = [
            projeto("A", situacao="Paralisada", investimentos_previstos=[{"vl_investimento_previsto": 5000000.0, "desc_nome_fonte_recurso": "Federal"}]),
            projeto("B", situacao="Em execução", dt_final_prevista="2025-01-01"),
            projeto("C", situacao="Concluída"),
            projeto("S1", situacao="Paralisada", desc_nome="Escola de Santa Cruz"),
            projeto("S2", situacao="Em execução", dt_final_prevista="2025-01-01", investimentos_previstos=[]),
        ]
        geos = [geometria(i) for i in ("A", "B", "C")] + [geometria(i, 4123303, "Santa Cruz de Monte Castelo") for i in ("S1", "S2")]
        sincronizar(cliente=ClienteFalso(projetos, geometrias=geos), hoje=date(2026, 11, 28))
        # A obra A tem sede em Umuarama e também passa por Santa Cruz de Monte Castelo.
        Obra.objects.get(pk="A").municipios.add(4123303)

    def painel(self, cod, **params):
        return self.client.get(reverse("obras:municipio", args=[cod]), params)

    def test_parcial_com_titulo_e_contagens_por_situacao_pela_sede(self):
        r = self.painel(4128104, categoria="todas")
        self.assertEqual(r.status_code, 200)
        self.assertNotContains(r, "<html")
        self.assertContains(r, '<h2 class="text-lg font-semibold text-balance text-ink-900">Umuarama</h2>', html=False)
        self.assertEqual(r.context["n"], 3)
        self.assertEqual([(s["c"], s["n"]) for s in r.context["situacoes"]], [("parada", 1), ("atrasada", 1), ("concluida", 1)])
        self.assertContains(r, 'class="fiscal-barra"')

    def test_rotulo_diz_que_conta_pela_sede_e_quantas_tambem_passam(self):
        # D9: Santa Cruz tem 2 obras com sede e a obra A, de Umuarama, também passa por lá (2 contra 3).
        r = self.painel(4123303, categoria="todas")
        self.assertEqual((r.context["n"], r.context["tambem"]), (2, 1))
        self.assertContains(r, "obras com sede aqui; <span class=\"tabular-nums\">1</span> também passa por aqui", html=False)
        r = self.painel(4128104, categoria="todas")
        self.assertEqual(r.context["tambem"], 0)
        self.assertContains(r, "obras com sede aqui")
        self.assertNotContains(r, "também passa")

    def test_respeita_os_filtros_menos_o_municipio(self):
        # Padrão: paradas e atrasadas. O filtro de município (outro) não muda o painel deste.
        r = self.painel(4128104, municipio="4123303")
        self.assertEqual(r.context["n"], 2)
        self.assertEqual([s["c"] for s in r.context["situacoes"]], ["parada", "atrasada"])

    def test_maiores_obras_com_link_para_o_detalhe(self):
        r = self.painel(4128104, categoria="todas")
        self.assertEqual([o.pk for o in r.context["maiores"]][0], "A")
        self.assertContains(r, f'href="{reverse("obras:detalhe", args=["A"])}"')
        self.assertContains(r, "R$ 5,0 mi")

    def test_ver_so_este_municipio_aplica_o_filtro_com_a_querystring_certa(self):
        r = self.painel(4123303, categoria="todas", regiao="", q="")
        html = r.content.decode()
        self.assertRegex(html, r'<a href="/\?categoria=todas&amp;municipio=4123303"[^>]*data-filtrar-municipio="4123303"[^>]*>Ver só este município</a>')
        self.assertIn(f'href="{reverse("obras:lista")}?categoria=todas&amp;municipio=4123303"', html)
        self.assertNotIn("4.123.303", html)

    def test_municipio_ja_filtrado_oferece_voltar_ao_parana(self):
        r = self.painel(4123303, categoria="todas", municipio="4123303")
        self.assertTrue(r.context["filtrado"])
        self.assertNotContains(r, "Ver só este município")
        self.assertRegex(r.content.decode(), r'<a href="/\?categoria=todas"[^>]*data-voltar-parana[^>]*>Voltar ao Paraná</a>')

    def test_limpar_e_ver_em_apontamentos_e_itaipu_sem_separador_de_milhar(self):
        html = self.painel(4123303).content.decode()
        self.assertRegex(html, r'(?s)<a href="/"[^>]*data-mapa-limpar[^>]*>.*?Limpar</a>')
        self.assertIn("Ver Santa Cruz de Monte Castelo em:", html)
        self.assertIn(f'href="{reverse("apontamentos:mapa")}?municipio=4123303"', html)
        self.assertIn(f'href="{reverse("itaipu:mapa")}?municipio=4123303"', html)
        self.assertNotIn("4.123.303", html)

    def test_municipio_sem_obra_com_estes_filtros(self):
        Municipio.objects.create(cod_ibge=4106902, nome="Curitiba", nome_normalizado="curitiba", lat=-25.47, lon=-49.27)
        r = self.painel(4106902)
        self.assertContains(r, "Nenhuma obra em Curitiba com estes filtros.")
        self.assertContains(r, "Ver todos os municípios")
        self.assertNotContains(r, "Ver só este município")

    def test_mapa_separa_valor_nao_informado_de_zero(self):
        # Bug 28: obra sem valor previsto não pode virar "R$ 0" no coroplético de valor.
        r = self.client.get(reverse("obras:mapa"), {"categoria": "todas"})
        santa_cruz = r.context["dados_mapa"]["municipios"]["4123303"]
        self.assertEqual(santa_cruz["v"], {"parada": 289394, "atrasada": None})

    def test_codigo_inexistente_da_404(self):
        self.assertEqual(self.painel(9999999).status_code, 404)
