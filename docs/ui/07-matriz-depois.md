# 07 — Matriz da F1-A refeita (depois da padronização)

As mesmas linhas e colunas de `01-inventario-mapas.md` §3, com o estado de agora dos três mapas. Tudo foi **medido** no servidor de produção novo (contêiner `fiscal-ui-depois`, http://127.0.0.1:8012, `DEBUG=False`, imagem construída do worktree em `bdce9cc`), em 2026-12-09.

- Medidas: `docs/ui/capturas/depois-final/matriz.json` (script `scratchpad/pw/f4/matriz.mjs`: layout, controles, prévia ao passar o mouse sobre Foz do Iguaçu, clique, filtro, Voltar, recarregar, Esc, teclado, tela cheia, toque em 375 px, estados vazio, zero e inexistente, carregando, erro da malha, do fundo e do painel) e `docs/ui/capturas/depois-final/resultado.json` (caixas e cantos dos controles em 58 combinações de mapa, 4 larguras).
- Janela padrão: 1280×900. Toque: 375×812 com `isMobile` e `hasTouch`.
- Marcação: **igual** · **diverge porque os dados pedem** (ou por decisão registrada no `DESIGN.md`) · **pendente** (diverge sem motivo ou com motivo ainda não decidido; está na lista do fim).

Mapa 1 = obras federais (`/`), mapa 2 = apontamentos (`/apontamentos/`), mapa 3 = Itaipu (`/itaipu/mapa/`).

---

### 3.1 Moldura e layout
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Grade (1280) | `552px 384px` | `552px 384px` | `552px 384px` |
| Largura do mapa em 1280 / 1440 / 1920 | 550 / 710 / 1126 px | 550 / 710 / 1126 px | 550 / 710 / 1126 px |
| Painel | 384 px (24rem), `sticky`, `top: 80px`, rolagem própria (`max-height` 768 px) | idem | idem |
| < 1280 px | painel abaixo do mapa; com município aberto, folha sobre o mapa | idem | idem |
| Altura do mapa | 660 px | 660 px | 660 px |
| y do mapa em 1280 | 792 px | 365 px | 529 px |

**Igual**, exceto o y do mapa, que **diverge porque os dados pedem**: o mapa 1 tem filtros em cartão, 4 indicadores e o aviso de gastos acima do mapa; o 3 tem dois grupos de chips, Ano e Pesquisar.

### 3.2 Cabeçalho e título
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Sobretítulo | Obras federais no Paraná | Tribunais de contas · Paraná | Itaipu Binacional · Paraná |
| h1 | Onde há obras paradas ou atrasadas | Apontamentos que podem virar pedido de informação | Onde a Itaipu aplicou o dinheiro dos convênios no Paraná |
| Ações | Modo apresentação, Ver em lista | Modo apresentação, Ver em lista | Modo apresentação, Painel, Ver em lista |

**Igual** na estrutura; o texto e o botão "Painel" **divergem por decisão** (DESIGN §9). O `max-w-3xl` extra do mapa 3 saiu.

### 3.3 Filtros
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Quais | Situação, Região, Município, Quem executa + Mais filtros | Tribunal (chips) + "Só os que citam a Itaipu" | Tipo, destino (chips), Ano, Pesquisar |
| Como aplica | htmx (`hx-get`, `hx-push-url="true"`): o histórico ganha uma entrada (2 → 3) | link: página nova, o histórico ganha uma entrada (2 → 3) | link e formulário: idem |
| Município aberto ao filtrar | mantido: `/?categoria=todas&aberto=4108304` | mantido: `/apontamentos/?fonte=tcu&municipio=4108304` | mantido: `/itaipu/mapa/?conjunto=convenio&municipio=4108304` |
| Voltar depois do filtro | volta a `/?aberto=4108304`, painel de Foz, mapa vivo | volta a `?municipio=4108304`, painel de Foz | idem |
| "Limpar filtros" | sempre | não há (o chip "Todos os tribunais" faz o papel) | só com filtro na URL |

**Diverge porque os dados pedem** no conjunto de filtros e na forma de limpar (os chips do 2 têm a opção "todos"). O mecanismo (htmx × recarga) fica escondido de quem usa: nos três, filtrar cria entrada no histórico e mantém o município (D4c). **Igual** quanto ao efeito.

### 3.4 Resumo
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| 4 indicadores com aviso de cobertura | uma frase ("465 apontamentos (192 do TCE-PR, 273 do TCU) em 174 municípios…") | uma frase ("R$ 3,6 bi em 261 convênios…") |

**Diverge por decisão** (DESIGN §9).

### 3.5 Controles do mapa e posição
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Superior esquerdo | prévia | prévia | prévia |
| Superior direito | legenda | legenda | legenda |
| Inferior direito | Aproximar/Afastar, Enquadrar o Paraná, Tela cheia | idem | idem |
| Inferior esquerdo | escala ("100 km") e créditos compactos, recolhidos | idem | idem |
| Botões | 32 px; 44 px no toque | idem | idem |
| Gestos cooperativos | ligados | ligados | ligados |
| Rotação | desligada | desligada | desligada |
| `maxZoom` | 18 | 14 | 14 |

**Igual.** Nas 58 combinações página × estado × largura de mapa do `resultado.json`, comparadas por largura e estado, nenhuma tem um controle em canto diferente entre os três mapas. `maxZoom` **diverge porque os dados pedem** (obras pontuais com espiral × sede do município).

### 3.6 Legenda
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Lugar | dentro, superior direito, `<details>` | idem | idem |
| Aberta | 1280: não; 1920: sim | idem | idem |
| Título | Obras por município (nº) | Apontamentos por município (nº) | Convênios da Itaipu por município (R$) |
| Conteúdo | situações clicáveis com contagem, métrica (nº/valor), faixas 1 / 2–3 / 4–9 / 10+, "Nenhuma obra", anel de seleção, local aproximado | 3 cores de tribunal, 5 faixas de tamanho (1 / 2–4 / 5–9 / 10–49 / 50+), anel de seleção | 5 faixas de valor, "Só patrocínio, sem convênio", anel de seleção, nota de local |
| Com o mapa baixo | rola por dentro, nunca sob os controles | idem | idem |

**Igual** no lugar, no formato e na ordem; o conteúdo **diverge porque os dados pedem** (coroplético × círculos; cor por tribunal × cor única).

### 3.7 Dica (passar o mouse / toque / teclado)
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Mouse sobre Foz | prévia no canto superior esquerdo: "Foz do Iguaçu · 8 obras com sede aqui · R$ 55,2 mi previstos · Atrasadas 8 · Clique para abrir o município no painel." Nenhum balão flutuante | "Foz do Iguaçu · 7 apontamentos: 7 do TCU · Clique para ver os apontamentos." | "Foz do Iguaçu · R$ 2,8 bi em 108 convênios e 37 patrocínios · Clique para ver os convênios." |
| 1º toque (375) | prévia com botão "Abrir no painel" (medido em Cascavel: Foz fica sob grupos de obras no zoom inicial) | prévia com "Ver os apontamentos" | prévia com "Ver os convênios" |
| Teclado | Tab até o 1º item do ranking: 42 Tabs; o foco mostra a prévia ("Enter abre o município no painel.") | 24 Tabs; idem | 34 Tabs; idem |

**Igual** na forma; o texto **diverge porque os dados pedem**. O número de Tabs **diverge porque os dados pedem** (o mapa 1 tem 11 campos de filtro antes do mapa).

### 3.8 Clique
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| abre o painel de Foz; URL `/?aberto=4108304` por `replaceState` (histórico continua em 2); zoom não muda (5,65) | abre o painel; `?municipio=4108304`; histórico em 2; zoom igual (5,74) | idem (5,74) |

**Igual** (D1a, D4c). O nome do parâmetro **diverge por decisão**: no mapa 1, `municipio` já é filtro, e a seleção é `aberto` (DESIGN §13).

### 3.9 Painel lateral
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Largura | 384 px | 384 px | 384 px |
| Estado padrão | "Municípios com mais obras mostradas", caixa "Município", "Como ler" | "Municípios com mais apontamentos", "Município", "Como ler" | "Municípios com mais recursos dos convênios", "Município" — **sem "Como ler"** |
| Selecionado | h2, contagem, Ver em lista, "Ver Foz do Iguaçu em: …", Limpar (Esc) | idem | idem |
| Como fecha | Limpar ou Esc; o foco volta ao mapa (`canvas`) | idem | idem |
| Erro ao carregar | "Não foi possível carregar Cascavel. Ver na lista" | "Não foi possível carregar Curitiba. Ver na lista" | idem |

**Igual**, exceto "Como ler" no padrão do mapa 3: **pendente** (P1 abaixo).

### 3.10 Rodapé e data da base
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| texto sobre grupos, anel e espiral; data na **barra superior** ("Dados do Obrasgov.br de 05/12/2026"), não no rodapé | datas de coleta do TCE-PR e do TCU no rodapé | data de coleta dos PDFs e avisos no rodapé |

Conteúdo **diverge porque os dados pedem**. O lugar da data: **pendente** (P2).

### 3.11 "Ver em lista"
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Cabeçalho, carga | `/obras/` | `/apontamentos/lista/` | `/itaipu/lista/` |
| Depois de abrir Foz | `/obras/?municipio=4108304` | `/apontamentos/lista/?municipio=4108304` | `/itaipu/lista/?municipio=4108304` |
| Depois de filtrar | `/obras/?categoria=todas&municipio=4108304` | `/apontamentos/lista/?fonte=tcu&municipio=4108304` | `/itaipu/lista/?conjunto=convenio&municipio=4108304` |
| Painel | igual ao cabeçalho | igual | igual |

**Igual.**

### 3.12 URL e estado
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Seleção | `?aberto=`, `replaceState` | `?municipio=`, `replaceState` | idem |
| Filtro | empilha (htmx) | empilha (navegação) | idem |
| Recarregar | painel de Foz reaberto | idem | idem |
| Voltar | desfaz o filtro, mantém Foz, mapa vivo (nenhum erro de console) | idem | idem |
| Campos vazios na URL | não (`/?categoria=todas&aberto=4108304`) | — | — |

**Igual** (D4c); o nome do parâmetro, por decisão (3.8).

### 3.13 Teclado
Nos três: Tab chega ao ranking (42, 24 e 34 Tabs), o foco num item mostra a prévia, Enter abre o painel e o foco vai para o painel (`section#painel-municipio`); Esc limpa e devolve o foco. **Igual.**

### 3.14 Toque (375×812)
| Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|
| 1º toque: prévia com botão; botão: folha "meia" de 416 a 732 px na tela de 812 | 1º toque: prévia; botão: folha de 496 a 812 px | idem |

**Igual.** A posição da folha na tela muda com a rolagem da página (o mapa 1 está mais abaixo), não com o mapa.

### 3.15 Tela cheia
Nos três, entra em tela cheia a moldura inteira, com painel e legenda dentro. **Igual.**

### 3.16 Modo apresentação
Botão visível nos três em 1280. **Igual** (D3a).

### 3.17 Anúncio aria-live
Nos três, só `#mapa-anuncio` (`polite`), com uma frase: "Foz do Iguaçu: 8 obras com sede aqui." · "Foz do Iguaçu: 7 apontamentos." · "Foz do Iguaçu: R$ 2,8 bi em 108 convênios e 37 patrocínios." **Igual.**

### 3.18 Estado vazio
| | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Filtro sem resultado | aviso no centro "Nenhuma obra com estes filtros. Limpar filtros"; painel e anúncio dizem o mesmo | "Nenhum apontamento com estes filtros." idem | "Nenhum convênio ou patrocínio com estes filtros." idem |
| Município com zero | `?categoria=parada&municipio=4100103`: aviso no centro **e** painel "Nenhuma obra em Abatiá com estes filtros." | `?municipio=4100103`: painel "Nenhum apontamento em Abatiá com estes filtros." | painel "Nenhum convênio ou patrocínio em Abatiá…" |
| Código inexistente (`9999999`) | **ignorado em silêncio**: Paraná inteiro, sem aviso | "Não há município do Paraná com o código 9999999." e o padrão | idem |

Filtro sem resultado: **igual**. Município com zero: o aviso no centro do mapa 1 **diverge porque o mecanismo pede** (lá `municipio` é filtro e o recorte fica vazio). Código inexistente: **pendente** (P3).

### 3.19 Carregando
Nos três, ao carregar: `data-estado="carregando"`, `aria-busy="true"`, véu "Carregando o mapa…". **Igual.**

### 3.20 Erro
| Caso | Mapa 1 | Mapa 2 | Mapa 3 |
|---|---|---|---|
| Malha bloqueada | véu "Não foi possível carregar o mapa. Ver os mesmos dados na lista" (`/obras/`) | idem (`/apontamentos/lista/`) | idem (`/itaipu/lista/`) |
| Fundo OpenFreeMap bloqueado | mapa pronto com as camadas próprias (11) | idem (6) | idem (7) |
| Painel bloqueado | "Não foi possível carregar {município}. Ver na lista" | idem | idem |

**Igual.**

### 3.21 Constantes
`maxBounds [[-62,-33],[-40,-16]]`, `minZoom 4.5`, rotação desligada, linha dos municípios `rgb(144,161,185)` com 0,4 px nos três; vêm de `mapa-base.js`. `maxZoom` 18 × 14, pelos dados. **Igual.**

---

## Área clicável dos círculos (bug 13)

Fração dos pixels do círculo que abrem o próprio município, com a tolerância de 8 px, em 1280 px (zoom 5,74). Fonte: `matriz.json`, campo `areaClicavel`.

| Mapa | Município | Raio | Fração | O centro abre o município? |
|---|---|---|---|---|
| Apontamentos | Curitiba | 15,2 px | 69 % (antes: 19 %) | sim |
| Apontamentos | Foz do Iguaçu | 7,2 px | 100 % | sim |
| Itaipu | Curitiba | 4,8 px | 100 % | sim |
| Itaipu | Foz do Iguaçu | 15,2 px | 81 % | **não**: um círculo menor por cima (Santa Terezinha de Itaipu, no relatório 02) |

## Diferenças que sobram sem justificativa (pendentes)

| # | Diferença | Por que não foi resolvida aqui |
|---|---|---|
| P1 | O painel padrão da Itaipu não tem "Como ler" (os outros dois têm) | Pede texto novo sobre como ler o mapa da Itaipu; o tom e o conteúdo são do usuário |
| P2 | A data da base do mapa de obras fica na barra superior; nos outros dois, no rodapé da moldura | Pôr a data no rodapé é acréscimo de conteúdo, e tirar da barra muda as outras páginas de obras; decidir onde ela fica |
| P3 | `/?municipio=9999999` é ignorado em silêncio no mapa de obras; os outros dois avisam "Não há município do Paraná com o código 9999999." | No mapa 1, `municipio` é campo do formulário de filtro e um valor inválido é descartado pela validação; avisar muda o tratamento do filtro (comportamento) |
| P4 | No mapa da Itaipu, o centro do círculo de Foz abre outro município | Os círculos menores ficam por cima de propósito, para continuarem clicáveis; inverter tira área deles. Caminhos alternativos: ranking e caixa "Município" |
| P5 | Chegando ao mapa de obras pelo link "Ver Foz do Iguaçu em: Obras federais", o município entra como **filtro** (`?municipio=`), não como seleção (`?aberto=`), ao contrário do clique no próprio mapa | É o que D2b escreveu (`?municipio=` nos links); se a intenção é abrir sem filtrar, o link passa a `?aberto=`: decisão do usuário |
| P6 | No celular, ao chegar a um mapa com o município já aberto (link do painel ou URL), a folha fica abaixo da dobra; é preciso rolar até o mapa | Rolar a página sozinho na chegada muda o comportamento; decisão do usuário |
