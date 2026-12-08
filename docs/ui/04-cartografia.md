# 04 — Cartografia e codificação visual dos três mapas (F1-D)

Auditoria de como os dados viram marcas nos mapas de obras federais (`/`), de apontamentos (`/apontamentos/`) e da Itaipu (`/itaipu/mapa/`). Só leitura: nenhum arquivo do projeto foi alterado. Este relatório **propõe** e não decide. Onde há mudança de comportamento, descrevo as opções.

Skills usadas: `maplibre-cartography` (ordem das camadas, figura e fundo, contraste) e `dataviz` (papel de cada cor, validador de paleta `validate_palette.js`, formas de legenda).

---

## 0. Achados priorizados

| # | Sev. | Achado | Evidência |
|---|---|---|---|
| 1 | **Alta** | **Tamanho dos círculos fixo em pixels, sem depender do zoom.** No celular (390 px) os círculos se amontoam: o oeste do PR vira uma mancha na Itaipu, e na RMC o círculo de Curitiba (91 apontamentos, o maior valor do mapa) fica **coberto** pelos vizinhos pequenos, que são desenhados por cima. | `apontamentos.js:102`, `itaipu.js:128-129` (sem `["zoom"]`); capturas `04-apontamentos-celular.png`, `04-itaipu-celular.png` |
| 2 | **Alta** | **A área não é proporcional ao valor nos dois mapas de círculos**, embora o texto da página diga isso. O `interpolate` linear sobre `sqrt(v)` começa num raio mínimo de 7 px (apontamentos) e 6 px (Itaipu). Resultado: Curitiba (91) tem 13,8× a área de um município com 1 (deveria ter 91×). Foz (R$ 2,8 bi) tem 21,9× a área do menor (R$ 0,83 mi), quando o valor é 3.370×. Na Itaipu, 65 dos 78 círculos com valor ficam entre 6,4 e 8 px: na prática o mapa mostra "Foz e o resto". | `apontamentos.js:101-102`, `itaipu.js:127-129`; texto `itaipu/templates/itaipu/mapa.html:26` ("A área do círculo cresce com o valor"); tabela §3.2 e §4.2 |
| 3 | **Alta** | **A mesma cor quer dizer coisas diferentes de um mapa para outro.** O laranja é "obra atrasada" no mapa de obras (`#ff6900`), "TCE-PR" nos apontamentos (`#e17100`, ΔE 5,5 em visão normal e 0,9 em protanopia, ou seja, iguais) e "selecionado" na Itaipu (`#f59e0b`). O azul é "em execução no prazo" num mapa e "TCU" no outro. O ardósia escuro é "sem início" em obras, "tem valor de convênio" na Itaipu e "selecionado" nos apontamentos. | `app.css:38-49`, `itaipu.js:132`, `apontamentos.js:105`; tabela §8 |
| 4 | **Alta** | **Parada e atrasada não se distinguem nos anéis dos grupos** sob deuteranopia, protanopia e acromatopsia (o mapa inicial só mostra essas duas situações). O ponto solto de "parada" tem segunda codificação (maior, contorno escuro), mas o anel do grupo (`conic-gradient`) não tem. Mesmo em visão normal o par vermelho/laranja fica abaixo do piso (ΔE 13,7 < 15). Com todas as situações, parada, atrasada e concluída ficam com o mesmo oliva sob deuteranopia (ΔE 4,7). | `mapa.js:259-269`, `app.css:38-43`; capturas `04-obras-deuteranopia.png`, `04-obras-acromatopsia.png`, `04-obras-todas-perto-deuteranopia.png` |
| 5 | Média | **Coroplético de obras: as classes claras não se distinguem.** Já compostas sobre o fundo com opacidade 0,78, "0" e "1" dão 1,14:1 entre si e 1,05 e 1,08:1 contra o fundo do mapa base. A cor do zero também vale para "valor não informado": 21 municípios **com obra** e valor previsto nulo aparecem como "0" no modo *Valor previsto*. | `mapa.js:16-17`, `:185-187`, `:249`; `obras/mapa.py:52` (`int(v or 0)`); §2.3 |
| 6 | Média | **A escala muda com o filtro.** O raio máximo (`maior`) e os cortes do coroplético são recalculados a cada recorte, então o mesmo tamanho ou tom não quer dizer o mesmo valor entre um filtro e outro. Caso extremo: com `?municipio=4106902`, a escala do coroplético vira "0 / 33+". | `apontamentos.js:95`, `itaipu.js:120`, `mapa.js:126-141`; `04-obras-selecao-normal.png` |
| 7 | Média | **Seleção e passar o mouse.** Itaipu: a seleção em âmbar (`#f59e0b`) contra o fundo dá 1,93:1, e o círculo vazado (só patrocínio) selecionado fica **menos** visível que um não selecionado (o contorno vai de 13,1:1 para 1,93:1). Nos mapas de círculos, passar o mouse não muda a marca: só o cursor e a dica mudam. No mapa de obras, o contorno do município em foco (1,75 px) e o do município filtrado (2,5 px) são a mesma linha preta, só com espessuras diferentes. | `itaipu.js:132-133`, `apontamentos.js:118-123`, `mapa.js:199`; `04-itaipu-selecao-vazado-*.png`, `04-obras-selecao-normal.png` |
| 8 | Média | **Números brancos sobre o laranja do TCE-PR: 2,75:1** (texto de 11 px em negrito; o mínimo é 4,5:1). | `apontamentos.js:111-112`; §6 |
| 9 | Média | **A legenda não mostra o que está desenhado.** Nenhum dos mapas de círculos tem escala de tamanho. A Itaipu não tem amostra de cor (vazado e cheio aparecem só em texto corrido). No mapa de obras, as amostras do coroplético estão em opacidade 1, mas o mapa pinta com 0,78 (z ≤ 8) a 0,4 (z 12): a faixa "4+" da legenda (`#64748b`) aparece no mapa como `#8390a1`. O tamanho dos grupos (36, 42 e 50 px) não está explicado. | `apontamentos/templates/apontamentos/mapa.html:22-27`, `itaipu/templates/itaipu/mapa.html:26`, `mapa.js:425-433`, `:277` |
| 10 | Baixa | Os dados ficam **sobre os rótulos** do mapa base nos três mapas (círculos, pontos e grupos HTML cobrem nomes de cidade). Opacidade de 0,72 a 0,85 nos círculos: a sobreposição escurece e parece valor maior. O limite do PR não tem traço próprio nos mapas de apontamentos e da Itaipu. | camadas §7; `04-itaipu-detalhe-foz.png`, `04-apontamentos-detalhe-curitiba.png` |
| 11 | Baixa | Tokens mortos e cores soltas no código. As variáveis `--fiscal-*` (`app.css:52-59`, comentadas como "lidas pelo JS") não são usadas em lugar nenhum. As faixas, os limites e as cores de seleção estão escritos em hex no JS (`mapa.js:16-17,193`; `apontamentos.js:92,105`; `itaipu.js:117,132`), e as faixas usam valores do Tailwind 3 (`#94a3b8`) enquanto o tema do Tailwind 4 dá `#90a1b9`. | `grep` sem ocorrências fora do CSS |

---

## 1. Método, ambiente e estados testados

- **Servidor:** DEBUG em `http://127.0.0.1:8010`. Os três JS servidos pela produção (`:8011`) são idênticos aos do código (`curl … | diff`: "igual" para `mapa.js`, `apontamentos.js` e `itaipu.js`). A renderização em `:8011` não foi capturada.
- **Navegador:** Playwright com Chromium 1243 em modo headless e WebGL via SwiftShader. Os mapas pintaram normalmente em headless. Para poder esperar o evento `idle` e ler `getStyle().layers`, o script troca, **só no navegador** (via `page.route`), `mapa = new maplibregl.Map(` por `mapa = window.__mapa = …`. Nenhum arquivo do projeto foi tocado.
- **Daltonismo:** CDP `Emulation.setEmulatedVisionDeficiency` com `protanopia`, `deuteranopia`, `tritanopia` e `achromatopsia`. A emulação aparece nas capturas (comparei normal e deuteranopia).
- **Tamanhos:** 1440×1000 com DPR 1 (as capturas mostram só o elemento do mapa) e 390×844 com DPR 2, toque (`04-*-celular.png`). Os recortes de detalhe usam DPR 3.
- **Estados:** inicial; zoom 9 em Curitiba e RMC; zoom 7,6 no oeste; seleção (`?municipio=4106902` em obras e apontamentos, `?municipio=4108304` na Itaipu, `?municipio=4113700` para o círculo vazado); passar o mouse; obras com `?categoria=todas` (estado e zoom 12,5); obras em *Valor previsto*.
- **Valores reais:** lidos com `.venv/bin/python manage.py shell` (só leitura) pelas mesmas funções das views: `apontamentos.consultas.por_municipio`, `itaipu.consultas.por_municipio` e o JSON `#obras-dados` da página `/`.
- **Contraste:** WCAG calculado sobre a cor composta (cor × opacidade + fundo `rgb(242,243,240)`, que é o `background` do Positron segundo `getStyle()`). A separação de cores foi verificada com o `validate_palette.js` da skill dataviz (ΔE OKLab ×100, simulação de Machado).
- **Scripts:** `/private/tmp/claude-501/s/166082802581/scratchpad/pw/d/` (`cap.mjs`, `extra.mjs`, `detalhe.mjs`, `vazado.mjs`, `valores.py`, `contraste.py`).

---

## 2. Mapa de obras federais (`/`)

### 2.1 O que vira marca
| Camada | Dado | Codificação | Código |
|---|---|---|---|
| `municipios` (fill) | nº de obras ou valor previsto por município, só das situações visíveis | coroplético em 4 tons de ardósia | `mapa.js:180-189`, `:237-255` |
| `obras` (circle) | obra solta (fora de grupo) | cor por situação; raio de 5 px (parada: 6,5) em z6, +2 em z10 e +4 em z15; contorno branco 1,5 px, parada com contorno ink-900 de 2,25 px, cancelada com contorno ink-700 de 2 px | `mapa.js:208-225` |
| `obras-aprox` | local aproximado (centro do município) | miolo branco de 1,6 px (z6) a 2,8 px (z15) | `mapa.js:227-230` |
| grupos (Marker HTML) | `cluster` com `clusterRadius` 44 e `clusterMaxZoom` 14 | anel `conic-gradient` com a proporção de cada situação; diâmetro de 36, 42 ou 50 px para n < 10, < 100 ou maior | `mapa.js:206`, `:259-292`, `app.css:169-194` |

### 2.2 Classificação do coroplético
- **Método:** "quartis redondos" (`mapa.js:125-141`). O 1º corte é o menor valor > 0, arredondado para baixo. Os demais são os percentis 50, 80 e 95 dos municípios **com** obra, arredondados (contagem: inteiro; valor: 1 algarismo significativo). Cortes repetidos são descartados, o que dá de **1 a 4 classes** mais o zero. A função `step` está em `mapa.js:249-252`.
- **Rampa:** `TONS` (`mapa.js:19`) espalha as classes pela rampa `#e2e8f0 → #cbd5e1 → #94a3b8 → #64748b`. Com 3 classes, o tom `#cbd5e1` é pulado.
- **Valores reais (filtro padrão = paradas + atrasadas, 306 obras com ponto, 159 municípios com obra):**

| Métrica | Cortes calculados | Legenda mostra | Municípios por classe (0 / c1 / c2 / c3 / c4) |
|---|---|---|---|
| Nº de obras | 1, 2, 4 | `0 · 1 · 2–3 · 4+` | 240 / 95 / 53 / 11 |
| Valor previsto | 60 mil, 900 mil, 3 mi, 20 mi | `0 · 60 mil · 900 mil · 3 mi · 20 mi+` | **261** / 69 / 41 / 21 / 7 |
| Nº de obras, `?categoria=todas` | 1, 11, 21, 40 | `0 · 1–10 · 11–20 · 21–39 · 40+` | (não contado) |

- **Zero e sem dado:** a cor `SEM_OBRA` (`#f8fafc`) serve tanto para "nenhuma obra" quanto para "valor não informado". No modo valor, 261 municípios aparecem como "0", mas só 240 não têm obra: 21 têm obra com `valor_previsto` nulo, convertido em 0 em `obras/mapa.py:52`. Não há classe "sem dado".
- **Normalização:** contagem bruta e soma bruta, sem divisão por habitante nem por área. Fica só o registro, sem decisão: Curitiba tem 330 obras no total, e o tom acompanha o tamanho do município.
- **Legenda × desenho:** as classes e os cortes da legenda batem com a expressão `step` (o mesmo vetor `limites`, `mapa.js:253`). Já as **cores** da legenda são as puras, enquanto o mapa pinta com `fill-opacity` de 0,78 (z ≤ 8) a 0,4 (z ≥ 12), conforme `mapa.js:185-187`. A amostra "4+" da legenda é `#64748b`, mas no mapa em z6 ela aparece como `#8390a1`.
- **Competição:** na vista do estado, os grupos HTML cobrem boa parte do coroplético (`04-obras-normal.png`, `04-obras-todas-estado.png`). Duas codificações de quantidade disputam o mesmo espaço: o tom do município e o número do grupo.

### 2.3 Contraste do coroplético (composto a 0,78 sobre `#f2f3f0`)
| Par | Razão |
|---|---|
| zero `#f7f8f9` × fundo | 1,05 |
| classe 1 `#e6eaf0` × fundo | 1,08 |
| zero × classe 1 | **1,14** |
| classe 1 × classe 2 | 1,15 |
| classe 2 × classe 3 | 1,50 |
| classe 3 × classe 4 | 1,56 |
| limite municipal `#cbd5e1` × zero / c1 / c2 / c3 / c4 | 1,40 / 1,23 / 1,07 / 1,40 / 2,19 |

O validador ordinal reprova a rampa de 4 tons (passo `#e2e8f0`→`#cbd5e1` com ΔL 0,06 e ponta clara a 1,11:1 contra o fundo). Com 3 tons ela passa no passo de luminosidade, mas a ponta clara continua reprovada.

### 2.4 Pontos sobre o coroplético
Situação × classe composta: parada sobre "4+" dá 1,47; atrasada, 1,12; concluída, 1,01; em execução, 1,24. O contorno branco de 1,5 px é o que separa o ponto do fundo nas classes escuras (3,25:1 em "4+") e some nas classes claras (1,06 a 1,21). Ver `04-obras-zoom-curitiba.png` e `04-obras-todas-perto-normal.png`.

---

## 3. Mapa de apontamentos (`/apontamentos/`)

### 3.1 Expressão (`apontamentos.js:95-107`)
```js
const maior = Math.max(2, ...valores n);           // n = tcepr + tcu do recorte atual
"circle-radius": ["interpolate", ["linear"], ["sqrt", ["get", "n"]], 1, 7, Math.sqrt(maior), 26]
"circle-sort-key": ["-", 0, ["get", "n"]]          // maior n = chave menor = desenhado primeiro (por baixo)
"circle-opacity": 0.85
```
Fica r = 7 + 19·(√n − 1)/(√91 − 1). O raio é linear em √n **com deslocamento**, então a área não é proporcional a n.

### 3.2 Raios com os valores reais (174 municípios; mínimo 1, mediana 1, máximo 91)
| Caso | n | r atual | área relativa a n=1 | valor relativo | r se área ∝ n (âncora 91 → 26 px) |
|---|---|---|---|---|---|
| mínimo e mediana (98 municípios) | 1 | 7,00 | 1,00 | 1 | 2,73 |
| p75 | 2 | 7,92 | 1,28 | 2 | 3,85 |
| p90 | 4 | 9,22 | 1,74 | 4 | 5,45 |
| Foz do Iguaçu | 7 | 10,66 | 2,32 | 7 | 7,21 |
| Londrina | 21 | 14,97 | 4,57 | 21 | 12,49 |
| Cascavel | 24 | 15,68 | 5,01 | 24 | 13,35 |
| Curitiba | 91 | 26,00 | **13,80** | **91** | 26,00 |

- **Raio mínimo:** 7 px (14 px de diâmetro mais o contorno de 1,5 px). É legível e cabe o número de 11 px.
- **Sobreposição:** na RMC, Curitiba (r 26) fica sob 8 círculos vizinhos (`04-apontamentos-detalhe-curitiba.png`). Com opacidade de 0,85, o roxo de Curitiba se mistura com o índigo dos vizinhos. No celular, o círculo de Curitiba some por completo (`04-apontamentos-celular.png`).
- **Ordem de desenho:** os grandes ficam por baixo, os pequenos por cima (`circle-sort-key` −n, correto). Os números vão numa camada de símbolo separada, sempre acima de **todos** os círculos (`apontamentos.js:109-113`, `text-allow-overlap: true`), então os números se sobrepõem entre si no celular.
- **O tamanho soma unidades diferentes:** n = obras paralisadas (TCE-PR) + empresas sancionadas (TCU) com sede no município (`apontamentos.js:56`). Fica só o registro.
- **Cor:** 3 categorias (TCE-PR: 95 municípios; TCU: 53; ambos: 26).

### 3.3 Legenda (`apontamentos/templates/apontamentos/mapa.html:22-27`)
Fica fora do mapa, em HTML: 3 amostras de cor ("Só TCE-PR", "Só TCU", "Os dois tribunais") e a frase "O tamanho do círculo cresce com o número de apontamentos". **Não há escala de tamanho.** As cores batem com o desenho (mesmos tokens `--color-fonte-*`).

---

## 4. Mapa da Itaipu (`/itaipu/mapa/`)

### 4.1 Expressão (`itaipu.js:120-135`)
```js
const maior = Math.max(2, ...valores);   // valor dos convênios do recorte atual
"circle-radius": ["case", [">", valor, 0],
    ["interpolate", ["linear"], ["sqrt", valor], 0, 6, Math.sqrt(maior), 30], 5]
"circle-color": ink-800, "circle-opacity": valor > 0 ? 0.72 : 0    // valor 0 = só patrocínio = anel vazado
"circle-stroke-color": selecionado ? "#f59e0b" : (valor > 0 ? "#fff" : ink-800)
```
Fica r = 6 + 24·√(v / máx). Não depende do zoom.

### 4.2 Raios com os valores reais (230 municípios: 78 com valor de convênio e 152 só com patrocínio)
| Caso | Valor | r atual | área relativa ao mínimo | valor relativo | r se área ∝ valor (âncora Foz → 30 px) |
|---|---|---|---|---|---|
| mínimo | R$ 0,83 mi | 6,41 | 1,00 | 1 | 0,52 |
| p25 | R$ 3,2 mi | 6,81 | 1,13 | 3,8 | 1,01 |
| mediana | R$ 6,1 mi | 7,13 | 1,23 | 7,4 | 1,41 |
| p75 | R$ 11,7 mi | 7,55 | 1,39 | 14 | 1,94 |
| p90 | R$ 24,9 mi | 8,26 | 1,66 | 30 | 2,83 |
| Cascavel | R$ 257,9 mi | 13,28 | 4,29 | 310 | 9,10 |
| Foz do Iguaçu (215 instrumentos; 108 convênios) | R$ 2.804 mi | 30,00 | **21,9** | **3.370** | 30,00 |

- Com 65 dos 78 círculos com valor abaixo de 8 px, o tamanho distingue pouco fora de Foz e Cascavel.
- O **anel vazado** (r 5 mais contorno de 1,5 px, cerca de 6,5 px por fora) tem quase o mesmo tamanho do menor círculo cheio (6,4 mais 1,5). Os 152 anéis dominam a vista do estado (`04-itaipu-normal.png`).
- **Sobreposição:** no oeste, Foz cobre os municípios vizinhos e o rótulo "Ciudad del Este", que aparece através da opacidade de 0,72. Os vizinhos desenhados por cima de Foz formam zonas mais escuras que parecem valor (`04-itaipu-detalhe-foz.png`). No celular, o oeste vira uma mancha só (`04-itaipu-celular.png`).
- **Ordem:** os pequenos ficam por cima (`circle-sort-key` −valor, correto).
- **Legenda:** não há amostra nem escala de tamanho. O texto em `itaipu/templates/itaipu/mapa.html:26` diz "A área do círculo cresce com o valor" e "círculo pequeno vazado", e o subtítulo (`:10`) diz "do tamanho do valor". A área não é proporcional (§4.2).

---

## 5. Daltonismo (simulação CDP)

| Mapa | Protanopia | Deuteranopia | Tritanopia | Acromatopsia |
|---|---|---|---|---|
| Obras, padrão (parada e atrasada) | anel vermelho e laranja vira oliva de dois tons próximos | **parada = atrasada** no anel (oliva); o ponto solto de parada ainda se distingue pelo contorno | vermelho e rosa, distinguíveis com esforço | **parada = atrasada** no anel; o coroplético segue legível, porque já é cinza |
| Obras, todas | parada, atrasada e concluída em oliva | idem (ΔE 4,7 entre parada e concluída) | parada ≈ atrasada (vermelho e rosa); em execução ≈ concluída (verde-azulado) | só sem início (escuro) e cadastrada (claro) se distinguem pela luminosidade |
| Apontamentos | TCU ≈ ambos (dois azuis; ΔE 10,7, passa por pouco) | TCU ≈ ambos (azul e azul-acinzentado) | TCE-PR salmão, TCU verde-azulado, ambos vinho: ok | **TCU = ambos** (mesmo cinza escuro); TCE-PR cinza claro |
| Itaipu | sem efeito (cor única); seleção âmbar vira amarelo-oliva | idem | seleção vira rosa | seleção vira cinza claro, **mais fraca que o anel não selecionado** |

Capturas: `04-<mapa>-<normal|protanopia|deuteranopia|tritanopia|acromatopsia>.png`, `04-<mapa>-selecao-<…>.png`, `04-obras-todas-perto-<…>.png`.

Resultado do validador (`--pairs all`, fundo `#f2f3f0`):
- **Situações de obra (6 cores):** reprovada. Mínimo sob CVD: parada↔concluída ΔE 4,7 (deutan). Mínimo em visão normal: parada↔atrasada ΔE 13,7 (abaixo de 15). Sem início e cadastrada ficam abaixo do piso de croma de propósito (são neutros). Contraste contra o fundo abaixo de 3:1 em atrasada (2,59), cadastrada (2,36) e concluída (2,89).
- **Tribunais (3 cores):** aprovada entre si (pior par: ambos↔TCU, ΔE 10,7 protan). Aviso: TCE-PR a 2,87:1 contra o fundo.
- **União das cores de dado dos três mapas:** reprovada. TCE-PR↔atrasada ΔE **0,9** (protan) e **5,5** em visão normal: são a mesma cor.

---

## 6. Contraste das marcas (WCAG, composto)

| Elemento | Razão |
|---|---|
| Apontamentos TCE-PR `#e48424` × fundo; número branco sobre ele | 2,47; **2,75** |
| Apontamentos TCU × fundo; número branco | 4,49; 5,01 |
| Apontamentos ambos × fundo; número branco | 4,80; 5,34 |
| Contorno de seleção `#0f172a` × círculo TCE-PR / TCU / ambos | 6,48 / 3,57 / 3,34 |
| Limite municipal (apontamentos, Itaipu) `#94a3b8` a 0,7 × fundo | 1,75 |
| Itaipu cheio `#59626f` × fundo | 5,54 |
| Itaipu anel vazado ink-800 × fundo | 13,12 |
| Itaipu seleção `#f59e0b` × fundo; × círculo cheio | **1,93**; 2,87 |
| Contorno branco dos círculos × fundo (só separa os vizinhos) | 1,11 |
| Rótulo do Positron `#333` com halo branco × fundo; × classe "4+" do coroplético | 11,34; 3,89 (o halo branco garante a leitura) |
| Destaque de município ink-900 × classe "4+"; × zero | 5,49; 16,77 |

---

## 7. Ordem das camadas (lida de `getStyle().layers`)

| Mapa | Ordem (de baixo para cima, só o relevante) | Avaliação |
|---|---|---|
| Obras | fundo, água e ruas do Positron → `veu` → `municipios` → `municipios-limite` → `municipio-destaque` → **rótulos do Positron** → `obras` → `obras-aprox` → `obra-foco` → grupos (HTML, acima de tudo) | Coroplético e limites abaixo dos rótulos: correto (`mapa.js:172`). Pontos e grupos acima dos rótulos: cobrem nomes de cidade (`04-obras-zoom-curitiba.png`, "Curitiba" sob o "27"). O preenchimento a 0,78 também cobre as ruas do Positron até z8. |
| Apontamentos | … → `municipios-linha` → rótulos → `apontamentos-circulo` → `apontamentos-numero` | Limites abaixo dos rótulos: correto. Círculos acima dos rótulos. |
| Itaipu | … → `municipios-linha` → rótulos → `itaipu-circulo` | idem |

- **Limite do PR:** não há camada própria. No mapa de obras, a divisa é onde a malha acaba, com o véu esmaecendo o entorno (`mapa.js:177-178,192`). Nos outros dois, só a malha municipal fina (0,4 px, 1,75:1) e o limite estadual do Positron.
- **Contorno de seleção:** visível em obras e apontamentos (ink-900). Na Itaipu, a seleção é âmbar e fraca contra o fundo (§6, §9).
- **Filtro do mapa base:** os três removem `shield`, `airport` e `label_state` (`mapa.js:158`, `apontamentos.js:39`, `itaipu.js:39`).

---

## 8. Cor → significado nos três mapas

| Cor (token, hex renderizado) | Obras federais | Apontamentos | Itaipu |
|---|---|---|---|
| Vermelho `--color-cat-parada` `#e7000b` | obra **parada** | — | — |
| Laranja `--color-cat-atrasada` `#ff6900` | obra **atrasada** | — | — |
| Âmbar/laranja `--color-fonte-tcepr` `#e17100` | — | **TCE-PR** (praticamente igual ao "atrasada") | — |
| Âmbar `#f59e0b` (hex solto) | — | — | município **selecionado** |
| Azul-céu `--color-cat-em_execucao` `#0084d1` | obra **em execução no prazo** | — | — |
| Índigo `--color-fonte-tcu` `#4f39f6` | — | **TCU** | — |
| Fúcsia `--color-fonte-ambos` `#a800b7` | — | **os dois tribunais** | — |
| Verde `--color-cat-concluida` `#00a63e` | obra **concluída** | — | — |
| Ardósia escuro ink-600, ink-800, ink-900 | **sem início** (`#45556c`); contorno de **parada**; contorno de **seleção** e de **foco** | contorno de **seleção** (`#0f172a`) | **tem valor de convênio** (ink-800, preenchimento e anel) |
| Ardósia `#e2e8f0` a `#64748b` | **nº ou valor de obras** no município (coroplético) | — | — |
| Ardósia claro `#90a1b9` | **cadastrada no prazo** e **outra situação** (as duas com a mesma cor) | — | — |
| Branco | **cancelada** (com contorno ink-700); miolo de **local aproximado**; contorno de separação | contorno de separação; números | contorno de separação |
| Cinza `#94a3b8` e `#cbd5e1` (hex) | limite municipal (`#cbd5e1`) | limite municipal (`#94a3b8`) | limite municipal (`#94a3b8`) |

Conflitos de significado: **laranja** (atrasada × TCE-PR × selecionado), **azul** (em execução × TCU), **ardósia escuro** (sem início × tem valor × selecionado), **seleção** (preta em dois mapas, âmbar no terceiro). Fora dos mapas, `orange-700` marca "indício / ver ressalva" nas listas e no detalhe (`obras/templates/obras/_lista_resultados.html:30`, `itaipu/templates/itaipu/_tabela_maiores.html:12`), e o painel da Itaipu usa `amber-50` para "obras paralisadas no TCE-PR" (`itaipu/templates/itaipu/_municipio.html:10`). O âmbar é TCE-PR no painel e "selecionado" no mapa da mesma tela.

---

## 9. Seleção e passar o mouse

| Mapa | Passar o mouse | Seleção | Sob acromatopsia |
|---|---|---|---|
| Obras, ponto | anel `obra-foco` ink-900 de 2 px (raio 9,5 a 11) e dica (`mapa.js:231-234,497-506`) | clique abre o balão; não há marca persistente | anel preto, legível |
| Obras, município | contorno ink-900 de 1,75 px e opacidade 0,95 (`mapa.js:186,199`), mais o painel | município filtrado: contorno de 2,5 px e opacidade 0,35 ("véu") | foco e filtrado com a mesma linha preta; só a espessura muda (`04-obras-selecao-acromatopsia.png`) |
| Obras, grupo | escala 1,08 mais o painel (`app.css:182`) | — | ok |
| Apontamentos | **só** o cursor e a dica (`apontamentos.js:118-123`) | contorno `#0f172a` de 3 px (`:105-106`) | contorno escuro sobre círculo escuro (TCU e ambos: 3,3 a 3,6:1), legível pela espessura (`04-apontamentos-selecao-acromatopsia.png`) |
| Itaipu | **só** o cursor e a dica (`itaipu.js:140-144`) | contorno `#f59e0b` de 3 px (`:132-133`) | cinza claro: no anel vazado a seleção **reduz** a visibilidade (`04-itaipu-selecao-vazado-acromatopsia.png`) |

---

## 10. Proposta de codificação unificada (para o usuário decidir)

### 10.1 Papel de cada cor
1. **Ardósia é contexto e quantidade neutra:** malha, divisa, coroplético, "zero", "sem dado", e a magnitude da Itaipu. Nada de ardósia como categoria de dado, salvo os neutros que já existem em obras (sem início, cadastrada).
2. **Vermelho e laranja ficam reservados à situação de obra** (parada e atrasada), como o próprio `app.css:46` já pretende ("o vermelho fica reservado às obras paradas"). Estender a reserva ao laranja.
3. **Tribunais com matizes fora da paleta de situação.** Sugestão: TCE-PR em `teal-700` (`#0f766e`) e TCU em `indigo-600` (já em uso). O validador aprova o par (ΔE 22,9 deutan, 27,6 em visão normal, os dois acima de 3:1 contra o fundo), e o número branco sobre o teal-700 fica perto de 5,5:1 (não medido no navegador). Para "ambos", duas opções: (a) manter uma 3ª cor; (b) preenchimento TCU com anel TCE-PR, que é codificação dupla e sobrevive à acromatopsia melhor que três cores de mesma luminosidade.
4. **Seleção igual nos três mapas:** anel duplo (2 px branco por dentro, 2,5 px ink-950 por fora), feito como camada separada (como `obra-foco`). Funciona por luminosidade em qualquer deficiência e sobre preenchimento claro ou escuro. Sai o âmbar da Itaipu.
5. **Passar o mouse:** o mesmo anel em versão leve (1,5 px ink-900, sem o branco) nos três mapas, mais a dica que já existe.
6. **Parada no anel dos grupos** (só registro de opções): separador branco entre os segmentos do `conic-gradient`, e/ou textura ou traço no segmento "parada", e/ou o número de paradas escrito no grupo.

### 10.2 Escala de tamanho comum (mapas de círculos)
Base comum: **referência fixa por domínio** (não o máximo do recorte, para o tamanho valer o mesmo em qualquer filtro), **multiplicador por zoom** e **raio mínimo legível de 4 px** declarado na legenda. A expressão MapLibre precisa do `zoom` no topo:

```js
// fator(z): 0,6 em z5 (celular, PR inteiro) · 1 em z6,5 (desktop) · 1,8 em z9
["interpolate", ["linear"], ["zoom"],
  5,   ["max", 3,   ["*", 0.6 * K, ["sqrt", ["get", "v"]]]],
  6.5, ["max", 4,   ["*", 1.0 * K, ["sqrt", ["get", "v"]]]],
  9,   ["max", 6,   ["*", 1.8 * K, ["sqrt", ["get", "v"]]]]]
// K = R_REF / sqrt(V_REF): apontamentos V_REF=100 → R_REF=26; Itaipu V_REF=R$ 3 bi → R_REF=30
```

O efeito nos dados reais é forte: com área de fato proporcional, **134 de 174** municípios de apontamentos e **74 de 78** da Itaipu ficam no raio mínimo. O retrato é honesto (o valor da Itaipu está quase todo em Foz), mas pouco diferencia. Por isso há duas opções:

- **Opção A, proporcional (área ∝ valor) com piso:** fiel ao texto atual da página. Legenda com 3 círculos aninhados: apontamentos 1, 10 e 90; Itaipu R$ 10 mi, R$ 100 mi e R$ 1 bi. Mais a nota "círculos menores que 4 px são mostrados com 4 px".
- **Opção B, círculos graduados em 5 classes fixas** (o mesmo conjunto de raios nos dois mapas: 4, 6, 9, 13 e 19 px em z6,5, com o mesmo fator de zoom). Cortes propostos e contagens reais:
  - Apontamentos: 1 / 2–4 / 5–9 / 10–49 / 50+ → 98 / 60 / 13 / 2 / 1 municípios.
  - Itaipu: até R$ 5 mi / 5–20 mi / 20–100 mi / 100 mi–1 bi / acima de 1 bi → 32 / 34 / 10 / 1 / 1.
  - Ganha leitura no meio da distribuição. Nesse caso o texto "a área cresce com o valor" teria de virar "o tamanho indica a faixa de valor".

Nas duas opções: preenchimento **opaco** (para o cruzamento não escurecer), contorno branco de 1 a 1,5 px como separador, pequenos por cima (já é assim), e o círculo vazado da Itaipu com um tamanho próprio, menor que o piso dos cheios (por exemplo 3 px de raio, anel de 1,5 px), para não competir com eles.

Coroplético de obras (opções, sem decisão): manter quartis, mas com classe própria para "sem dado"; ou cortes fixos (1 / 2–3 / 4–9 / 10+) para comparar entre filtros; ou normalizar por habitante (só registro).

### 10.3 Tokens de cor para mapas (proposta para `assets/app.css`, dentro de `@theme static` para o JS ler)
```css
@theme static {
  /* Contexto */
  --color-mapa-limite-municipio: var(--color-slate-400);   /* hoje #cbd5e1 / #94a3b8 soltos no JS */
  --color-mapa-limite-estado: var(--color-slate-600);      /* traço de 1,5 px; hoje não existe */
  --color-mapa-separador: var(--color-white);              /* contorno entre marcas vizinhas */
  /* Quantidade neutra (coroplético e magnitude da Itaipu) */
  --color-mapa-zero: var(--color-white);                   /* zero real: claro e com limite visível */
  --color-mapa-sem-dado: var(--color-slate-100);           /* sempre com hachura (fill-pattern) e item próprio na legenda */
  --color-mapa-faixa-1: var(--color-slate-300);
  --color-mapa-faixa-2: var(--color-slate-400);
  --color-mapa-faixa-3: var(--color-slate-500);
  --color-mapa-faixa-4: var(--color-slate-700);
  --color-mapa-magnitude: var(--color-slate-700);          /* círculos da Itaipu, opacos */
  /* Estados */
  --color-mapa-selecao: var(--color-slate-950);            /* anel externo; anel interno = separador */
  --color-mapa-foco: var(--color-slate-900);               /* passar o mouse */
  /* Tribunais (proposta; hoje amber-600 / indigo-600 / fuchsia-700) */
  --color-fonte-tcepr: var(--color-teal-700);
  --color-fonte-tcu: var(--color-indigo-600);
}
```
- Remover as variáveis `--fiscal-*` sem uso (`app.css:52-59`).
- Trocar os hex soltos do JS por `cor("--color-mapa-…")`, a função que já existe nos três arquivos.
- Validação da rampa `slate-300/400/500/700` (Tailwind 4): passa em monotonia, ΔL e matiz único. **Reprova** a ponta clara (1,33:1 contra o fundo). Mitigações possíveis: zero em branco, para a 1ª faixa contrastar com ele (não com o fundo), e limite municipal visível; ou pintar a 1ª faixa em `slate-400`.
- Desenhar as amostras da legenda **na opacidade em que o mapa pinta**, ou pintar o coroplético opaco e baixar o contraste das ruas de outro modo.

### 10.4 Legenda padrão (as três telas)
Mesmo componente, no mesmo lugar (painel recolhível dentro do mapa, como já é em obras), nesta ordem:
1. **Título com a medida e a unidade:** "Apontamentos por município (nº)", "Valor dos convênios da Itaipu por município (R$)", "Obras por município (nº)" ou "(R$ previstos)".
2. **Cor:** amostras com rótulo, só quando a cor codifica categoria. Na Itaipu (cor única), uma amostra "com convênio" (cheio) e outra "só patrocínio" (vazado).
3. **Escala de tamanho:** círculos aninhados (opção A) ou 5 círculos em linha (opção B) com os valores; a frase "tamanho mínimo: …" se houver piso.
4. **"Zero" e "sem dado"** como itens separados (coroplético). Nos mapas de círculos: "municípios sem círculo: nenhum item neste recorte".
5. **Seleção:** uma amostra do anel ("município aberto no painel").
6. **Nota de fonte e de local:** "ponto na sede do município", como já existe em texto.

---

## 11. Não verificado
- A renderização no servidor de produção (`:8011`). Só comparei os JS servidos (idênticos).
- O modo offline (fundo liso, sem fontes, `apontamentos.js:151-154`): não simulei a falta de internet.
- Os tamanhos intermediários (tablet, 1024 px) e o modo apresentação ou tela cheia.
- Hover sobre um município do coroplético sem grupo por cima: a tentativa caiu sobre um grupo (`04-obras-hover-normal.png`). O efeito de foco no município aparece em `04-obras-selecao-normal.png` (Ponta Grossa).
- O contraste do número branco sobre o teal-700 proposto e a validação no navegador das paletas propostas (só calculadas).
- Teclado e leitor de tela nos mapas (fora do escopo D).
- As combinações de filtro (`?fonte=tcu`, `?itaipu=1`, `?ano=`) quanto ao efeito da escala dependente do recorte: só a dedução pelo código (`apontamentos.js:95`, `itaipu.js:120`), sem captura.

## 12. O que mudaria a conclusão
Se o gabinete usar os mapas só em tela de desktop e só para achar Curitiba, Foz e Cascavel (e não para comparar municípios médios), a falta de proporcionalidade da área e a sobreposição no celular perdem prioridade. Nesse cenário, o conflito de cores entre os mapas (§8) passa a ser o principal achado.
