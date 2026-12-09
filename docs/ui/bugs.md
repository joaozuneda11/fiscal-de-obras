# Bugs priorizados (F2)

Consolidação dos achados de quebra das quatro frentes da F1, sem repetição. A fonte de cada item é o relatório indicado (01 inventário, 02 bugs, 03 visual, 04 cartografia), que tem os passos, as medidas e as capturas. O orquestrador conferiu no código ou na tela os itens marcados com ✔.

**Prioridade:** P0 bloqueia o uso · P1 atrapalha uma tarefa comum · P2 atrapalha um caso de borda ou uma parte do público · P3 acabamento.
**Tipo:** *conserto*, quando corrige sem mudar o comportamento pretendido e pode entrar direto na F3, em commit próprio e com teste. *decisão Dn*, quando o conserto depende de uma decisão do usuário (ver `DESIGN.md`, "Decisões para o usuário").

Todos reproduzem igual no DEBUG (8010) e na produção (8011), exceto onde está indicado. Nas 112 cargas não apareceu nenhum erro de console, nenhum 4xx/5xx de página e nenhum estático ausente. Os 395 links internos respondem 200 (02, "Verificado e sem problema").

## P0 — bloqueia

| # | Bug | Onde | Causa provável | Tipo | Fonte |
|---|---|---|---|---|---|
| 1 | **Voltar do navegador deixa o mapa de obras morto.** O canvas fica em branco, os grupos param de responder e, daí em diante, os filtros mudam os indicadores mas não o mapa. Cada restauração gera 5.772 erros do Alpine e duplica as opções das caixas (400 → 800 `li`) | `/` | o htmx guarda e restaura o `<body>` inteiro (`hx-push-url`, `obras/templates/obras/_filtros.html:4`); a instância do MapLibre continua presa ao nó antigo (`mapa.js:34`) e `iniciar()` não roda de novo (`mapa.js:599`); a cópia leva os clones do `x-for` (`templates/cotton/campo_select.html:34-41`) | conserto (recriar o mapa e os componentes na restauração, ou tirar o mapa da cópia do histórico); o que o Voltar faz depende de **D4** | 01 §2, 02 #1 e #15 |
| 2 | **Voltar a uma URL filtrada pode mostrar só o fragmento htmx**, sem CSS, sem menu e sem filtros | `/`, `/obras/` | a mesma URL devolve a página inteira ou o parcial conforme `HX-Request` (`obras/views.py:96`, `:114`, `:156`), sem `Vary: HX-Request` ✔ (`curl -I` mostra só `Vary: Cookie`); a view não trata `HX-History-Restore-Request` | conserto | 02 #2 |
| 3 | **A página rola de lado em 375 px.** O detalhe de obra com empenhos chega a 658–685 px ✔ e o Sobre os dados a 412 px ✔. O detalhe também transborda no zoom de 200 % | `/obras/<id>/` com gastos, `/sobre-os-dados/` | grade sem coluna que encolha (`obras/templates/obras/detalhe.html:22`, `obras/templates/obras/sobre.html:7`) e `min-w-[40rem]` na tabela de empenhos (`obras/templates/obras/_gastos.html:25`) | conserto | 03 B1, 02 #16 |

## P1 — atrapalha tarefa comum

| # | Bug | Onde | Causa provável | Tipo | Fonte |
|---|---|---|---|---|---|
| 4 | **"Ver em lista" do painel de apontamentos ignora o município.** O link sai como `?municipio=4.106.902` ✔ e a lista mostra os 465 apontamentos em vez dos 91 de Curitiba | `/apontamentos/` | `{{ municipio.pk }}` sem `unlocalize` com `USE_THOUSAND_SEPARATOR` (`apontamentos/templates/apontamentos/_municipio.html:5`) | conserto | 01, 02 #3 |
| 5 | **Página de ~19.600 px com um município aberto** no mapa de apontamentos; o cabeçalho some | `/apontamentos/` | `#painel-municipio` sem `relative` ✔ (`apontamentos/templates/apontamentos/mapa.html:32`; o da Itaipu tem, `:31`) | conserto | 01, 03 A1 |
| 6 | **A falha ao carregar a malha deixa uma caixa cinza, sem mensagem**, nos três mapas | os 3 mapas | `Promise.all` rejeita sem tratamento (`mapa.js:600`, `apontamentos.js:136`, `itaipu.js:157`) | conserto | 01 §3.20 |
| 7 | **Um erro do servidor ao filtrar passa em silêncio.** A caixa mostra o filtro novo e a tela continua no antigo. Uma resposta vazia remove o contêiner, e nenhum filtro funciona depois disso | `/`, `/obras/` | nenhum ouvinte de `htmx:responseError` ou `sendError`; `outerHTML` no próprio alvo (`_filtros.html:4`, `templates/base.html:11`) | conserto | 02 #10, 03 A7 |
| 8 | **Os botões "Ver em lista", "Ver no mapa" e "Painel" não acompanham o filtro nem o município** escolhidos depois da carga | `/`, `/obras/`, `/apontamentos/`, `/itaipu/mapa/` | renderizados uma vez no bloco `actions` (`obras/templates/obras/mapa.html:13`, `lista.html:5`); sem troca OOB nem atualização no JS | conserto | 01 §3.11, 02 #4 |
| 9 | **Apontamentos perde o município aberto ao trocar de filtro**, embora o comentário do template diga que o mantém | `/apontamentos/` | os links de filtro são montados na carga; falta o equivalente de `manterMunicipioNosFiltros` (`itaipu.js:97-112`) | conserto | 01, 02 #5 |
| 10 | **Em tela cheia, o clique abre o painel fora da tela**, e a legenda também fica de fora | `/apontamentos/`, `/itaipu/mapa/` | `FullscreenControl` sem `container` (`apontamentos.js:145`, `itaipu.js:166`) | conserto (a moldura comum entra inteira em tela cheia) | 01 §3.15, 02 #11 |
| 11 | **No celular, o painel abre abaixo da dobra** (y=878 e y=938 numa tela de 812), e a dica fica presa | `/apontamentos/`, `/itaipu/mapa/` em < 1280 px | o painel vem depois do mapa na coluna única; `scrollTop = 0` rola o painel por dentro, não a página (`apontamentos.js:75-76`, `itaipu.js:81-82`) | **decisão D6** | 01, 02 #6 |
| 12 | **Pelo teclado não se chega a nenhum município** nos mapas de círculos | `/apontamentos/`, `/itaipu/mapa/` | os círculos só respondem a `click` (`apontamentos.js:124-127`, `itaipu.js:145-148`) | **decisão D1/D5** (ranking ou caixa de município) | 01 §3.13, 02 #8 |
| 13 | **O maior município é quase inclicável.** Só 19 % (1280) e 7 % (375) do círculo de Curitiba abrem Curitiba; o centro do círculo de Foz abre Santa Terezinha de Itaipu | `/apontamentos/`, `/itaipu/mapa/` | raio fixo em px, sem zoom; os pequenos ficam por cima (`apontamentos.js:99-102`, `itaipu.js:125-129`) | **decisão D7** (escala de tamanho) | 02 #12, 04 #1 |
| 14 | **A área dos círculos não é proporcional ao valor, embora a página diga que é.** Curitiba tem 13,8 vezes a área de um município com 1 apontamento; Foz tem 21,9 vezes a área do menor da Itaipu, com valor 3.370 vezes maior ✔ | `/apontamentos/`, `/itaipu/mapa/` | `interpolate` linear sobre `sqrt` a partir de 7 e 6 px (`apontamentos.js:102`, `itaipu.js:128-129`); texto em `itaipu/templates/itaipu/mapa.html:26` | **decisão D7** | 04 #2 |
| 15 | **O foco do teclado vai para o `body`** depois de paginar, ordenar, mudar as linhas por página e clicar em "Voltar ao Paraná" | `/obras/`, `/` | troca `outerHTML` sem `id` estável (`_lista_resultados.html:3`); painel reescrito por `innerHTML` (`mapa.js:331`, `:345`) | conserto | 02 #7 |
| 16 | **Contraste abaixo do mínimo:** títulos de grupo do menu a 2,63:1 (todas as páginas); selo TCE-PR a 3,19:1; números brancos sobre o laranja do TCE-PR no mapa a 2,75:1; placeholder da busca da Itaipu a 2,6:1; link dos créditos sem sublinhado (`link-in-text-block`) | todas as páginas | `text-ink-400` no kit (`navlist/group.html:37`, usado em `templates/base.html:39`); `--color-fonte-tcepr: amber-600` (`assets/app.css:47`); `apontamentos.js:111-112`; `itaipu/_filtros.html:27` | conserto (menu, placeholder, créditos); a cor do TCE-PR depende de **D8** | 03 A2–A3, 04 #8 |
| 17 | **O anel de foco do kit tem cerca de 1,9:1**, há dois estilos de foco, e o foco some sob a barra fixa ao voltar com Shift+Tab (WCAG 2.4.11) | todas as páginas | anel do kit a 30 %; falta `scroll-padding-top` | conserto | 03 A4 |
| 18 | **Parada e atrasada ficam iguais nos anéis dos grupos** sob deuteranopia, protanopia e acromatopsia; o mapa inicial só mostra essas duas situações | `/` | `conic-gradient` só por cor (`mapa.js:259-269`) | conserto (separador ou segunda codificação; as opções estão em 04 §10.1) | 04 #4 |

## P2 — caso de borda, ou parte do público

| # | Bug | Onde | Causa provável | Tipo | Fonte |
|---|---|---|---|---|---|
| 19 | **O painel do mapa de obras pisca** quando o mouse para logo abaixo dele (12 trocas em 6 px) | `/`, ≥ 768 px | `mouseleave` do canvas, depois `focar(null)`, e o painel encolhe (`mapa.js:510-521`) | conserto (some com a moldura comum se a prévia sair do caminho do cursor) | 02 #13 |
| 20 | **Produção: 404 e 500 com a página padrão do Django**, em inglês, sem menu | 8011 | faltam `templates/404.html` e `templates/500.html` | conserto | 02 #14 |
| 21 | **O painel do mapa de obras conta 10 obras onde os indicadores contam 11** (obra ligada a mais de um município) | `/` | o filtro usa a relação M2M (`obras/filtros.py:88-89`) e a contagem agrupa pelo município principal (`obras/mapa.py:41-46`) | **decisão D9** | 02 #9 |
| 22 | **Estados vazios e município zerado se comportam de três jeitos.** Apontamentos ignora `?municipio=` sem círculo; a Itaipu abre "R$ 0", ou mostra erro para um código inexistente; os mapas 2 e 3 continuam pedindo "Clique num círculo" sem círculos; a lista de apontamentos com código inexistente perde o título | `/apontamentos/`, `/itaipu/mapa/`, `/` | `apontamentos.js:156`, `itaipu.js:174`, `itaipu.js:85`, `apontamentos/views.py:16`, `mapa.js:345-348`, `itaipu/templates/itaipu/mapa.html:32` | conserto (estado vazio padronizado na moldura) | 01 §3.18, 02 #17–18, 03 A8 |
| 23 | **O `aria-live` cobre o painel inteiro:** o leitor de tela recebe 91 itens a cada clique (não verificado com leitor real) | `/apontamentos/`, `/itaipu/mapa/` | `aria-live="polite"` em `#painel-municipio` (`apontamentos/mapa.html:32`, `itaipu/mapa.html:31`) | conserto (frase curta, como `_mapa_anuncio.html`) | 01 H8, 03 A12 |
| 24 | **Na lista de obras em 375 px, a coluna Situação fica fora da tela** | `/obras/` | tabela larga sem forma empilhada | conserto | 03 A5 |
| 25 | **Os KPIs cortam a ressalva com reticências** | `/`, `/itaipu/`, detalhe de instrumento | `truncate` em `templates/cotton/kpi.html` | conserto | 03 A6 |
| 26 | **"Ver ressalva" só existe no `title`** e a coluna de contagem não tem cabeçalho visível | `/itaipu/` | `painel.html`, `_tabela_maiores.html` | conserto | 03 A13 |
| 27 | **O texto pede "Passe o mouse" numa tela de toque** | `/` | `obras/mapa.html:10`, `_mapa_lateral.html:11` | conserto | 01, 03 A11 |
| 28 | **No coroplético, as classes "0" e "1" mal se distinguem** (1,14:1), e "sem dado" usa a cor do zero: 21 municípios com obra aparecem como 0 no modo valor | `/` | `mapa.js:16-17`, `:185-187`; `obras/mapa.py:52` (`int(v or 0)`) | conserto (classe própria para "sem dado"); os cortes dependem de **D7** | 04 #5 |
| 29 | **A seleção em âmbar da Itaipu fica com 1,93:1**, e o círculo vazado selecionado aparece menos que um não selecionado | `/itaipu/mapa/` | `itaipu.js:132-133` | conserto (seleção comum nos três) | 04 #7 |

## P3 — acabamento

| # | Bug | Onde | Fonte |
|---|---|---|---|
| 30 | Créditos abertos nos mapas 2 e 3: cobrem o pé do mapa no celular, passam por baixo do botão de tela cheia e entram no Tab (o mapa 1 recolhe, `mapa.js:625`) | `/apontamentos/`, `/itaipu/mapa/` | 01, 02 #19 |
| 31 | O balão de obra do mapa 1 não fecha com Esc | `/` | 01 |
| 32 | Depois de um clique no mapa 1, a URL leva todos os campos vazios (`?categoria=&regiao=&…`) | `/` | 01 |
| 33 | `heading-order` na lista da Itaipu (h1 → h3); `aria-label` num `div` sem papel na legenda de apontamentos | `/itaipu/lista/`, `/apontamentos/` | 03 |
| 34 | `reais_curto` com espaço comum: "R$ 4,1 / bi" quebra na linha (`obras/templatetags/obras_formato.py:18,29,30`) | várias | 03 C8 |

## Situação depois da F3 e da F4 (2026-12-09)

Medido no contêiner `fiscal-ui-depois` (8012, `DEBUG=False`, imagem do worktree em `bdce9cc`). "Matriz" é `07-matriz-depois.md` (medidas em `capturas/depois-final/matriz.json`); "verificação" é `capturas/depois-final/resultado.json` (158 combinações, 4 larguras). "Não remedido" quer dizer que a evidência é o teste ou o commit, sem nova medida na F4.

| # | Situação | Commit | Evidência |
|---|---|---|---|
| 1 | resolvido | `ac22321` | matriz 3.12: Voltar depois do filtro mantém Foz e o mapa vivo; 0 erros de console |
| 2 | resolvido | `90e727b` | `curl -D -` em 8012 com `HX-Request`: `Vary: HX-Request` |
| 3 | resolvido | `db45fa7` | verificação: 0 combinações com rolagem lateral (linha de base: 1) |
| 4 | resolvido | `b922a30` | matriz 3.11: `/apontamentos/lista/?municipio=4108304` |
| 5 | resolvido | `0d089e9` | verificação: mapa de apontamentos com Curitiba em 1280 tem 1.180 px de altura (antes 19.606) |
| 6 | resolvido | `347ff78`, `2b085ec`, `9684428`, `7fb171e` | matriz 3.20: véu "Não foi possível carregar o mapa" com link para a lista, nos três |
| 7 | resolvido, não remedido | `b481010` | ouvinte de `htmx:responseError` em `obras/static/obras/js/filtros.js:42` |
| 8 | resolvido | `04189bf`, `18d42ff`, `2b085ec`, `9684428` | matriz 3.11: cabeçalho e painel acompanham município e filtro nos três |
| 9 | resolvido | `2b085ec` | matriz 3.3: `/apontamentos/?fonte=tcu&municipio=4108304` |
| 10 | resolvido | `347ff78`, `2b085ec` | matriz 3.15: a moldura inteira entra em tela cheia, com painel e legenda |
| 11 | resolvido pela D6 (folha) | `347ff78`, `0a7bede` | matriz 3.14: folha de 496 a 812 px numa tela de 812. Resta P6 da matriz (chegar com município aberto) |
| 12 | resolvido (D1/D5) | `2b085ec`, `9684428` | matriz 3.13: Tab chega ao ranking, Enter abre, o foco vai ao painel |
| 13 | **parcial** | `2b085ec`, `56c5ca3` (tolerância de 8 px) | Curitiba: 69 % do círculo abre Curitiba (antes 19 %). Na Itaipu, o centro de Foz ainda abre outro município: pendente P4 da matriz |
| 14 | resolvido (D7) | `2b085ec`, `875a21b` | o tamanho passou a faixas, e o texto diz "o tamanho indica a faixa" (matriz 3.2 e 3.6) |
| 15 | resolvido | `5b5c67f`, `ce8ec3d` | matriz 3.13: foco em `section#painel-municipio` depois de Enter |
| 16 | resolvido | `fa3501d`, `347ff78` (TCE-PR em `teal-700`, `assets/app.css:73`) | verificação: 0 `color-contrast` e 0 `link-in-text-block` nas páginas inteiras |
| 17 | resolvido, não remedido | `cd6bf60` | o axe não mede o anel de foco |
| 18 | resolvido, não remedido | `650d0d3` | separador e selo de paradas; a simulação de daltonismo não foi refeita |
| 19 | resolvido, não remedido | `d8d4173` | a prévia fica no canto superior esquerdo, fora do caminho do cursor (matriz 3.7) |
| 20 | resolvido | `8aa1248` | verificação: `erro-404` e `erro-500` em 4 larguras, status certo, axe 0 (o 500 é a página `server_error` do próprio servidor, servida por interceptação) |
| 21 | resolvido (D9) | `1cb87a1` | o rótulo diz "obras com sede aqui" (matriz 3.7, 3.17) |
| 22 | resolvido, com uma sobra | `6852371`, `39ad00a`, `2b085ec` | matriz 3.18. Sobra P3: `/?municipio=9999999` no mapa de obras não avisa |
| 23 | resolvido | `2b085ec`, `9684428` | matriz 3.17: só `#mapa-anuncio`, com uma frase |
| 24 | resolvido | `8bedbb3` | em 375 px, o cabeçalho "Situação" fica de x=204 a 314 (script `f4/sit375.mjs`) |
| 25 | resolvido | `5fd33c0`, `bdce9cc` | `templates/cotton/kpi.html:5,7`: sem `truncate`, com `text-balance` |
| 26 | **pendente** | — | "ver ressalva" continua só no `title` (`itaipu/templates/itaipu/_tabela_maiores.html:14`) e o cabeçalho da contagem é `sr-only` (`itaipu/templates/itaipu/painel.html:69`). Mostrar a ressalva pede escolher entre texto na linha e um controle que abre (o que um clique faz): decisão do usuário |
| 27 | resolvido | `e893bba` | teste `obras/tests/test_telas.py:180` |
| 28 | resolvido | `f098732` | teste `obras/tests/test_telas.py:465` |
| 29 | resolvido, não remedido | `9684428`, `875a21b` | anel de seleção comum nos três (matriz 3.6, "Município aberto no painel") |
| 30 | resolvido | `2b085ec`, `9684428` | matriz 3.5: créditos compactos e recolhidos nos três |
| 31 | resolvido, não remedido | `593e0ad` | — |
| 32 | resolvido | `b17e8a0` | matriz 3.3: `/?categoria=todas&aberto=4108304`, sem campos vazios |
| 33 | resolvido | `550263f` | verificação: 0 violações moderadas em todas as combinações |
| 34 | resolvido, não remedido | `4863e6d`, `650d0d3` | — |

## Riscos de produção (não observados; mexer depende do OK do usuário, porque é configuração de servidor)

- Os estáticos não têm hash no nome, e o whitenoise serve com `max-age=60`. Depois de um deploy, o navegador pode misturar JS e CSS antigos por até 60 s. O `import` relativo dos módulos ES funciona hoje justamente por não haver manifesto; adotar `ManifestStaticFilesStorage` quebraria esses imports se nada mais mudar (02, "Diferenças DEBUG x produção").
- Nem o gunicorn nem o whitenoise comprimem `maplibre-gl.mjs` (1,1 MB) e `municipios-pr.geojson` (938 KB). No VPS, isso depende do proxy do Easypanel (não verificado).

## O que nenhuma frente verificou

Leitor de tela real, aparelho físico com toque, Safari, Firefox e Windows (a fonte muda: 03 C3), interação em 768 e 1920 px (só as cargas), o mapa sem internet (`estiloOffline`) e o painel da Itaipu com erro 500.
