# 03 — Auditoria visual e de acessibilidade (F1-C)

Data: 2026-12-08. Servidor auditado: produção local `http://127.0.0.1:8011` (Docker, gunicorn, whitenoise, `DEBUG=False`), banco de demonstração do worktree `ui-padronizacao`. Fora do escopo: codificação dos mapas (cor e tamanho dos círculos, paleta do coroplético), que é do agente D.

> ⚠️ DEGRADADO: contexto único. A skill `impeccable critique` pede duas avaliações em subagentes isolados; a regra desta tarefa proíbe subagentes, então avaliação de design (A) e evidência de detector/navegador (B) rodaram em sequência no mesmo contexto. A sobreposição ao vivo do detector (`live-server` + injeção) não foi usada; o detector rodou em modo URL (`impeccable detect --json --viewport`), que lê a página renderizada.

## Como foi feito

- **Skills usadas:** `impeccable` (audit + critique, modo Operate), `web-design-guidelines` (regras de `vercel-labs/web-interface-guidelines`, baixadas em 2026-12-08), `ui-ux-pro-max` (buscas `--domain ux` sobre tabelas, foco visível, foco escondido).
- **Navegador:** Playwright em script Node (Chromium 1243, headless, WebGL por SwiftShader). Os três mapas pintaram em headless (canvas e círculos visíveis nas capturas); não foi preciso `headless: false`.
- **Scripts:** `/private/tmp/claude-501/s/166082802581/scratchpad/pw/c/` — `estados.mjs` (páginas e estados), `rodar.mjs` (capturas + axe + métricas), `medir.mjs` (transbordo, alvos < 24 px com exceção de espaçamento, texto < 12 px, caracteres por linha), `foco.mjs` (Tab/Shift+Tab, movimento reduzido, zoom 200 %, modo escuro, estados abertos), `metricas.mjs`, `extra.mjs` (toque emulado, painel em viewport), `erro.mjs` (falha de rede), `dbg4.mjs`/`dbg5.mjs` (confirmação de causa por injeção de estilo, sem editar código).
- **axe-core** (`@axe-core/playwright`, tags `wcag2a, wcag2aa, wcag21aa, wcag22aa, best-practice`) em **46 estados × 1280 px** e no estado principal de cada página em **375 px** (56 rodadas; 144 capturas `03-*.png`).
- **Tamanhos:** todos os estados em 375 e 1280; o estado principal de cada página também em 768 e 1920; zoom 200 % simulado em 1280 (viewport 640 × 400 CSS px, fator 2).
- **Capturas:** `docs/ui/capturas/03-<pagina>-<largura>-<estado>.png` (página inteira, cortada em 9.000 px). Extras: `-foco-pular`, `-1280z200-`, `-select-aberto`, `-mais-filtros`, `-legenda-aberta/-fechada`, `-painel-aberto-viewport`, `-erro-rede`, `-erro-painel`, `-rolagem-vazia`, `03-menu-375-aberto.png`.
- **Ressalvas das capturas de página inteira:** (1) o menu lateral é `position: fixed`, por isso aparece só nos primeiros 800 px das capturas de 1280/1920 — artefato da captura, não defeito; (2) as capturas `03-mapa-apontamentos-*-painel-aberto.png` de página inteira saem repetidas/em branco por causa do achado **A1** (a página tem ~19.600 px); use as versões `-painel-aberto-viewport.png`.

### Estados cobertos

| Página | Estados |
|---|---|
| Mapa de obras `/` | sem filtro (padrão "Paradas e atrasadas"), com filtro `categoria=parada`, Curitiba (mais itens), nome longo 4123303, município zero (`parada` + Abatiá), sem resultado `q=zzzzqqq` |
| Lista de obras | sem filtro, com filtro, sem resultado, paginação `page=5`, nome longo |
| Detalhe de obra | parada com gastos e indício `19044.41-23`, sem coordenada `70702.41-87`, nome de 200 caracteres `125876.41-67`, 349 empenhos `426.41-83` |
| Sobre os dados | padrão |
| Mapa de apontamentos | sem filtro, `fonte=tcepr`, painel aberto Curitiba, nome longo, Abatiá (zero), sem resultado `fonte=tcu&municipio=4100103` |
| Lista de apontamentos | sem filtro, `fonte=tcu`, sem resultado, `page=2`, nome longo |
| Painel da Itaipu | sem filtro, `ano=2023`, sem resultado |
| Mapa da Itaipu | sem filtro, `conjunto=convenio`, painel aberto Foz, nome longo, Abatiá (zero), sem resultado |
| Lista da Itaipu | sem filtro, `conjunto=patrocinio`, sem resultado, `page=2`, Foz |
| Detalhe de instrumento | sem município `convenio/4500085739`, beneficiário longo `4500084498`, 8 publicações `4500056019`, patrocínio `4800001643` |

Nenhum estado teve erro de console nem resposta diferente de 200.

---

## Resumo priorizado

| # | Severidade | Achado | Onde |
|---|---|---|---|
| B1 | **bloqueia** | Em 375 px o conteúdo sai pela direita e a página rola de lado (cartões cortados) | Detalhe de obra (com gastos), Sobre os dados; detalhe também em zoom 200 % |
| A1 | **atrapalha** | Painel de município grande cria ~18.000 px de rolagem vazia e o cabeçalho some | Mapa de apontamentos, 375 e 1280 |
| A2 | **atrapalha** | Contraste 2,63:1 nos títulos de grupo do menu (todas as páginas) | menu lateral (kit) |
| A3 | **atrapalha** | Selo "TCE-PR" branco sobre âmbar: 3,19:1 em 12 px | lista e painel de apontamentos |
| A4 | **atrapalha** | Anel de foco do kit com 1,9:1; dois estilos de foco; foco escondido sob a barra fixa | todas |
| A5 | **atrapalha** | Lista de obras: em 375 a coluna Situação fica fora da tela; em 1280 a coluna Obra espreme e as linhas passam de 90 px | Lista de obras |
| A6 | **atrapalha** | Indicadores (KPI) cortam a linha de apoio com reticências e escondem a ressalva | mapa de obras, painel e detalhe da Itaipu |
| A7 | **atrapalha** | Falha de rede ao filtrar é silenciosa: a caixa mostra o filtro novo e a lista continua a antiga | Lista e mapa de obras |
| A8 | **atrapalha** | Mapa sem resultado ou município zerado: o painel segue "Clique num círculo" sem círculos e sem aviso | mapas de apontamentos e Itaipu |
| A9 | **atrapalha** | Linhas de 90 a 220 caracteres em 1280/1920 | aviso de cobertura, Sobre, rodapé do mapa, listas, alertas |
| A10 | **atrapalha** | As três listas são três padrões diferentes (tabela × artigos, paginação, ordenação, filtros) | listas |
| A11 | **atrapalha** | "Passe o mouse" em celular (toque) | mapa de obras |
| A12 | **atrapalha** | `aria-live` no painel inteiro: leitor de tela lê dezenas de itens a cada clique | mapas de apontamentos e Itaipu |
| A13 | **atrapalha** | "ver ressalva" só no `title`; coluna de contagem sem cabeçalho visível | Painel da Itaipu |
| A14 | **atrapalha** | Em 375, o mapa de obras começa a ~1.470 px do topo | Mapa de obras |
| C1–C16 | acabamento | alinhamento de cabeçalhos numéricos, gráfico por ano, fonte Inter não carregada, moldura dos mapas, páginas irmãs, tokens etc. | ver abaixo |

---

## Tabela axe-core: página × estado × violações

Formato: `id (impacto) nº de nós`. "—" = nenhuma violação. "Incompletos" = itens que o axe não conseguiu decidir (geralmente texto sobre o mapa).

| Página | Estado | 1280 | 375 | Incompletos (1280) |
|---|---|---|---|---|
| mapa-obras | sem-filtro | color-contrast (serious) 4 | — | color-contrast 3 |
| mapa-obras | com-filtro | color-contrast (serious) 4 | n/r | color-contrast 5 |
| mapa-obras | municipio-curitiba | color-contrast (serious) 4 | n/r | color-contrast 1 |
| mapa-obras | nome-longo | color-contrast (serious) 4 | n/r | color-contrast 1 |
| mapa-obras | municipio-zero | color-contrast (serious) 4 | n/r | color-contrast 1 |
| mapa-obras | sem-resultado | color-contrast (serious) 4 | n/r | color-contrast 1 |
| lista-obras | sem-filtro | color-contrast (serious) 4 | — | — |
| lista-obras | com-filtro / sem-resultado / paginacao / nome-longo | color-contrast (serious) 4 (cada) | n/r | — |
| detalhe-obra | parada-com-gastos | color-contrast (serious) 4 | — | color-contrast 1 |
| detalhe-obra | sem-coordenada / nome-longo | color-contrast (serious) 4 | n/r | — |
| detalhe-obra | muitos-empenhos | color-contrast (serious) 4 | n/r | color-contrast 349 |
| sobre | padrao | color-contrast (serious) 4 | — | — |
| mapa-apontamentos | sem-filtro | color-contrast (serious) 4 | — | aria-prohibited-attr 1 |
| mapa-apontamentos | com-filtro / nome-longo / municipio-zero / sem-resultado | color-contrast (serious) 4 (cada) | n/r | aria-prohibited-attr 1 |
| mapa-apontamentos | painel-aberto | color-contrast (serious) **5** | n/r | aria-prohibited-attr 1; color-contrast 1067 |
| lista-apontamentos | sem-filtro | color-contrast (serious) **25** | color-contrast (serious) **21** | — |
| lista-apontamentos | com-filtro (TCU) / sem-resultado / nome-longo | color-contrast (serious) 4 (cada) | n/r | — |
| lista-apontamentos | paginacao | color-contrast (serious) **20** | n/r | — |
| painel-itaipu | sem-filtro / com-filtro / sem-resultado | color-contrast (serious) 4 (cada) | — | — |
| mapa-itaipu | sem-filtro | color-contrast (serious) 4; link-in-text-block (serious) 3 | link-in-text-block (serious) 3 | — |
| mapa-itaipu | com-filtro / nome-longo / municipio-zero / sem-resultado | color-contrast 4; link-in-text-block 3 (cada) | n/r | — |
| mapa-itaipu | painel-aberto | color-contrast 4; link-in-text-block 3 | n/r | color-contrast 384 |
| lista-itaipu | sem-filtro | color-contrast (serious) 4; heading-order (moderate) 1 | heading-order (moderate) 1 | — |
| lista-itaipu | com-filtro / paginacao / municipio-foz | color-contrast 4; heading-order 1 (cada) | n/r | — |
| lista-itaipu | sem-resultado | color-contrast (serious) 4 | n/r | — |
| detalhe-instrumento | os 4 estados | color-contrast (serious) 4 (cada) | — | — |

n/r = não rodado nesse tamanho (axe em 375 só no estado principal). Em 375 o menu lateral fica `inert`, por isso as 4 falhas do menu não aparecem.

### Violações sérias: nó representativo e causa

| Violação | Nó representativo | Medida | Causa (arquivo:linha) |
|---|---|---|---|
| `color-contrast` ×4, todas as páginas | `.pt-5.first\:pt-0:nth-child(1) > .pb-2.dark\:text-ink-500.pr-2` ("Obras federais no PR") | #90a1b9 sobre #fff = **2,63:1** (precisa 4,5:1), 14 px | kit: `.venv/lib/python3.13/site-packages/django_cotton_ui/templates/cotton/ui/navlist/group.html:37` (`text-ink-400`), usado em `templates/base.html:39` |
| `color-contrast` +1 / +17 / +21 | `section:nth-child(2) > .divide-y > article > p > .bg-fonte-tcepr.text-white.px-2` ("TCE-PR") | #fff sobre #e17100 = **3,19:1**, 12 px | `apontamentos/templates/apontamentos/_item.html:5` (`text-white bg-fonte-tcepr`); cor em `assets/app.css:47` (`--color-fonte-tcepr: amber-600`) |
| `link-in-text-block` ×3 | `a[href$="openfreemap.org"]` na atribuição do mapa | link #404040 em texto #000 = 2,02:1, sem sublinhado | atribuição do MapLibre (terceiro), aberta (não compacta) no mapa da Itaipu: `obras/static/obras/js/itaipu.js` não repete o fechamento feito em `obras/static/obras/js/mapa.js:625` |
| `heading-order` (moderada) | `article:nth-child(1) > h3` | h1 → h3 sem h2 | `itaipu/templates/itaipu/_instrumento.html:10` dentro de `itaipu/templates/itaipu/lista.html:19` (a lista de apontamentos tem h2 por município; a da Itaipu não) |
| `aria-prohibited-attr` (incompleto) | `div.flex.flex-wrap.items-center.gap-x-5` | `aria-label="Legenda"` em `div` sem papel | `apontamentos/templates/apontamentos/mapa.html:22` |

O detector `impeccable detect` (modo URL) confirmou independentemente o 2,6:1 do menu e o 3,2:1 do selo TCE-PR, e acrescentou: placeholder da busca da Itaipu a 2,6:1 (`itaipu/templates/itaipu/_filtros.html:27`, `placeholder:text-ink-400`), escala do mapa em 10 px e atribuição em 11 px (`assets/app.css:228`), "page scrolls sideways at 390px" no detalhe de obra e no Sobre (confirma B1) e salto h1→h3 na lista da Itaipu. Nos templates (modo arquivo) não achou nada, mas avisou que não conseguiu ler o CSS por causa da tag `{% static %}` — esse modo é incompleto aqui.

---

## Achados

### B1 — **bloqueia** · Detalhe de obra e Sobre os dados cortados em 375 px

- **Páginas / tamanhos:** detalhe de obra com tabela de empenhos (`19044.41-23`, `426.41-83`) em 375 e em zoom 200 % de 1280; Sobre os dados em 375. 768+ ok.
- **Descrição:** a página rola de lado (largura do documento 658 px, 685 px e 412 px numa tela de 375). Todos os cartões ficam mais largos que a tela: o selo de fonte do título do cartão, "Repassador", "Executado × pago", a descrição e a tabela de sincronizações ficam cortados à direita, sem indício de que há mais. Falha WCAG 1.4.10 (Reflow).
- **Evidência:** `03-detalhe-obra-375-parada-com-gastos.png`, `03-detalhe-obra-375-muitos-empenhos.png`, `03-sobre-375-padrao.png`, `03-detalhe-obra-1280z200-parada-com-gastos.png`; saída de `rodar.mjs` (`transbordo 658/685/412`); `foco.json` zoom: detalhe `scrollW 658 / vw 640`.
- **Causa:** a grade sem colunas definidas abaixo do breakpoint (`grid` só com `lg:grid-cols-…`) cria uma coluna `auto`, cujo mínimo é o min-content do conteúdo. A tabela com `min-w-[40rem]` (`obras/templates/obras/_gastos.html:25`) e a `c-ui.table` (`obras/templates/obras/sobre.html:50`) empurram a coluna inteira. Arquivos: `obras/templates/obras/detalhe.html:22`, `obras/templates/obras/sobre.html:7`.
- **Correção de acabamento:** dar à grade uma coluna que pode encolher — `grid-cols-[minmax(0,1fr)]` (ou `grid-cols-1` + `min-w-0` nos filhos) antes do `lg:`. Confirmado por injeção de estilo no navegador: com `grid-template-columns: minmax(0,1fr)` a largura cai para 375 nas três páginas (`dbg5.mjs`). O mesmo padrão existe em `itaipu/templates/itaipu/painel.html:23` e `:61`; lá não transborda hoje porque as tabelas não têm largura mínima, mas vale padronizar.

### A1 — **atrapalha** · Rolagem vazia de ~18.000 px no mapa de apontamentos

- **Páginas / tamanhos:** mapa de apontamentos com painel aberto em município com muitos itens (Curitiba, 91), 1280 e 375 (toque emulado).
- **Descrição:** o documento passa a ter 19.606 px (1280) e 21.276 px (375). Rolando a janela, o conteúdo acaba logo e sobra uma área branca enorme; o cabeçalho fixo também some (o contêiner dele termina).
- **Evidência:** `03-mapa-apontamentos-1280-painel-aberto-rolagem-vazia.png` (janela rolada a 6.000 px: só fundo), `03-mapa-apontamentos-1280-painel-aberto.png` (captura de página inteira repetida), saída de `dbg3.mjs` (`scrollY 12000 de 19606`), `extra.mjs` (`altura 21276` em 375).
- **Causa:** `#painel-municipio` rola por dentro (`overflow-y-auto`) mas não é posicionado; os 181 `span.sr-only` (posição absoluta) de cada link "(abre em nova aba)" em `apontamentos/templates/apontamentos/_item.html:27-28` tomam como referência um ancestral fora do painel e esticam a página. O painel equivalente da Itaipu já tem `relative` e não sofre disso.
- **Arquivo:** `apontamentos/templates/apontamentos/mapa.html:32` (comparar com `itaipu/templates/itaipu/mapa.html:31`).
- **Correção de acabamento:** acrescentar `relative` ao `#painel-municipio`. Confirmado por injeção: `scrollHeight` 19.606 → 1.499 (`dbg4.mjs`).

### A2 — **atrapalha** · Títulos de grupo do menu com contraste 2,63:1

- **Páginas / tamanhos:** todas, ≥ 1024 px (em celular o menu fechado é `inert`; aberto, o mesmo texto aparece — `03-menu-375-aberto.png`).
- **Descrição:** "Obras federais no PR", "Tribunais de contas", "Itaipu Binacional", "Transparência" em slate-400 sobre branco. Falha WCAG 1.4.3. Os grupos também são `div` sem papel de título, então o leitor de tela não anuncia o agrupamento.
- **Evidência:** axe em 46 estados (4 nós cada); detector; `03-*-1280-*.png`.
- **Causa:** `django_cotton_ui/templates/cotton/ui/navlist/group.html:37` (`text-ink-400`).
- **Correção de acabamento:** sem editar o kit, sobrepor no projeto (ex.: em `assets/app.css`, `.fiscal-menu-lateral [class~="pb-2"]…` é frágil; melhor uma classe própria) ou trocar o `heading` do grupo por um título do projeto em `templates/base.html:39` com `text-ink-500` (4,76:1). Se o grupo virar `<h2 class="sr-only">`/título visível ligado à lista por `aria-labelledby`, o agrupamento passa a ser anunciado.

### A3 — **atrapalha** · Selo "TCE-PR" com contraste 3,19:1

- **Páginas / tamanhos:** lista de apontamentos (17–21 nós por página), painel do município no mapa de apontamentos; 375 e 1280.
- **Descrição:** texto branco de 12 px sobre âmbar-600. O selo "TCU" (branco sobre índigo-600) passa.
- **Evidência:** axe (`lista-apontamentos sem-filtro` 25 nós em 1280, 21 em 375; `paginacao` 20; `painel-aberto` +1); detector; `03-lista-apontamentos-1280-sem-filtro.png`.
- **Causa:** `apontamentos/templates/apontamentos/_item.html:5`; a cor vem do token do mapa `--color-fonte-tcepr` (`assets/app.css:47`).
- **Correção de acabamento:** não mexer no token do mapa (escolha do agente D). Criar um par para selo — por exemplo texto `ink-950` sobre o mesmo âmbar (≈ 6,7:1) ou fundo `amber-700`/`amber-800` com texto branco — como token próprio (`--color-fonte-tcepr-selo`).

### A4 — **atrapalha** · Foco fraco, inconsistente e escondido sob a barra fixa

- **Páginas / tamanhos:** todas, 1280 (Tab e Shift+Tab, 70 passos por página).
- **Descrição:**
  1. Todo elemento focável mostrou indicador (nenhum sem foco visível). Mas há dois estilos: os que usam o utilitário `focus-ring` do kit ganham um contorno de 3 px a 30 % do slate-800, que mede **≈ 1,9:1** contra o branco (cálculo: `color-mix` 30 % de #1e293b sobre #fff ≈ #bbbec4; medição no navegador 1,86:1); os links sem a classe usam o anel padrão do Chrome (≈ 6–7,6:1). Num mesmo formulário, o botão de seleção tem anel cinza-claro e o link "Limpar filtros" tem anel azul-escuro.
  2. Voltando com Shift+Tab, o elemento focado fica **inteiramente atrás da barra superior fixa** (64 px) em lista de obras (as quatro caixas de filtro), mapa de apontamentos (os quatro filtros), lista de apontamentos ("Ver no TCE-PR"), lista da Itaipu e painel da Itaipu (nomes dos maiores convênios). Falha WCAG 2.4.11 (Foco não encoberto, mínimo).
- **Evidência:** `saida/foco.json` (campo `escondido: total`), `03-*-1280-foco-pular.png` (link "Pular para o conteúdo" visível e acima da barra — ok).
- **Causa:** `assets/cotton-ui.sources.css:113` (`--focus-ring-color: color-mix(… 30%, transparent)`); `templates/base.html:50` (barra `sticky top-0 h-16`) sem `scroll-padding-top` no `html`.
- **Correção de acabamento:** (a) sobrepor `--focus-ring-color` no `:root` do projeto com cor sólida (ex.: `var(--color-ink-900)`, 2 px, `--focus-ring-offset: 2px`) e aplicar `focus-ring` também a links soltos (ou um `:focus-visible` global no `@layer base`), para um estilo só; (b) `html { scroll-padding-top: 5rem; }` em `assets/app.css` (barra de 4rem + folga), que também resolve âncoras.

### A5 — **atrapalha** · Tabela da lista de obras: Situação fora da tela em 375; coluna Obra espremida em 1280

- **Páginas / tamanhos:** lista de obras, todos os estados; 375 (e 768) e 1280.
- **Descrição:**
  - 375: a tabela de 7 colunas rola dentro do cartão; na primeira tela aparecem só Obra e Município, a coluna Situação (o dado principal: parada/atrasada) aparece apenas como uma borda de selo cortada. Não há sombra nem pista de rolagem lateral.
  - 1280: a coluna Obra fica com ~170 px enquanto "Quem executa" e os números ocupam o resto; nomes quebram em 4–5 linhas e as linhas da tabela têm 90–140 px. Densidade baixa para uma tabela de trabalho.
  - Órgão aparece como "Departamento Nacional De Infraestrutura De Transportes" (o filtro `title` capitaliza preposições).
- **Evidência:** `03-lista-obras-375-sem-filtro.png`, `03-lista-obras-1280-sem-filtro.png`.
- **Arquivos:** `obras/templates/obras/_lista_resultados.html:14-37` (`max-w-md` no `td` da obra, linha 28), `:28` (`orgao_responsavel|title`).
- **Correção de acabamento:** largura mínima para a coluna Obra (`min-w-[18rem]` ou `w-2/5`) e `line-clamp-2` no nome com o completo no `title`/detalhe; sombra de borda no contêiner rolável; filtro de capitalização que mantém "de, da, do, dos, e" minúsculos.
- **Opções de comportamento (decisão do usuário):** em < 640 px, trocar a tabela por cartões (como as listas de apontamentos e Itaipu já fazem) ou fixar a primeira coluna e trazer Situação para a segunda posição.

### A6 — **atrapalha** · Linha de apoio dos indicadores cortada com reticências

- **Páginas / tamanhos:** mapa de obras (sem resultado: "Em execução com prazo ven…", "Prazo vencido; pode ser cad…"; padrão: "196 com sinal de que começ…"), painel da Itaipu ("451 convênios, com a contra…", "fora da soma: valor ilegível o…"), detalhe de instrumento ("Parte da Itaipu: R$ 7.866.109,38. Original…"); ≥ 640 px.
- **Descrição:** a linha cortada é justamente a ressalva do número (com contrapartida, valor original, ilegível). Esconder a ressalva contradiz o "quanto confiar em cada número".
- **Evidência:** `03-painel-itaipu-1280-sem-filtro.png`, `03-detalhe-instrumento-1280-muitas-publicacoes.png`, `03-mapa-obras-1280-sem-resultado.png`.
- **Causa:** `templates/cotton/kpi.html:6` (`line-clamp-2 … sm:truncate`).
- **Correção de acabamento:** manter `line-clamp-2` em todos os tamanhos (tirar `sm:truncate`) ou deixar quebrar livremente. Junto: o rótulo que quebra em duas linhas ("Sem início (a confirmar)") desalinha os valores da fileira de KPIs (63/245 numa altura, 2.015 noutra) — `kpi.html:4`; reservar duas linhas para o rótulo (`min-h-[2lh]`) ou alinhar o valor pela base da grade.

### A7 — **atrapalha** · Falha de rede ao filtrar não aparece

- **Páginas / tamanhos:** lista de obras (testado), mapa de obras (mesmo mecanismo, não testado); 1280.
- **Descrição:** com a resposta htmx forçada em 500, a caixa "Situação" passa a mostrar "Com sem início", o chip continua "Situação: Paradas e atrasadas", a URL não muda e a lista segue a antiga. Nada avisa que o filtro falhou; a tela fica incoerente.
- **Evidência:** `03-lista-obras-1280-erro-rede.png`; saída de `erro.mjs`.
- **Causa:** `templates/base.html:11` (`[45]..` → `swap:false, error:true`, sem tratamento visível do evento `htmx:responseError`).
- **Correção de acabamento:** região de status (`role="status"`) junto aos filtros com "Não foi possível atualizar. Tente de novo." no evento de erro. Desfazer a caixa para o valor anterior é mudança de comportamento: **opção para o usuário**.
- **Bom contraexemplo já existente:** o painel do mapa de apontamentos mostra "Não foi possível carregar Curitiba. Veja na lista." (`03-mapa-apontamentos-1280-erro-painel.png`).

### A8 — **atrapalha** · Estados vazios e município zerado nos mapas de apontamentos e da Itaipu

- **Páginas / tamanhos:** mapa da Itaipu `q=zzzzqqq`; mapa de apontamentos `fonte=tcu&municipio=4100103` e `municipio=4100103`; mapa da Itaipu `municipio=4100103`; 375 e 1280.
- **Descrição:** sem nenhum círculo, o painel lateral continua dizendo "Clique num círculo do mapa…". Com um município zerado na URL (Abatiá), o painel não abre e não diz que Abatiá não tem nada com esses filtros — o pedido some em silêncio. No mapa de obras o mesmo caso é bem tratado ("0 obras no mapa, em 0 municípios", "Nenhuma obra com estes filtros").
- **Evidência:** `03-mapa-itaipu-1280-sem-resultado.png`, `03-mapa-apontamentos-1280-sem-resultado.png`, `03-mapa-itaipu-1280-municipio-zero.png`, `03-mapa-obras-1280-sem-resultado.png`.
- **Arquivos:** `itaipu/templates/itaipu/mapa.html:32`, `apontamentos/templates/apontamentos/mapa.html:33`; abertura condicionada em `obras/static/obras/js/apontamentos.js:156`.
- **Correção de acabamento:** texto inicial do painel condicionado ao total ("Nenhum apontamento com estes filtros." quando zero). Abrir o painel de um município zerado com "Abatiá: nenhum apontamento com estes filtros" é mudança de comportamento: **opção para o usuário**.

### A9 — **atrapalha** · Comprimento de linha excessivo

- **Páginas / tamanhos:** 1280 e sobretudo 1920.
- **Medidas** (caracteres por linha, `medir.mjs` e detector): aviso de cobertura de gastos 135 (1280) / 221 (1920); rodapé do mapa de obras 91 / 176; Sobre os dados 138–141 (1280); alerta "Pago à frente da execução" no detalhe 135; objeto nas listas da Itaipu 126–134; título TCE-PR nas listas de apontamentos ~110.
- **Arquivos:** `obras/templates/obras/_cobertura_gastos.html:6`, `obras/templates/obras/_mapa_rodape.html:3`, `obras/templates/obras/sobre.html:9`, `obras/templates/obras/_indicios.html:9-11`, `itaipu/templates/itaipu/_instrumento.html:11`, `apontamentos/templates/apontamentos/_item.html:9`.
- **Correção de acabamento:** `max-w-prose` (≈ 65ch) ou `max-w-[75ch]` nos blocos de texto corrido; nas listas, limitar o parágrafo, não o cartão.

### A10 — **atrapalha** · As três listas não conversam entre si

| Aspecto | Lista de obras | Lista de apontamentos | Lista da Itaipu |
|---|---|---|---|
| Formato | tabela `c-ui.table` | artigos agrupados por município (h2) | artigos sem agrupamento (h3 direto) |
| Filtros | formulário com `c-campo-select` que filtra ao mudar + "Mais filtros" | chips-link | chips-link + `select` nativo com `onchange` + busca com botão "Filtrar" |
| Ordenação | cabeçalho da coluna com `aria-sort` | nenhuma | links "Ordem: mais recentes · maior valor" |
| Paginação | numerada, botões de 36 px, "Linhas por página" | "Anterior / Próxima" sublinhados | "Anterior / Próxima" sublinhados |
| Contagem | no cabeçalho do cartão, à direita | frase acima | frase acima, com totais e ressalva |
| Estado vazio | caixa tracejada + botão "Limpar filtros" | caixa tracejada sem botão | caixa tracejada sem botão (`_vazio.html`) |

- **Evidência:** `03-lista-*-1280-*.png`; `obras/templates/obras/_lista_resultados.html:46-54`, `apontamentos/templates/apontamentos/lista.html:23-27`, `itaipu/templates/itaipu/lista.html:15`, `:21-25`, `itaipu/templates/itaipu/_filtros.html:16-32`.
- **Correção de acabamento:** um só componente de paginação (o kit tem `c-ui.pagination`, não usado), um só estado vazio com ação, um só lugar para a contagem. Unificar o modelo de filtro (aplicar ao mudar × botão "Filtrar") e a ordenação é mudança de comportamento: **opção para o usuário**.

### A11 — **atrapalha** · Instrução de mouse em tela de toque

- **Página / tamanho:** mapa de obras, 375 com toque emulado (`hover: none`, `pointer: coarse`).
- **Descrição:** o subtítulo ("Passe o mouse sobre um município…") e a nota do ranking ("Passe o mouse para achar o município no mapa") continuam iguais no celular. O painel do mapa já troca para "Toque" (`obras/static/obras/js/mapa.js:348`), então a página se contradiz.
- **Evidência:** saída de `extra.mjs` (`textosMouse`), `03-mapa-obras-375-sem-filtro.png`.
- **Arquivos:** `obras/templates/obras/mapa.html:10`, `obras/templates/obras/_mapa_lateral.html:11`.
- **Correção de acabamento:** texto neutro ("Escolha um município…") ou variante por `@media (hover: none)` com dois `span`.

### A12 — **atrapalha** · Região viva grande demais para leitor de tela

- **Páginas:** mapas de apontamentos e da Itaipu.
- **Descrição:** `aria-live="polite"` está no painel inteiro; ao abrir Curitiba, o leitor de tela recebe os 91 apontamentos de uma vez. O mapa de obras faz certo: anuncia só uma frase curta (`obras/templates/obras/_mapa_anuncio.html`, `mapa.html:27`).
- **Arquivos:** `apontamentos/templates/apontamentos/mapa.html:32`, `itaipu/templates/itaipu/mapa.html:31`.
- **Correção de acabamento:** tirar `aria-live` do painel e anunciar numa região `sr-only` separada ("Curitiba: 91 apontamentos"), mover o foco para o título do painel ao abrir (decisão de comportamento: **opção**).
- **Verificação:** só por leitura de código e da árvore; leitor de tela real **não verificado**.

### A13 — **atrapalha** · Informação escondida no painel da Itaipu

- "ver ressalva" mostra a ressalva só no atributo `title` — inacessível por teclado e toque (`itaipu/templates/itaipu/_tabela_maiores.html:12`).
- "Quem mais recebeu": a coluna do número de convênios ("1", "10", "16") não tem cabeçalho visível (`thead class="sr-only"`, `itaipu/templates/itaipu/painel.html:69`); para quem vê, o número solto não diz o que é.
- Barras de "Para onde vai o dinheiro" e "Por ano" carregam o valor exato só no `title` (`painel.html:28`, `:47`, `:48`) — o valor curto está visível, então é menor.
- **Correção de acabamento:** ressalva em texto (linha abaixo do valor, ou `<details>`); cabeçalho visível curto ("Nº", "Valor").

### A14 — **atrapalha** · Em celular o mapa de obras fica longe

- **Página / tamanho:** mapa de obras, 375.
- **Descrição:** título + quatro caixas de filtro empilhadas + quatro KPIs (cada um com selo de três linhas) + aviso de cobertura ocupam ~1.470 px antes do mapa (`extra.mjs`: `mapaTopo 1468`). Nos mapas de apontamentos e da Itaipu o mapa começa em ~590 e ~730 px.
- **Evidência:** `03-mapa-obras-375-sem-filtro.png`.
- **Opções (decisão do usuário):** em < 640 px, recolher os filtros num "Filtros (1)" e mostrar um selo de fonte único para a fileira de KPIs em vez de um por cartão. Só de acabamento: o selo repetido em cada KPI (`templates/cotton/kpi.html:7`, chamado 4× em `obras/templates/obras/_mapa_resultados.html:5-8`) poderia ir uma vez para o rodapé da fileira, porque os quatro números vêm da mesma fonte e data.

---

### Acabamento

**C1 · Cabeçalhos numéricos desalinhados.** Na lista de obras os números estão à direita, mas os cabeçalhos ordenáveis "Dias de atraso", "Execução física", "Valor previsto" ficam à esquerda (`obras/templates/obras/_th_ordem.html:3` não recebe alinhamento). Passar um parâmetro `alinhar="right"` e `justify-end` no link. `03-lista-obras-1280-sem-filtro.png`.

**C2 · Gráfico "Por ano" com valores soltos.** O rótulo de cada barra vem colado ao fim da barra, então os valores não formam coluna e não dá para comparar lendo (`itaipu/templates/itaipu/painel.html:47-51`). Fixar o valor numa coluna à direita (grid `1fr auto`, `tabular-nums`, `text-right`). O cabeçalho "Convênios: ● Valor total · ● Parte da Itaipu" quebra em três linhas na coluna estreita (`painel.html:41`). `03-painel-itaipu-1280-sem-filtro.png`.

**C3 · Fonte Inter declarada e não carregada.** `assets/app.css:32` põe "Inter" primeiro, mas não há `@font-face` nem link (0 ocorrências no CSS compilado). No Mac sai a fonte do sistema; no Windows do gabinete sairá Segoe UI. Hierarquia, largura de colunas e quebras mudam de máquina para máquina. Ou empacotar Inter (woff2 em `obras/static`, com `tnum`), ou declarar honestamente a pilha do sistema.

**C4 · Moldura dos três mapas.** (Só moldura; cores e escalas são do D.)

| | Obras | Apontamentos | Itaipu |
|---|---|---|---|
| Coluna lateral | 20rem (`obras/templates/obras/mapa.html:18`) | 26rem (`apontamentos/…/mapa.html:17`) | 28rem (`itaipu/…/mapa.html:21`) |
| Lateral fixa ao rolar | não | `xl:sticky xl:top-20` | `xl:sticky xl:top-20` |
| Legenda | dentro do mapa, recolhível | linha abaixo do mapa (`div aria-label`) | só texto abaixo do mapa |
| Controles | zoom, enquadrar, tela cheia, escala | zoom, tela cheia | zoom, tela cheia |
| Atribuição | compacta (ⓘ) | aberta, por cima do botão de tela cheia | aberta, por cima do botão de tela cheia |
| Data da base na barra superior | sim | não | não |
| Filtros | formulário em cartão | chips | chips + ano + busca |

Atribuição aberta: `03-mapa-apontamentos-1280-sem-filtro.png`, `03-mapa-itaipu-1280-painel-aberto-viewport.png` (o texto passa por baixo do botão ⤢). Padronizar largura lateral num token, fechar a atribuição como em `mapa.js:625`, mesma posição de legenda e mesmos controles. No mapa de obras em 1280, painel "Paraná" + legenda aberta cobrem cerca de metade superior do mapa (`03-mapa-obras-1280-sem-filtro.png`); o detector também marcou "card dentro de card" nesses painéis.

**C5 · Detalhe de obra × detalhe de instrumento.**

| | Obra | Instrumento |
|---|---|---|
| Caminho (breadcrumb) | sim, feito à mão (`obras/templates/obras/detalhe.html:4-8`) | não |
| Título | nome completo | `truncatechars:120` no `h1` (`itaipu/templates/itaipu/detalhe.html:5`) |
| Ação no cabeçalho | nenhuma | botão "Lista" |
| Resumo | cartões com `dl` | três KPIs (com o corte de A6) |
| Alertas | `c-ui.alert` warning | `div` laranja feito à mão (`itaipu/…/detalhe.html:14`) |
| Layout | 2 colunas (conteúdo + 22rem) | 1 coluna |
| Selo de fonte | no título de cada cartão | nenhum; rodapé `_coleta` |

Truncar o `h1` esconde o nome do beneficiário. Sugestão: mesmo esqueleto (caminho, cabeçalho, alertas com `c-ui.alert`, coluna "Fonte" à direita) nas duas. O kit tem `c-ui.breadcrumbs`, não usado.

**C6 · Painel da Itaipu × Sobre os dados.** Sobre não tem sobretítulo (todas as outras têm) e trata só de Obrasgov.br/Portal; TCE-PR, TCU e os PDFs da Itaipu são explicados apenas nos rodapés `_coletas.html`/`_coleta.html` em 12 px. Os rodapés usam ícone `refresh-cw` + texto corrido, diferente do `c-selo` usado nas obras. Visualmente, os dois usam `c-cartao`, mas Sobre usa grade de 2 colunas com cartões de alturas muito diferentes, e o painel deixa um buraco de ~300 px sob "Para onde vai o dinheiro" (`items-start` em `painel.html:23`). Incluir as fontes dos tribunais e da Itaipu no Sobre é decisão de conteúdo: **opção para o usuário**.

**C7 · Barra superior parece caminho.** "Fiscalização › Fiscal de Obras" é igual em todas as páginas (`templates/base.html:53`) e tem a forma de um breadcrumb que nunca muda; no detalhe de obra aparece um segundo caminho logo abaixo. Ou mostrar a seção atual, ou tirar o chevron.

**C8 · Tipografia de valores.** `reais` e `reais_curto` usam espaço comum (`obras/templatetags/obras_formato.py:18`, `:29`, `:30`): "R$ 4,1 bi" quebra como "R$ 4,1 / bi" (`03-mapa-itaipu-1280-painel-aberto-viewport.png`, linha de totais). Usar espaço não separável (U+00A0). Datas e números de processo/CNPJ em `dl` sem `tabular-nums` em vários pontos (ex.: `obras/templates/obras/detalhe.html:29-32`) — menor.

**C9 · Três estilos de cabeçalho de tabela.** `c-ui.table` (14 px, slate-500), empenhos (12 px, maiúsculas, fundo `ink-50`, `obras/templates/obras/_gastos.html:27`), maiores convênios (12 px, sem maiúsculas, `itaipu/templates/itaipu/_tabela_maiores.html:3`), "Por ano" (12 px, sem `scope`, `painel.html:41`). Quatro tabelas cruas e duas com o componente.

**C10 · Listas de definição desalinhadas.** Cada item usa seu próprio `grid-cols-[auto_1fr]`, então a coluna de valores começa numa posição diferente a cada item (ex.: 281 px no TCE-PR, 313 px no TCU, `03-mapa-apontamentos-375-painel-aberto-viewport.png`). Largura fixa para o rótulo (`grid-cols-[9rem_1fr]`) em `apontamentos/…/_item.html:10`, `itaipu/…/_instrumento.html:12`, `itaipu/…/detalhe.html:23`.

**C11 · Títulos dos itens sem cara de link.** Na lista da Itaipu o beneficiário é link, mas só sublinha no hover (`itaipu/templates/itaipu/_instrumento.html:10`), enquanto "PDF da Itaipu" ao lado é sublinhado sempre. Os títulos dos itens têm 14 px e peso 500, o mesmo tamanho do corpo; o nível de título quase não se distingue.

**C12 · Movimento reduzido parcial.** Com `prefers-reduced-motion: reduce` continuam ativas: o deslize do menu lateral (150 ms, `templates/base.html:26`), a rotação dos chevrons (`templates/cotton/campo_select.html:14`, `obras/templates/obras/_filtros.html:11`) e a seta do KPI no hover (`templates/cotton/kpi.html:4`). O CSS trata só o anel dos grupos e a seta da legenda (`assets/app.css:230-232`); o mapa respeita (`obras/static/obras/js/mapa.js:23`, `MOVIMENTO = 0`). São movimentos curtos (WCAG 2.3.3 é AAA); bastaria `motion-reduce:transition-none` nesses três.

**C13 · Texto abaixo de 12 px.** Escala do mapa 10 px e atribuição 11 px (`assets/app.css:228` e CSS do MapLibre). Aceitável para atribuição; a escala poderia subir para 11–12 px.

**C14 · Alinhamento do "Limpar filtros" da Itaipu.** Com `items-end`, o link fica na linha de base abaixo do botão "Filtrar" (`itaipu/templates/itaipu/_filtros.html:31`). `03-mapa-itaipu-1280-painel-aberto-viewport.png`.

**C15 · Redundância no cabeçalho do instrumento.** Selo "Convênio" seguido de "Convênio 4500085739" (`itaipu/templates/itaipu/_instrumento.html:5-6`). Mostrar só o número após o selo.

**C16 · Rolagem dentro de rolagem no celular.** Os painéis de município em 375 têm `max-h: calc(100dvh - 8rem)` e rolam por dentro, dentro de uma página que também rola (`03-mapa-apontamentos-375-painel-aberto-viewport.png`). Abaixo de `xl` o painel não é lateral; poderia não ter altura máxima. É mudança de comportamento leve: **opção**.

---

## Verificações pedidas

### Alvo de toque ≥ 24 px (WCAG 2.2 2.5.8)

Medido em todos os 46 estados × 375/768/1280/1920 (184 carregamentos, `metricas.mjs`), com a exceção de espaçamento do critério (círculo de 24 px centrado no alvo sem tocar outro alvo) e a exceção de link dentro de texto corrido. **Nenhuma falha.** Alvos com menos de 24 px de altura que passam só pela exceção de espaçamento (ficam a ≥ 12 px do vizinho):

| Alvo | Altura | Onde |
|---|---|---|
| links "PDF da Itaipu", "Ver o processo no TCU", "Acórdão", "Ver no TCE-PR", "Abrir o PDF", "N publicações" | 20 px | itens das listas e painéis |
| títulos-link dos beneficiários no painel da Itaipu | 17 px | `painel.html:72`, `_tabela_maiores.html:8` |
| `summary` "1 aviso da última coleta" | 16 px | `itaipu/_coleta.html:7` |
| "Mais filtros", "Limpar filtros", "Legenda", "Sobre os dados", "Próxima/Anterior", cabeçalhos ordenáveis | 20 px | filtros, mapa, paginação, tabela |

Passam no AA, mas ficam abaixo dos 44 px recomendados para toque (`ui-ux-pro-max`, "Touch & Interaction"). Acabamento sugerido: `py-1`/`min-h-6` nesses links e no `summary`, e "Anterior/Próxima" das listas de apontamentos e Itaipu com a mesma altura de 36 px da paginação da lista de obras.

Com toque emulado (375, `pointer: coarse`): botões de zoom/tela cheia/enquadrar do mapa com 44 × 44 (regra em `assets/app.css:224`); legenda: itens 28 px de altura, botões "Nº de obras / Valor previsto" 42 px; "Legenda" (summary) 82 × 20 px, isolado — passa pela exceção de espaçamento.

### Foco visível

Todos os elementos alcançados por Tab têm indicador (0 sem indicador em 10 páginas × 70 passos). Problemas de contraste do anel e de foco escondido: ver A4. O link "Pular para o conteúdo" existe e aparece acima da barra (`03-*-1280-foco-pular.png`). A caixa de seleção do kit prende Esc/setas corretamente (`templates/cotton/campo_select.html`); o menu do celular prende o foco e devolve ao botão (`templates/base.html:23-26`).

### `prefers-reduced-motion`

Ver C12. Mapa: respeitado. CSS do projeto: parcial.

### Zoom 200 % em 1280 (reflow)

Viewport 640 × 400 CSS px com fator 2. Sem rolagem lateral em 9 das 10 páginas principais; **detalhe de obra transborda** (658 px em 640) pela mesma causa de B1. Capturas `03-<pagina>-1280z200-<estado>.png`. A barra superior continua com 64 px (16 % da altura útil de 400 px) — aceitável.

### Modo escuro

Não existe (declarado em `assets/app.css:14`). Com `prefers-color-scheme: dark` emulado, o `html` continua claro (`oklch(0.984 …)`), `color-scheme: normal`, sem classe `.dark`; nada quebra. Os controles nativos (`select` da Itaipu e "Linhas por página") seguem claros porque `color-scheme` é `normal`. Sem achado.

### Estados de componente

| Estado | Situação |
|---|---|
| hover | presente em links, linhas de `c-ui.table`, chips, ranking, KPIs com link; ausente nas linhas/artigos das listas de apontamentos e Itaipu (ok, não são clicáveis inteiras) |
| foco | ver A4 |
| ativo/selecionado | chips com fundo escuro + `aria-current`; página atual na paginação; item atual do menu; legenda com `aria-pressed` e risco no rótulo — bom |
| desabilitado | setas da paginação em `ink-300` com `aria-hidden` (texto desabilitado é isento de contraste) |
| carregando | mapa de obras: camada "Atualizando…" (`assets/app.css:76`); lista: opacidade 60 %; painéis: "Carregando Curitiba…"; filtros-link da Itaipu/apontamentos recarregam a página (sem indicador próprio, normal) |
| vazio | listas: caixa tracejada; mapa de obras: bom; mapas de apontamentos/Itaipu: ver A8 |
| erro | painel de município: bom; filtro htmx: ver A7 |

---

## Uso de componentes Cotton e tokens

- **Usados bem:** `c-cartao` (42 usos), `c-kpi`, `c-selo`, `c-badge-categoria`, `c-campo-select` (caixa acessível com busca), `c-icone`; do kit, `c-ui.button` (24), `c-ui.badge` (22), `c-ui.alert` (14), `c-ui.table` (2), `c-ui.navlist`.
- **Recriados à mão quando o kit tem:** caminho (breadcrumb) em `obras/templates/obras/detalhe.html:5-7` (kit: `c-ui.breadcrumbs`); três paginações (kit: `c-ui.pagination`); quatro tabelas cruas (kit: `c-ui.table`); cartão cru `overflow-hidden rounded-box border border-box-border bg-surface shadow-[var(--shadow-box)]` 6× em vez de `c-ui.card`/`c-cartao`; alerta laranja cru no detalhe do instrumento (kit: `c-ui.alert`); `select` nativo na Itaipu e em "Linhas por página" ao lado do `c-campo-select`.
- **Componentes que faltam no projeto** (padrão repetido): chip de filtro (`{% with base=… on=… off=… %}` duplicado em `apontamentos/templates/apontamentos/_filtros.html:3` e `itaipu/templates/itaipu/_filtros.html:5`); estado vazio (3 cópias: `_lista_resultados.html:58`, `apontamentos/lista.html:31`, `itaipu/_vazio.html:1`); sobretítulo (mesma string de classes 9×); botão com ícone (`class="inline-flex! items-center gap-2"` 11× em `c-ui.button`, com `!` para vencer o kit); rodapé de coleta/fonte.

---

## Padrões que já funcionam bem e devem ser mantidos

- **Selo de confiabilidade** (`c-selo`): todo número diz de onde vem, de quando e se é conferível; ícone + texto, nunca só cor.
- **Situação nunca só por cor:** `c-badge-categoria` com ícone e texto; legenda e balão com texto; barras com `sr-only` listando as contagens (`_mapa_lateral.html:8`).
- **`tabular-nums`** aplicado de forma consistente nos valores, contagens, KPIs, escala e paginação; números alinhados à direita nas tabelas.
- **Anúncio curto do mapa de obras** (`_mapa_anuncio.html` + `aria-live` numa frase) e mapa com `role="region"` e rótulo que aponta para a lista equivalente.
- **Caixa de seleção** com `combobox`/`listbox`, `aria-activedescendant`, busca nas listas longas e `select` nativo de reserva sem JS.
- **Menu do celular** com `inert` quando fechado, `x-trap` quando aberto e devolução do foco; link "Pular para o conteúdo".
- **Mapa respeita movimento reduzido** e aumenta os botões para 44 px em `pointer: coarse`.
- **Mensagem de erro do painel** com saída para a lista; estado vazio do mapa de obras.
- **Paleta neutra de ardósia com cor reservada às situações** e o vermelho reservado às obras paradas (`assets/app.css:1-3`, `:38`, `:46`).
- **Cabeçalho ordenável com `aria-sort`** e ícone de direção; `caption` `sr-only` nas tabelas.
- **Links externos** com ícone e "(abre em nova aba)" para leitor de tela.
- **Sem erros de console** em nenhum dos 110 carregamentos.

---

## Tokens que faltam em `assets/app.css`

Valores soltos que se repetem e mereciam nome:

| Token sugerido | Valor hoje | Onde se repete |
|---|---|---|
| `--shadow-box` como utilitário `shadow-box` (via `@theme`) | `shadow-[var(--shadow-box)]` | 9× em templates |
| `--shadow-overlay` / `--shadow-popover` | 5 sombras diferentes: `.fiscal-painel` (`app.css:114`), popup (`:214`), `.maplibregl-ctrl-group` (`:221`), botão ativo do `.fiscal-segmentado` (`:167`), `.fiscal-grupo__anel` (`:179`) | painéis e controles do mapa |
| usar `--radius-box` / `--radius-control` | `0.5rem` literal (`app.css:150`, `:165`, `:197`, `:220`, `:221`) e `0.375rem` (`:166`, `:218`) | legenda, ranking, segmentado, dica, controles |
| `--largura-lateral` | `20rem`, `22rem`, `26rem`, `28rem` | `obras/mapa.html:18`, `obras/detalhe.html:22`, `apontamentos/mapa.html:17`, `itaipu/mapa.html:21` |
| `--altura-topo` (+ `scroll-padding-top`) | `h-16` (4rem) e `top-20` (5rem) | `base.html:50`, `apontamentos/mapa.html:30`, `itaipu/mapa.html:29` |
| `--altura-painel` | `calc(100dvh-8rem)` e `min(calc(100dvh-8rem),48rem)` | `apontamentos/mapa.html:32`, `itaipu/mapa.html:31` |
| `--focus-ring-color` do projeto | herdado do kit a 30 % | A4 |
| `--color-alerta-texto` / `--color-alerta-fundo` / `--color-alerta-borda` | `text-orange-700` (9×), `bg-orange-50 border-orange-200 text-orange-900` (`itaipu/detalhe.html:14`), `bg-amber-50 border-amber-200` (`itaipu/_municipio.html:10`), `bg-amber-100` no `mark` (`apontamentos/_item.html:18`) + `c-ui.alert warning` | três tons de "atenção" |
| `--color-erro-texto` | `text-red-700` | `kpi.html:6` |
| `text-muted` (já existe no kit) | `text-ink-500` em `text-xs text-ink-500` (21×) | notas de fonte e rodapés |
| `--color-fonte-*-selo` | branco sobre o token do mapa | A3 |
| `@utility fiscal-sobretitulo` | `text-xs font-semibold tracking-wider text-ink-500 uppercase` | 9 templates |
| `--fiscal-*` lidos pelo JS | hex fixos em JS: `#94a3b8`, `#64748b`, `#eef1f4`, `#cbd5e1`, `#e2e8f0`, `#f8fafc`, `#f1f5f9`, `#ffffff`, `#0f172a`, `#1e293b`, `#f59e0b` (`mapa.js:16-17,65,146,178,193,222,229`; `apontamentos.js:19,29,92,105,112`; `itaipu.js:19,29,117,121,132`) | os três mapas — o valor de cada cor é decisão do D; aqui só o pedido de que venham de variáveis CSS, como `mapa.js` já faz com `--fiscal-borda` etc. |
| `--texto-mapa-min` | `11px` (atribuição, `app.css:228`) | controles do mapa |
| largura mínima de tabela | `min-w-[40rem]` | `obras/_gastos.html:25` (causa de B1) |

---

## Pontuação (impeccable audit)

| # | Dimensão | Nota | Achado principal |
|---|---|---|---|
| 1 | Acessibilidade | 2 | contraste do menu e do selo TCE-PR, foco fraco e encoberto, região viva grande |
| 2 | Desempenho | 3 | sem problema visível; não medido (fora do escopo) |
| 3 | Temas/tokens | 2 | tokens existem, mas sombras, raios, larguras e cores de alerta soltos; hex no JS |
| 4 | Responsivo | 2 | B1 (rolagem lateral em 375), tabela da lista de obras, mapa longe no celular |
| 5 | Integridade da implementação | 3 | sistema coerente e específico do produto; deriva entre páginas irmãs |
| **Total** | | **12/20** | Aceitável — trabalho concentrado em responsivo e consistência |

Veredito de integridade: **passa**. A linguagem (selo de fonte, situação com ícone, ardósia neutra, cor só para situação) é própria do produto e não intercambiável; a deriva está na repetição de padrões à mão entre as três seções.

---

## O que não foi verificado

- Leitor de tela real (VoiceOver/NVDA): só árvore e atributos.
- Toque real em aparelho: só emulação Chromium (`hasTouch`, `isMobile`); gestos de mapa não exercitados.
- Navegadores além do Chromium (Safari/Firefox) e Windows (fonte Segoe UI de C3).
- Zoom 200 % por `Ctrl +` real (simulado por viewport + fator 2) e zoom só de texto.
- Estado de erro no mapa de obras e no painel da Itaipu (mecanismo igual ao testado; não forçado).
- Contraste de texto sobre o mapa (axe deixa como "incompleto": 1–1067 nós por estado).
- Sobreposição ao vivo do detector `impeccable` (overlay) — não usada.
- Servidor DEBUG (8010) — toda a auditoria foi no 8011.
