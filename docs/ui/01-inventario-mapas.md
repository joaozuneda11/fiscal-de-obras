# 01 — Inventário dos três mapas (F1-A)

Auditoria F1-A: matriz linha a linha dos três mapas. Só leitura de código; testes em Playwright (Chromium 1243, headless, SwiftShader: os três mapas pintaram em headless, não precisei de `headless: false`).

- Mapa 1, **obras federais**: `/` · `obras/templates/obras/mapa.html` + `_mapa_*.html`, `_filtros*.html` · `obras/static/obras/js/mapa.js` (665 linhas)
- Mapa 2, **apontamentos**: `/apontamentos/` · `apontamentos/templates/apontamentos/mapa.html` + parciais · `obras/static/obras/js/apontamentos.js` (161 linhas)
- Mapa 3, **Itaipu**: `/itaipu/mapa/` · `itaipu/templates/itaipu/mapa.html` + parciais · `obras/static/obras/js/itaipu.js` (179 linhas)

Servidor das capturas: produção (8011). O inventário de layout (larguras, controles por canto, escala, aria-live, links "Ver em lista") foi repetido no DEBUG (8010) em 375 e 1280 px: **igual** nos três mapas. Nenhum erro de console na carga dos três mapas, nos dois servidores.

Scripts: `/private/tmp/claude-501/s/166082802581/scratchpad/pw/a/` (`comum.mjs`, `pagina.mjs`, `t1-layout.mjs` … `t8.mjs`, `dup.py`). Para ler o estado do mapa, os testes acrescentam `window.__m = () => mapa;` ao fim do JS servido, só dentro do Playwright (`page.route`); o projeto não foi alterado.

Legenda das marcações: **igual** · **diverge sem motivo** · **diverge porque os dados pedem**.

---

## 1. Hipóteses do orquestrador

| # | Hipótese | Resultado | Evidência |
|---|---|---|---|
| H1 | Painel lateral com 20rem, 26rem e 28rem | **Confirmada.** Medido em 1280/1440/1920 px: 320, 416 e 448 px. Abaixo de 1280 px (xl) os três empilham e o painel fica abaixo do mapa | `obras/mapa.html:18`, `apontamentos/mapa.html:17`, `itaipu/mapa.html:21`; `t1.json` |
| H2 | Zoom no canto inferior direito e com escala no 1; superior direito sem escala no 2 e no 3 | **Confirmada.** Mapa 1: zoom + "Enquadrar" + tela cheia embaixo à direita, escala (100 km) e créditos embaixo à esquerda. Mapas 2 e 3: zoom em cima à direita, tela cheia embaixo à direita (separada do zoom), sem escala | `mapa.js:619-623`; `apontamentos.js:144-146`; `itaipu.js:165-167`; `01-prancha-*-1280-inicial.png` |
| H3 | Legenda dentro do mapa no 1 e fora (HTML abaixo) no 2 e no 3 | **Confirmada em parte.** Mapa 1: legenda dentro, canto superior direito, recolhível (aberta a partir de 40rem). Mapa 2: legenda HTML abaixo do mapa (`aria-label="Legenda"`). Mapa 3: **não há legenda**; só um parágrafo explicativo abaixo do mapa ("A área do círculo cresce…"), sem amostra de cor, de tamanho, do círculo vazado nem do contorno âmbar de seleção | `mapa.js:377-392`; `apontamentos/mapa.html:22-27`; `itaipu/mapa.html:26` |
| H4 | Nenhum mapa de círculos mostra escala de tamanho | **Confirmada.** Mapa 2 só diz em texto que "o tamanho cresce"; mapa 3 idem; nenhum desenha círculos de referência. O mapa 2 escreve o número dentro de cada círculo (`apontamentos.js:109-113`), o que compensa; o mapa 3 não tem número nem escala. Nota: os grupos do mapa 1 também mudam de tamanho (36/42/50 px, `mapa.js:277`) sem legenda, mas mostram o número | idem |
| H5 | Clique filtra no 1 e abre painel no 2 e no 3 | **Confirmada.** Mapa 1: clique no município troca o filtro via htmx (URL ganha `municipio=`, mapa enquadra o município, zoom 5,8 → 10,2). Clique numa obra abre balão com o resumo. Mapas 2 e 3: clique abre o painel lateral, URL via `replaceState`, sem zoom (5,65 e 5,54 antes e depois). O painel por clique é o que a spec pede ("lista lateral do município clicado", `docs/superpowers/specs/2026-12-02-mapa-apontamentos-design.md:56-57`) | `t3-interacao.mjs`; `01-clique-*.png` |
| H6 | Dica só no hover nos mapas 2 e 3, sem caminho por toque nem teclado | **Confirmada para teclado; refutada em parte para toque.** Teclado: nenhum caminho até um município nos mapas 2 e 3 (o canvas recebe foco e as setas movem o mapa; Enter não faz nada). Toque (375 px, `hasTouch`, `isMobile`): o toque dispara o `mousemove` de compatibilidade, então a dica aparece **junto** com a abertura do painel, e fica presa na tela (não há `mouseleave` no toque) | `apontamentos.js:118-127`; `itaipu.js:140-148`; `01-toque-apontamentos.png` |
| H7 | Estilo, LIMITES_PR, maxBounds e controles copiados entre os três JS | **Confirmada.** Ver seção 4: 42 linhas normalizadas idênticas nos três; 109 das 161 linhas de `apontamentos.js` estão em blocos idênticos de ≥4 linhas a `itaipu.js` | `dup.py` |
| H8 | Modo apresentação e aria-live só no mapa 1 | **Modo apresentação: confirmada** (`obras/mapa.html:12`, só ≥ lg). **aria-live: refutada.** Os mapas 2 e 3 têm `aria-live="polite"` no painel inteiro (`apontamentos/mapa.html:32`, `itaipu/mapa.html:31`): a cada clique, o leitor de tela recebe o painel todo (91 itens em Curitiba no mapa 2). O mapa 1 anuncia uma frase curta e `sr-only` ("Mostrando 308 obras com estes filtros.", `_mapa_anuncio.html:1`). O que o leitor de tela lê de fato: não verificado (sem leitor de tela real) | `t1.json` (`ariaLive`) |

---

## 2. Achados priorizados (o que esbarrei; parte é da frente B, que deve aprofundar)

| Sev. | Achado | Mapa | Evidência |
|---|---|---|---|
| **Alta** | **Voltar/avançar quebra o mapa 1.** Depois de um filtro (clique em Curitiba), o Voltar do navegador restaura a foto do htmx: canvas em branco, grupos antigos parados por cima, escala de 10 km, mapa morto; cada navegação gera ~2.886 erros do Alpine (`i is not defined`, `op is not defined`, de `idOpcao(i)` e `op.valor === valor` do `campo_select`) | 1 | `01-voltar-obras.png`; `t3d.mjs` (0 erros antes, 2.886 após Voltar, 5.772 após Avançar) |
| **Alta** | **Link "Ver em lista" do painel do município perde o filtro no mapa 2.** O código sai localizado: `?municipio=4.106.902`; a lista abre com todos os 465 apontamentos em vez dos 91 de Curitiba. Falta `unlocalize` (o mapa 3 usa `{% querystring %}` e funciona) | 2 | `apontamentos/templates/apontamentos/_municipio.html:5`; `curl /apontamentos/municipio/4106902/` → `lista/?municipio=4.106.902` (prod e DEBUG) |
| **Alta** | **Página de 19.606 px no mapa 2 com município aberto.** O painel tem rolagem própria (772 px), mas os `<span class="sr-only">` (posição absoluta) de `_item.html:27-28` escapam do recorte porque `#painel-municipio` não é `relative`; o documento ganha ~18.000 px de rolagem vazia (21.276 px em 375). O mapa 3 tem `relative` no mesmo elemento e não sofre | 2 | `apontamentos/mapa.html:32` x `itaipu/mapa.html:31`; `01-prancha-apontamentos-1280-curitiba.png` (1280 x 19606) |
| **Alta** | **Falha ao carregar a malha (GeoJSON) deixa uma caixa cinza vazia, sem mensagem, nos três.** `Promise.all` rejeita, o mapa nunca é criado, erro "Failed to fetch" sem tratamento. Mesma falha copiada três vezes | 1, 2, 3 | `mapa.js:600`, `apontamentos.js:136`, `itaipu.js:157`; `01-erro-malha-*.png` |
| Média | **Em tela cheia, o clique dos mapas 2 e 3 abre o painel fora da tela.** O painel fica fora do elemento em tela cheia; o usuário só vê a dica. Também não há legenda em tela cheia. No mapa 1, painel e legenda estão dentro do mapa e funcionam | 2, 3 | `01-telacheia-apontamentos.png`; `t4` (`painelDentroDaTelaCheia: false`) |
| Média | **"Ver em lista" do cabeçalho fica velho.** Mapa 1: depois de filtrar via htmx, o botão continua `/obras/` (só o rodapé é trocado por OOB). Mapas 2 e 3: o botão não acompanha o clique (só o link de dentro do painel leva o município) | 1, 2, 3 | `obras/mapa.html:13` x `_mapa_resultados.html:13-18`; `t3` ("verLista depois") |
| Média | **No celular, o painel dos mapas 2 e 3 abre abaixo da dobra.** Em 375 px o painel começa em y=998 (mapa 2) e y=1058 (mapa 3), com viewport de 812; nada rola até ele nem avisa | 2, 3 | `t5-toque.mjs`; `01-toque-apontamentos.png` |
| Média | **Mapa 2 perde o município ao trocar de filtro depois de um clique.** Clique em Curitiba → chip "TCU" → URL `/apontamentos/?fonte=tcu`, sem painel. O mapa 3 mantém (`manterMunicipioNosFiltros`, `itaipu.js:97-112`). O comentário do mapa 2 diz "Mantém o município aberto" (`apontamentos/_filtros.html:1`), mas isso só vale para o município que veio na URL da carga | 2 | `t7.mjs` |
| Média | **Estado vazio fraco nos mapas 2 e 3.** Filtro sem resultado: só "0 apontamentos em 0 municípios." / "R$ 0 em 0 convênios…" e um mapa vazio, enquanto o painel continua pedindo "Clique num círculo do mapa…". O mapa 1 diz "Nenhuma obra com estes filtros." no painel do mapa, na legenda, no ranking e no aria-live. O `itaipu/_vazio.html` existe, mas o mapa não o usa | 2, 3 | `01-vazio-*.png` |
| Média | **Município sem itens: três comportamentos.** Mapa 1 `?categoria=parada&municipio=4100103`: "Abatiá · Filtrado · Nenhuma obra com estes filtros". Mapa 2 `?municipio=4100103`: ignorado em silêncio (o painel só abre se houver círculo, `apontamentos.js:156`). Mapa 3: abre o painel com "R$ 0 em 0 convênios e R$ 0 em 0 patrocínios. Nenhum…" (`itaipu.js:174`) | 1, 2, 3 | `01-zero-*.png` |
| Baixa | Créditos do mapa: o 1 recolhe no botão "i" (`mapa.js:625`); o 2 e o 3 ficam abertos e cobrem a faixa de baixo (321 x 37–54 px em 375 px). No 3 em 1280 px, o texto passa por baixo do botão de tela cheia. Também entram na ordem do Tab (3 links) | 2, 3 | `t1.json`; `01-prancha-itaipu-1280-curitiba.png` |
| Baixa | No enquadramento inicial do mapa 1, o polígono de Curitiba (município com mais obras) fica todo sob o grupo "81": não dá para passar o mouse nem clicar nele sem aproximar; o ranking lateral é o caminho | 1 | `t3` ("pixel falhou" no zoom 5,8) |
| Baixa | Textos fixos falam em mouse no celular: subtítulo e rodapé do ranking do mapa 1 ("Passe o mouse…"), mas o painel do mapa se adapta ("Toque…", `mapa.js:348`) | 1 | `obras/mapa.html:10`, `_mapa_lateral.html:11`; `01-prancha-obras-375-inicial.png` |
| Baixa | O balão de obra do mapa 1 não fecha com Esc (testado) | 1 | `t8.mjs` |
| Baixa | Depois de um clique no mapa 1, a URL leva todos os campos vazios (`?categoria=&regiao=&municipio=4106902&tipo=&q=…`) | 1 | `t3` |
| Baixa | Mapa 3 em 375 px: o toque no ponto em que `queryRenderedFeatures` dava Curitiba abriu **Pinhais** (círculos vizinhos sobrepostos). A causa exata não foi verificada | 3 | `t5-toque.mjs` |

---

## 3. Matriz

Larguras medidas com viewport de 900 px de altura. "Ao lado" = painel à direita do mapa.

### 3.1 Moldura e layout
| | Mapa 1 · obras | Mapa 2 · apontamentos | Mapa 3 · Itaipu |
|---|---|---|---|
| Grade | `xl:grid-cols-[minmax(0,1fr)_20rem]` (`obras/mapa.html:18`) | `…_26rem]` (`apontamentos/mapa.html:17`) | `…_28rem]` (`itaipu/mapa.html:21`) |
| Largura do mapa em 1280 / 1440 / 1920 | 614 / 774 / 1190 px | 518 / 678 / 1094 px | 486 / 646 / 1062 px |
| < 1280 px | empilha; mapa 341 px em 375 | idem | idem |
| Altura | `max(34rem, 100dvh − 15rem)` = 660 px, classe comum `.fiscal-mapa` (`assets/app.css:68-72`) | idem | idem |
| Posição do mapa na página (y em 1280) | 760 px (filtros + 4 KPIs + aviso de gastos acima) | 311 px | 505 px |
| Painel lateral fixo ao rolar | não | `xl:sticky xl:top-20` | `xl:sticky xl:top-20` |

**Marcação: diverge sem motivo.** Três larguras de painel para o mesmo padrão de grade; o mapa 3 fica com 486 px em 1280. A altura do mapa e a moldura (`rounded-box border`) são **iguais**.

### 3.2 Cabeçalho e título
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Sobretítulo | "Obras federais no Paraná" | "Tribunais de contas · Paraná" | "Itaipu Binacional · Paraná" |
| h1 | "Onde há obras paradas ou atrasadas" | "Apontamentos que podem virar pedido de informação" | "Onde a Itaipu aplicou o dinheiro dos convênios no Paraná" |
| Subtítulo | explica e instrui "Passe o mouse… clique para ver só ele" | instrui "Clique num município…" | explica o círculo e instrui "Clique…"; `max-w-3xl` só aqui |
| Ações | Modo apresentação (≥ lg) + Ver em lista | Ver em lista | Painel + Ver em lista |

Fonte: `obras/mapa.html:8-14`, `apontamentos/mapa.html:8-11`, `itaipu/mapa.html:8-14`. **Marcação: igual** na estrutura (bloco `page_header` de `templates/base.html:58-67`); o conteúdo **diverge porque os dados pedem**. O `max-w-3xl` extra do mapa 3 diverge sem motivo (o base já limita a `max-w-3xl`, `base.html:60`).

### 3.3 Filtros
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Quais | Situação, Região, Município, Quem executa + "Mais filtros" (Pesquisar e outros) | Tribunal (Todos / TCE-PR / TCU) + "Só os que citam a Itaipu" | Tipo (Convênios e patrocínios / Só convênios / Só patrocínios) + destino (4 chips) + Ano (select) + Pesquisar |
| Forma | formulário em cartão com selects | chips-link | chips-link + formulário |
| Como aplica | htmx `hx-get`, troca `#mapa-resultados` + OOB, `hx-push-url` (`_filtros.html:3-4`) | recarga da página (links `{% querystring %}`, `_filtros.html:4-9`) | recarga: chips são links; Ano faz `onchange="this.form.submit()"`; texto pede o botão "Filtrar" (`itaipu/_filtros.html:19,30`) |
| Filtros ativos | chips "Filtros: …" (`_filtros_ativos.html`) | o próprio estado do chip | idem |
| Limpar | "Limpar filtros" sempre | não há | "Limpar filtros" só com GET; `href="?"` também tira o município aberto |
| Município aberto | é um filtro | mantido só se veio na URL da carga (ver achado) | mantido também depois do clique (`itaipu.js:97-112`) |

**Marcação: diverge porque os dados pedem** quanto ao conjunto de filtros (1 tem muitos campos; 2 e 3, poucos valores). **Diverge sem motivo** quanto ao mecanismo (htmx x recarga), ao "Limpar filtros" e à manutenção do município.

### 3.4 Resumo / contagem
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| 4 KPIs (paradas, atrasadas, sem início, valor previsto, "308 obras mostradas") + aviso de cobertura de gastos (`_mapa_resultados.html:4-10`); "Paraná · 306 obras no mapa, em 159 municípios" no painel do mapa | frase: "465 apontamentos (192 do TCE-PR, 273 do TCU) em 174 municípios; 57 citam a Itaipu." + "N sem município reconhecido" (`apontamentos/_resumo.html`) | frase: "R$ 3,6 bi em 261 convênios com município do PR no mapa." + links para os outros destinos (`itaipu/mapa.html:17-20`) |

**Marcação: diverge porque os dados pedem** (valores e unidades diferentes). A forma (KPI x frase) é escolha; não há motivo de dado para o 1 ter cartões e os outros não.

### 3.5 Controles do mapa e posição
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Zoom | inferior direito (`mapa.js:621`) | superior direito (`apontamentos.js:144`) | superior direito (`itaipu.js:165`) |
| Enquadrar | sim, junto do zoom (`mapa.js:439-448,620`) | não | não |
| Tela cheia | inferior direito | inferior direito | inferior direito |
| Escala | sim, inferior esquerdo, métrica (`mapa.js:622`) | não | não |
| Créditos | compactos, recolhidos após `idle` (`mapa.js:623-625`); "Malha municipal: IBGE" | compactos e abertos; "Dados: TCE-PR (PIT) e TCU" | compactos e abertos; "Dados: relatórios mensais da Itaipu Binacional" |
| Painel no mapa | painel do município (sup. esq.) e legenda (sup. dir.) | — | — |
| Tamanho dos botões | 32 px; 44 px com `pointer: coarse` (CSS comum, `app.css:222-224`) | idem | idem |
| Gestos cooperativos | sim; desligam em tela cheia e no modo apresentação (`mapa.js:553-556`) | sim; desligam em tela cheia (medido) | idem |
| maxZoom | 18 | 14 | 14 |

**Marcação: diverge sem motivo** (posição do zoom, escala, créditos). O mapa 1 põe o zoom embaixo porque os cantos de cima têm painel e legenda (`mapa.js:616`); nos mapas 2 e 3 os cantos de cima estão livres, e isso explica a escolha, mas não exige a diferença. maxZoom 18 x 14: **diverge porque os dados pedem** (obras pontuais com espiral de perto x sede do município).

### 3.6 Legenda
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| Dentro, superior direito, `<details>` aberto ≥ 40rem e fechado no celular (`mapa.js:381-382`); situações clicáveis para ocultar (com contagem), "Local aproximado", seletor "Nº de obras / Valor previsto" e escala de faixas do coroplético (0, 1, 2–3, 4+) | Fora, abaixo do mapa: 3 amostras de cor (Só TCE-PR, Só TCU, Os dois) + texto sobre tamanho e sede (`apontamentos/mapa.html:22-27`) | Não há legenda; parágrafo abaixo do mapa (`itaipu/mapa.html:26`) |
| Escala de tamanho: não (grupos com 3 tamanhos, `mapa.js:277`) | não, só texto; número no círculo | não; sem número |

**Marcação: diverge porque os dados pedem** no conteúdo (coroplético + categorias x 3 cores x 1 cor). **Diverge sem motivo** no lugar (dentro x fora), na ausência de legenda no 3 e na falta de escala de tamanho nos dois mapas de círculos.

### 3.7 Dica (passar o mouse / toque / teclado)
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Mouse sobre município | painel do mapa: nome, nº de obras, valor, barra por situação, contagens, "Clique para ver só este município" (`mapa.js:351-363`) | popup: "Curitiba: 91 apontamentos" | popup: "Curitiba: R$ 10,2 mi em 2 convênios e 21 patrocínios" |
| Mouse sobre ponto/grupo | obra: popup "Parada · local aproximado / Clique para ver o resumo" (`mapa.js:503-505`); grupo: painel "N obras próximas" | — | — |
| Toque | 1º toque mostra os números e um botão "Ver só este município"; 2º toque filtra (`mapa.js:534`, `361`) | o toque abre o painel; a dica aparece e fica presa | idem |
| Teclado | foco num item do ranking mostra o município no painel do mapa (`mapa.js:541-547`); grupos são botões focáveis com `aria-label` | nenhum | nenhum |

Capturas: `01-dica-obras.png`, `01-dica-apontamentos.png`, `01-dica-itaipu.png`, `01-toque-*.png`. **Marcação: diverge sem motivo.** O desenho do mapa 1 (painel fixo + toque em dois passos + teclado pelo ranking) serve aos três; o conteúdo da dica **diverge porque os dados pedem**.

### 3.8 Clique
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| Município: filtra (troca o select `municipio` e dispara `change`, `mapa.js:464-469`), enquadra o município, painel com selo "Filtrado" e botão "Voltar ao Paraná". Obra: balão com resumo carregado do servidor (`mapa.js:475-483`). Grupo: aproxima | Círculo: carrega `/apontamentos/municipio/<cod>/` no painel lateral; contorno escuro de seleção; sem zoom | Círculo: carrega `/itaipu/municipio/<cod>/`; contorno âmbar; sem zoom |

**Marcação: diverge porque os dados pedem** em parte: no 1 o município é um recorte de milhares de pontos; nos 2 e 3 o município é a unidade de detalhe. Mudar isso é decisão do usuário. Opções: (a) manter como está; (b) nos mapas 2 e 3, abrir o painel **e** enquadrar o município, como o 1; (c) no mapa 1, primeiro clique mostra o painel e o filtro vai num botão, como já é no toque.

### 3.9 Painel lateral
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Largura | 320 px (≥1280); largura total abaixo | 416 px; total abaixo | 448 px; total abaixo |
| Conteúdo | ranking "Municípios com mais obras mostradas" + "Como cada obra é classificada" (o detalhe do município fica no painel **dentro** do mapa) | estado inicial "Clique num círculo…"; depois município, "Ver em lista", itens; + cartão "Como ler" | idem, sem cartão extra; destaque das obras paralisadas do TCE-PR que citam a Itaipu (`itaipu/_municipio.html:9-15`); corta em 30 itens |
| Rolagem | página | interna `max-h-[calc(100dvh-8rem)]`, mas vaza (achado da página de 19.606 px) | interna `max-h-[min(calc(100dvh-8rem),48rem)]` + `relative` |
| Como fecha | "Voltar ao Paraná" ou "Limpar filtros" | não fecha; outro clique troca | idem |
| Carregando / erro | — | "Carregando Curitiba…" / "Não foi possível carregar Curitiba. Veja na lista." (link relativo `lista/?municipio=`) | idem, link absoluto `dados.url_lista` |

Capturas: `01-prancha-*-1280-curitiba.png`, `01-erro-painel-apontamentos.png`, `01-erro-painel-itaipu.png`. **Marcação: diverge sem motivo** (larguras, rolagem, ausência de fechar). O papel do painel (ranking x detalhe) **diverge porque os dados pedem**.

### 3.10 Rodapé (abaixo do mapa)
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| Texto sobre grupos, anel, espiral e miolo branco + "N obras não aparecem no mapa… estão na lista" (`_mapa_rodape.html`) | legenda + datas de coleta TCE-PR e TCU (`_coletas.html`) | parágrafo explicativo + data da coleta dos PDFs + avisos (`_coleta.html`) |

**Marcação: diverge porque os dados pedem** no conteúdo. A data de atualização fica na barra superior no 1 (`base.html:54`) e no rodapé nos 2 e 3: diverge sem motivo.

### 3.11 "Ver em lista"
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Existe | cabeçalho + link "lista" no rodapé | cabeçalho + link no painel | cabeçalho + link no painel + "Ver os N na lista" (>30) |
| Leva os filtros | sim na carga (`url_lista`, `obras/views.py:112`); **não se atualiza** depois do htmx | cabeçalho leva `request.GET` da carga; não acompanha o clique. Painel: **quebrado** (`4.106.902`) | cabeçalho idem; painel correto (`{% querystring %}`) |

**Marcação: diverge sem motivo**, e os três têm defeito.

### 3.12 URL e estado
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| O que vai para a URL | todos os campos do filtro (vazios inclusive), `pushState` do htmx | `municipio` por `replaceState` (`apontamentos.js:84-86`); filtros por navegação | idem (`itaipu.js:91-93`) |
| Recarregar | restaura filtro e enquadramento (zoom 10,18 em Curitiba) | reabre o painel (zoom inicial, sem enquadrar) | idem |
| Voltar | volta ao filtro anterior, mas o **mapa morre** (achado) | sai da página (o clique não cria entrada) | idem |
| Ocultar situação / métrica da legenda | não vai para a URL | — | — |

**Marcação: diverge sem motivo.** O que a URL guarda e se o clique cria entrada no histórico é decisão do usuário. Opções: (a) `pushState` no clique dos três, com Voltar fechando o painel; (b) `replaceState` nos três, inclusive no 1; (c) manter o 1 com push e corrigir a restauração.

### 3.13 Teclado
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| Canvas focável (`tabindex=0`, `aria-label="Mapa"`, do MapLibre); setas movem e `=` aproxima (medido). Tab passa por 13 botões de grupo, legenda (summary, situações, métrica), créditos, zoom, enquadrar, tela cheia, e depois pelos 10 links do ranking. Rotação no teclado desligada (`mapa.js:613`) | canvas focável; setas e `=` funcionam; Tab: zoom, créditos (3 links), tela cheia; **nenhum município alcançável** | idem |

**Marcação: diverge sem motivo.**

### 3.14 Toque (375 x 812, `hasTouch`, `isMobile`)
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| `(hover: none)` detectado; 1º toque mostra os números + botão "Ver só este município", 2º filtra (testado em zoom 9: no zoom inicial Curitiba fica sob um grupo) | toque abre o painel abaixo da dobra (y=998); dica presa | toque abriu Pinhais em vez de Curitiba; painel abaixo da dobra (y=1058); dica presa |

Capturas: `01-toque-*.png`. **Marcação: diverge sem motivo.**

### 3.15 Tela cheia
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| Painel e legenda vão junto (estão dentro do mapa); clique filtra normalmente; gestos cooperativos desligam (`mapa.js:550`) | painel e legenda ficam de fora; o clique muda o painel invisível | idem; não há legenda nenhuma |

Capturas: `01-telacheia-*.png`. **Marcação: diverge sem motivo** (consequência do painel fora do mapa).

### 3.16 Modo apresentação
Só no mapa 1: botão a partir de lg, esconde o menu lateral e põe o logotipo na barra (`mapa.js:648-659`, `app.css:235-239`). Nos mapas 2 e 3, não existe. **Marcação: diverge sem motivo** (a spec da Itaipu cita apresentação ao vivo junto com o mapa de obras, `docs/superpowers/specs/2026-12-02-portal-itaipu-design.md:7`).

### 3.17 Anúncio aria-live
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| `#mapa-anuncio`, `sr-only`, frase curta trocada por OOB a cada filtro | `#painel-municipio` inteiro é `aria-live="polite"` | idem |

**Marcação: diverge sem motivo.** O efeito com leitor de tela real: não verificado.

### 3.18 Estado vazio
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Filtro sem resultado | `/?q=zzzzqqq`: KPIs 0, "0 obras no mapa, em 0 municípios", "Nenhuma obra com estes filtros." (legenda, ranking), aria-live "Mostrando 0 obras" | `/apontamentos/?fonte=tcu&itaipu=1`: "0 apontamentos em 0 municípios.", mapa vazio, painel "Clique num círculo…" (o caso de `00-preparo.md`, `?fonte=tcu&municipio=4100103`, **não** é vazio: mostra 79 municípios e ignora Abatiá) | `/itaipu/mapa/?q=zzzzqqq`: "R$ 0 em 0 convênios…", mapa vazio, painel "Clique num círculo…" |
| Município com zero | painel "Abatiá · Filtrado · Nenhuma obra com estes filtros" | URL ignorada em silêncio | painel aberto com "R$ 0 em 0…" |

Capturas: `01-vazio-*.png`, `01-zero-*.png`. **Marcação: diverge sem motivo.**

### 3.19 Carregando
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| Carga inicial: caixa cinza vazia, sem texto nem `aria-busy`, até chegarem malha e fundo (prazo do fundo: 6 s, `mapa.js:152`). Filtro: véu "Atualizando…" sobre o mapa (`.fiscal-mapa.htmx-request::after`, `app.css:75-85`) e opacidade 60% nos KPIs | Carga: igual. Painel: "Carregando Curitiba…" | idem |

Capturas: `01-carregando-*.png`, `01-carregando-filtro-obras.png`. **Marcação: igual** na carga inicial (igualmente sem aviso); o restante **diverge porque o mecanismo difere** (htmx x fetch do painel).

### 3.20 Erro
| Caso | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Malha bloqueada (`page.route` → abort) | caixa vazia, sem mensagem, "Failed to fetch" | idem | idem |
| Fundo OpenFreeMap bloqueado | fundo liso `#eef1f4` (`estiloOffline`), camadas próprias desenhadas | idem; tira os números dos círculos (sem glifos, `apontamentos.js:152-154`) | idem |
| Painel / resumo bloqueado | balão: "Não foi possível carregar o resumo. Clique na obra de novo." (`mapa.js:482`; não reproduzido no teste) | "Não foi possível carregar Curitiba. Veja na lista." | idem |

Capturas: `01-erro-malha-*.png`, `01-erro-fundo-*.png`, `01-erro-painel-{apontamentos,itaipu}.png`. **Marcação: igual** (o mesmo código copiado, inclusive a falha sem tratamento da malha).

### 3.21 Estilo base, LIMITES_PR, maxBounds e constantes
| Constante | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| `ESTILO_FUNDO` (OpenFreeMap positron) | `mapa.js:7` | `apontamentos.js:6` | `itaipu.js:6` |
| `LIMITES_PR = [[-54.62,-26.72],[-48.02,-22.52]]` | `:8` | `:7` | `:7` |
| `PT` (traduções) | `:24-32`, com `ResetBearing` a mais | `:8-15` | `:8-15` |
| `cor()` oklch → rgb | `:63-71` (reserva fixa `#94a3b8`) | `:18-26` (reserva por parâmetro) | `:18-26` |
| `estiloOffline` / `estiloFundo` (filtro `shield\|airport\|label_state`, prazo 6 s) | `:145-165` | `:28-46` | `:28-46` |
| `maxBounds [[-62,-33],[-40,-16]]`, `minZoom 4.5`, rotação desligada, gestos cooperativos | `:606-613` (maxZoom 18) | `:137-143` (14) | `:158-164` (14) |
| `estiloRecusado` / `style.load` | `:630-639` | `:147-157` | `:168-175` |
| Linha dos municípios | `#cbd5e1`, largura 0,5→1,2 | `#94a3b8`, 0,4, opacidade 0,7 | igual ao 2 |
| `fitBoundsOptions padding` inicial | 24, depois `enquadrar` (56/40/120) | 24 | 24 |

**Marcação: igual por cópia** (devia ser um módulo comum). Malha diferente entre o 1 e os 2/3: diverge sem motivo.

---

## 4. Linhas duplicadas entre os três JS (linha de base "antes")

Método (`dup.py`): normaliza espaços, tira comentários `//` e ignora linhas de 3 caracteres ou menos e fechamentos (`}`, `});`, `try {`…). Compara conjuntos de linhas e blocos de ≥4 linhas consecutivas idênticas.

| Par | Linhas significativas idênticas | Blocos ≥4 linhas | Linhas em blocos |
|---|---|---|---|
| apontamentos.js x itaipu.js | 82 (de 115 e 128) | 11 | **109** (68% das 161 linhas de `apontamentos.js`) |
| mapa.js x apontamentos.js | 42 | 7 | 41 |
| mapa.js x itaipu.js | 43 | 7 | 41 |
| Nas três | **42** | — | — |

Blocos maiores:
- `apontamentos.js:4-47` == `itaipu.js:4-47` (44 linhas: import, `ESTILO_FUNDO`, `LIMITES_PR`, `PT`, `cor`, `estiloOffline`, `estiloFundo`)
- `apontamentos.js:133-145` == `itaipu.js:154-166` (13 linhas: criação do mapa e controles)
- `apontamentos.js:70-78` == `itaipu.js:76-84` (9 linhas: `abrirPainel`, fetch e corrida de cliques)
- `mapa.js:158-166` == `apontamentos.js:39-47` == `itaipu.js:39-47` (9 linhas: `estiloFundo`)
- `mapa.js:66-72`, `144-150`, `152-156`, `29-33`, `609-612`, `630-633` repetidos nos dois outros (cor, estilo, PT, opções do mapa, `estiloRecusado`)

As 42 linhas comuns aos três são: import do MapLibre, `ESTILO_FUNDO`, `LIMITES_PR`, as 4 linhas de `PT` sobre gestos e zoom, o corpo de `cor()`, `estiloOffline`, `estiloFundo`, as opções `container/bounds`, `dragRotate/…/cooperativeGestures`, `attributionControl/locale`, `FullscreenControl`, `touchZoomRotate.disableRotation`, o par `estiloRecusado`/`style.load`.

---

## 5. O que não foi verificado

- Leitor de tela real (VoiceOver/NVDA): o efeito do `aria-live` no painel inteiro é inferido do DOM.
- Celular físico: o toque foi emulado (`hasTouch`, `isMobile`); gestos de dois dedos e pinça não foram testados.
- Balão do mapa 1 com o resumo bloqueado: o clique do teste não abriu o balão (ponto coberto); a mensagem de erro vem do código (`mapa.js:482`), não da tela.
- Causa de o toque no mapa 3 ter aberto Pinhais e não Curitiba.
- Tela cheia em navegador com interface (o headless aceitou `requestFullscreen`; `fullscreenElement` confirmou).
- Modo apresentação: só a presença do botão e o CSS; não alternei o modo na tela.
- Nada foi comparado com o mapa em produção no VPS; só com os servidores locais 8010 e 8011.

## 6. Capturas (`docs/ui/capturas/`)

- Prancha: `01-prancha-{obras,apontamentos,itaipu}-{1280,375}-{inicial,curitiba}.png` (página inteira; 375 px com toque emulado e DPR 2). A de apontamentos 1280 Curitiba tem 1280 x 19606 px, o que é o próprio defeito da rolagem.
- Interação: `01-dica-*.png`, `01-clique-*.png`, `01-balao-obras.png`, `01-toque-*.png`, `01-telacheia-*.png`, `01-voltar-obras.png`.
- Estados: `01-vazio-*.png`, `01-zero-*.png`, `01-carregando-*.png`, `01-carregando-filtro-obras.png`, `01-erro-malha-*.png`, `01-erro-fundo-*.png`, `01-erro-painel-{apontamentos,itaipu}.png`.

## 7. O que mudaria a conclusão

Se o usuário decidir que os mapas 2 e 3 **devem** filtrar no clique como o 1, ou que o 1 deve abrir painel como os 2 e 3, várias divergências marcadas "sem motivo" (painel, URL, tela cheia, toque) passam a ter uma única solução de layout. Até lá, o que é seguro unificar sem mudar comportamento é: o módulo comum do JS (seção 4), a posição dos controles, os créditos recolhidos, a largura do painel, o tratamento de erro da malha e o estado vazio.
