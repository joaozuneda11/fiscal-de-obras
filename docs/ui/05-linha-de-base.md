# 05 — Linha de base "antes" da padronização dos mapas

Medida contra o servidor de produção **original** (contêiner `fiscal-ui-prod`, http://127.0.0.1:8011, DEBUG=False, código de 1795ebc), em 2026-12-08 (UTC 2026-12-09T00:41Z). O contêiner não foi parado nem reconstruído. O 8010 (worktree em mudança) não foi usado.

- Ferramenta: `docs/ui/verificacao/` (`verificar.mjs`, `paginas.mjs`, `prancha.mjs`, `duplicadas.py`, `README.md`). Cópia de trabalho em `/private/tmp/claude-501/s/166082802581/scratchpad/pw/v/`.
- Saída: `docs/ui/capturas/antes/`, com `resultado.json` (dados completos), `resumo.md` (tabelas por combinação), `capturas/` (128 PNG de página inteira) e `pranchas/` (8 PNG).
- Cobertura: 12 páginas de `00-preparo.md`, 43 estados, **128 combinações** página × estado × largura (302 s). Todos os estados em 375 e 1280 px. Em 768 e 1920 px, só o estado principal de cada página e, nos mapas, também `curitiba` (para a prancha). 375 px emula celular (isMobile, hasTouch, 375×812). As outras janelas: 768×1024, 1280×900 e 1920×1080.
- Espera dos mapas: a instância do MapLibre foi exposta só no Playwright, por um registro acrescentado ao módulo vendorizado servido. Ela foi obtida nas 50 combinações com mapa, e todas chegaram a `loaded() && !isMoving()` antes da captura (fonte: `resultado.json`, campo `espera`).

## 1. Console e rede

| Erros de console | Avisos | `pageerror` | HTTP ≥ 400 | Requisições que falharam | `ERR_ABORTED` |
|---|---|---|---|---|---|
| **0** | **0** | **0** | **0** | **0** | 0 |

O aviso `GPU stall due to ReadPixels` do SwiftShader foi ignorado, como pedido. Fonte: `capturas/antes/resumo.md`, seção "Totais".

## 2. axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa)

**Crítico: 0. Sério: 84** (contando uma regra por combinação, em 75 das 128 combinações). Moderado e menor: 0. Nos fragmentos htmx, as regras de documento ficaram desligadas: `html-has-lang`, `document-title`, `landmark-one-main`, `page-has-heading-one` e `region`.

| Página | Combinações | Regras sérias × combinação | Nós sérios (soma) | Regras |
|---|---|---|---|---|
| mapa-obras | 16 | 8 | 32 | `color-contrast` |
| lista-obras | 12 | 6 | 24 | `color-contrast` |
| detalhe-obra | 8 | 4 | 16 | `color-contrast` |
| sobre | 4 | 2 | 8 | `color-contrast` |
| mapa-apontamentos | 16 | 10 | 36 | `color-contrast` |
| lista-apontamentos | 12 | 10 | 142 | `color-contrast` |
| frag-apontamentos-municipio | 8 | 0 | 0 | — |
| painel-itaipu | 8 | 4 | 16 | `color-contrast` |
| **mapa-itaipu** | 18 | **27** | 90 | `link-in-text-block` (todas as 18), `color-contrast` |
| lista-itaipu | 12 | 6 | 24 | `color-contrast` |
| frag-itaipu-municipio | 8 | 4 | 64 | `target-size` |
| detalhe-instrumento | 6 | 3 | 12 | `color-contrast` |

As causas, pelos alvos que o axe registrou em `resultado.json`:
- **`color-contrast` em toda página a partir de 1280 px (4 nós).** São os rótulos de seção do menu lateral, como "Obras federais no PR" e "Tribunais de contas", em `text-ink-400` (`curl :8011/apontamentos/`). O menu só aparece a partir dessa largura, e por isso a regra some em 375 e 768 px. Não é defeito dos mapas.
- **`color-contrast` no selo branco sobre `bg-fonte-tcepr`** (`apontamentos/_item.html:5`): 1 nó por item do TCE-PR. Chega a 21 nós na lista em 375 px e aparece também no painel de Curitiba do mapa 2.
- **`link-in-text-block` no mapa da Itaipu, nas 18 combinações:** os 3 links dos créditos do mapa (OpenFreeMap, OpenMapTiles, OpenStreetMap). Os créditos ficam abertos nesse mapa. No mapa 2, os mesmos créditos não acusaram a regra, e a causa disso não foi verificada.
- **`target-size` no fragmento da Itaipu de Foz do Iguaçu:** 16 links de número de convênio menores que 24 px.

## 3. Rolagem lateral e altura

- **Rolagem lateral: 1 combinação de 128.** É `sobre` em 375 px: `scrollWidth` excede a janela em 37 px, porque os cartões `div.rounded-box…` chegam a x = 412. Os três mapas não têm rolagem lateral em nenhuma largura.
- **Altura anômala (bug 02 já conhecido):** o mapa de apontamentos com Curitiba aberta mede **21.276 px** em 375, 17.248 em 768 e **19.606** em 1280 e em 1920. Sem município, mede 1.144 px em 1280. Nos outros dois mapas, o estado `curitiba` mede 1.378 px (Itaipu) e 1.561 px (obras) em 1280.
- Os fragmentos htmx, abertos soltos e sem CSS, medem de 31 mil a 373 mil px. Por isso as capturas são cortadas em 20.000 px. Essa medida não representa a interface: no site, o fragmento entra no painel.

## 4. Posição dos controles por mapa

Os cantos são lidos do contêiner de controles do MapLibre. Fora dele, saem da geometria em relação à moldura. Abaixo, o estado `sem-filtro`, igual nos outros estados (ver `resumo.md`).

| Elemento | Obras federais | Apontamentos | Itaipu |
|---|---|---|---|
| Moldura em 375 / 768 / 1280 / 1920 | 341×572 / 734×784 / 614×660 / 1190×840 | 341×572 / 734×784 / 518×660 / 1094×840 | 341×572 / 734×784 / 486×660 / 1062×840 |
| Moldura, y em 1280 | 760 | 311 | 505 |
| Painel lateral em 1280 e 1920 | ao lado, 320 px | ao lado, 416 px | ao lado, 448 px |
| Painel em 375 e 768 | abaixo do mapa | abaixo | abaixo |
| Legenda | superior direito, dentro (264×272; fechada em 375: 106×40) | **fora, abaixo do mapa** (520×64 em 1280) | **ausente** |
| Zoom +/− | **inferior direito** | **superior direito** | **superior direito** |
| Enquadrar | inferior direito | ausente | ausente |
| Tela cheia | inferior direito | inferior direito | inferior direito |
| Escala | inferior esquerdo ("100 km" em 1280) | **ausente** | **ausente** |
| Créditos | inferior esquerdo, compacto e **recolhido** (24×24) | inferior esquerdo, **aberto** (496×24 em 1280; 321×37 em 375) | inferior esquerdo, **aberto** (466×37 em 1280; 321×54 em 375) |
| Dica ao passar o mouse em Curitiba | painel fixo no **superior esquerdo** (264×133; 191×145 em 375) | balão flutuante `maplibregl-popup` junto do cursor (217×48) | balão flutuante (240×67) |
| Botões | 32 px; 44 px em 375 (toque) | idem | idem |

Isso confirma, com medida, as linhas 3.5 e 3.6 do relatório 01. O contrato (`DESIGN.md` §2) pede o arranjo do mapa 1 nos três.

## 5. Duplicação nos JS dos mapas (commit 1795ebc)

Comando: `python3 docs/ui/verificacao/duplicadas.py --rev 1795ebc --repo . obras/static/obras/js/mapa.js obras/static/obras/js/apontamentos.js obras/static/obras/js/itaipu.js`

| Arquivo | Linhas | Linhas significativas distintas |
|---|---|---|
| mapa.js | 665 | 450 |
| apontamentos.js | 161 | 115 |
| itaipu.js | 179 | 128 |

| Par | Linhas significativas idênticas | Blocos ≥ 4 linhas | Linhas em blocos |
|---|---|---|---|
| mapa.js × apontamentos.js | 42 | 7 | 41 |
| mapa.js × itaipu.js | 43 | 7 | 41 |
| apontamentos.js × itaipu.js | 82 | 11 | **108** (67% das 161 linhas de `apontamentos.js`) |
| Nos três | **42** | — | — |

Maiores blocos: `apontamentos.js:4-47` == `itaipu.js:4-47` (44 linhas); `apontamentos.js:133-145` == `itaipu.js:154-166` (13); `mapa.js:158-166` == `apontamentos.js:39-47` == `itaipu.js:39-47` (9); `apontamentos.js:70-78` == `itaipu.js:76-84` (9).

O relatório 01 §4 deu 109, e aqui são 108 linhas em blocos: o `dup.py` antigo contava a linha vazia depois do último `\n`. Rodado sem esse corte, o script dá 109, então o resultado bate com o do relatório.

## 6. Pranchas

Os três mapas lado a lado, em página inteira. Capturas acima de 2.600 px de altura (4.000 em 375) são cortadas, e o corte vem anotado na legenda de cada coluna.

- `capturas/antes/pranchas/prancha-375-sem-filtro.png` · `prancha-375-curitiba.png`
- `capturas/antes/pranchas/prancha-768-sem-filtro.png` · `prancha-768-curitiba.png`
- `capturas/antes/pranchas/prancha-1280-sem-filtro.png` · `prancha-1280-curitiba.png`
- `capturas/antes/pranchas/prancha-1920-sem-filtro.png` · `prancha-1920-curitiba.png`

Comparativa no fim: `node prancha.mjs --antes docs/ui/capturas/antes --depois <pasta-depois> --saida <pasta>`.

## 7. Como repetir contra outra base

```sh
cd /private/tmp/claude-501/s/166082802581/scratchpad/pw/v   # ou qualquer pasta com playwright e @axe-core/playwright
export PW_CHROMIUM="$(ls -d ~/Library/Caches/ms-playwright/chromium-1243/chrome-mac*/*.app/Contents/MacOS/* | head -1)"
node verificar.mjs --base http://127.0.0.1:8010 --saida /Users/jmzr/Dev/fiscal-de-obras-ui/docs/ui/capturas/depois
node prancha.mjs --antes .../capturas/antes --depois .../capturas/depois --saida .../capturas/comparativo
python3 duplicadas.py obras/static/obras/js/*.js   # no worktree, depois da refatoração
```

Se a refatoração trocar os seletores do painel ou da legenda, acrescente os novos à lista de `medirMapa` em `verificar.mjs`. Ele já procura `[data-mapa-painel]` e `[data-mapa-legenda]`, e a prévia em `[data-mapa-previa]` e `.fiscal-previa`.

## 8. O que não foi verificado

- Leitor de tela, teclado e toque real: a ferramenta só passa o mouse uma vez sobre Curitiba.
- Estados de carregamento e de erro (malha ou fundo bloqueados) e tela cheia: não entram nesta rodada.
- A causa de `link-in-text-block` só acusar os créditos no mapa da Itaipu.
- A posição do balão (`maplibregl-popup`) depende do ponto do cursor, e o canto registrado é o do ponto, não um lugar fixo.
- As capturas dependem do fundo OpenFreeMap (rede externa). Se ele faltar, o mapa sai com o fundo liso e as pranchas mudam, mas os números do axe e das caixas não.
- Tamanho: `capturas/antes/` ocupa 90 MB, cabe ao orquestrador decidir o que vai para o commit.

## 9. O que mudaria a conclusão

Se o 8011 não estiver de fato no código de 1795ebc, os números deixam de ser a linha de base. Isso foi verificado só pelo `00-preparo.md` e pelo comportamento: por exemplo, o bug da altura de 19.606 px continua presente. Também mudaria a leitura se a mesma ferramenta, rodada de novo no 8011, desse resultados diferentes, o que indicaria instabilidade. Uma 2ª rodada completa não foi feita. A rodada de teste anterior, em 1280 px nos mapas, deu os mesmos números de axe e de caixas.
