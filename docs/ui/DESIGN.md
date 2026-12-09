# DESIGN — Fiscal de Obras

Contrato de interface. Esta versão tem só a seção **Mapas**. Aprovado pelo usuário em 2026-12-08, junto com as decisões abaixo. Onde o texto diz "**→ Dn**", vale a decisão registrada no quadro.

### Decisões tomadas (2026-12-08)
| | Decisão | Escolha |
|---|---|---|
| D1 | O que o clique faz | **(a) abre o painel nos três**; no mapa de obras, o painel do município tem "Ver só este município", que filtra |
| D2 | Trocar de mapa | **(b) o município vai junto pela URL**; o enquadramento não |
| D4 | Histórico | **(c) empilhar os filtros, substituir a seleção**: o Voltar desfaz filtro, e clicar em município não cria entrada |
| D5 | Lista de municípios | **(a) "Municípios com mais …" e uma caixa de busca no estado padrão do painel dos três** |
| D6 | Celular, < 1280 px | **(b) folha inferior sobre o mapa** |
| D7 | Tamanho dos círculos | **(b) 5 faixas fixas**, os mesmos raios nos dois mapas, crescendo com o zoom; o texto passa a ser "o tamanho indica a faixa" |
| D8 | Cor dos tribunais | **(a) TCE-PR em `teal-700`**, TCU em índigo |
| D3 | Modo apresentação | **(a) nos três**, na moldura comum |
| D9 | Obra em mais de um município | **(b) manter a contagem pela sede e trocar o rótulo** ("N com sede aqui; M também passam por aqui") |
| D10 | Sobre os dados | **incluir TCE-PR, TCU e os PDFs da Itaipu**, uma seção por fonte com a data da última coleta (texto a revisar pelo usuário) |
| D11 | Fonte | **empacotar a Inter** (woff2 servido pelo site, com `tnum`) |

Base de evidência: `01-inventario-mapas.md` (matriz dos três mapas), `02-bugs.md`, `03-auditoria-visual.md`, `04-cartografia.md`, consolidados em `bugs.md` e `auditoria-visual.md`.

---

## Mapas

### Princípio

Os três mapas (obras federais `/`, apontamentos `/apontamentos/`, Itaipu `/itaipu/mapa/`) são **instâncias de uma só base**. Trocar de contexto não pode exigir reaprender a tela. Mudam só:
- os **dados**;
- a **codificação visual** (coroplético com pontos, ou círculos);
- os **textos**.

Ficam iguais a moldura, os controles, a gramática de interação, o lugar e o formato da legenda, o painel e o "ver em lista".

Hoje, a maioria das 21 linhas da matriz (01 §3) diverge sem motivo, no todo ou em parte. São elas: §3.1 moldura, 3.3 mecanismo de filtro, 3.5 controles, 3.6 lugar da legenda, 3.7 dica, 3.9 painel, 3.10 data da base, 3.11 ver em lista, 3.12 URL, 3.13 teclado, 3.14 toque, 3.15 tela cheia, 3.16 modo apresentação, 3.17 aria-live e 3.18 estado vazio. O objetivo da F3 é zerar essas divergências, ou justificar cada uma aqui.

### 1. Moldura (invariante)

```
┌───────────────────────────── page_header (base.html) ─────────────────────────────┐
│ sobretítulo · h1 · subtítulo                [ação do contexto] [Ver em lista ↗]    │
├────────────────────────────────────────────────────────────────────────────────────┤
│ filtros (mesmo lugar e mesma forma de aplicar) · resumo em uma linha               │
├──────────────────────────────────────────────────────┬─────────────────────────────┤
│ ┌ prévia ─────────┐                   ┌ legenda ▾ ┐  │ PAINEL (--largura-painel)   │
│ │ município/ponto │                   │ título    │  │  estado padrão: resumo +    │
│ │ números         │                   │ cor/tam.  │  │  municípios com mais itens  │
│ └─────────────────┘                   └───────────┘  │  estado selecionado:        │
│                       MAPA                           │  município, Ver em lista,   │
│                                                      │  itens · [× Limpar] (Esc)   │
│ escala · ⓘ créditos              [+][−][⌖][⛶]       │                             │
├──────────────────────────────────────────────────────┴─────────────────────────────┤
│ rodapé: como ler · fonte e data da coleta · N itens fora do mapa (→ lista)          │
└────────────────────────────────────────────────────────────────────────────────────┘
```

| Elemento | Regra | Hoje |
|---|---|---|
| Grade | `xl:grid-cols-[minmax(0,1fr)_var(--largura-painel)]` nos três | 20, 26 e 28rem (01 H1) |
| Largura do painel | **24rem** (token `--largura-painel`). Cabe o ranking do mapa 1 e os itens dos mapas 2 e 3; o mapa fica com cerca de 550 px em 1280 px | — |
| Altura do mapa | `.fiscal-mapa` atual: `max(34rem, 100dvh − 15rem)` | já igual |
| Painel ao rolar | `xl:sticky` com `top: var(--altura-topo)` e rolagem própria com `max-height: var(--altura-painel)`, **sempre** com `relative` (bug 5) | sticky só nos mapas 2 e 3 |
| Abaixo de 1280 px | o painel vai para baixo do mapa, como hoje; o que acontece ao selecionar **→ D6** | o painel abre fora da vista (bug 11) |
| Tela cheia | entra em tela cheia a **moldura inteira**: mapa, prévia, legenda e painel (`FullscreenControl({container: moldura})`) | só o canvas (bug 10) |

### 2. Controles: posição fixa nos três

| Canto | Conteúdo |
|---|---|
| Superior esquerdo | **prévia**: cartão com o município ou ponto sob o cursor, foco ou primeiro toque |
| Superior direito | **legenda** recolhível (`<details>`); começa aberta só quando o **mapa** tem pelo menos 50rem de largura (prévia e legenda lado a lado com uma faixa livre, cobrindo no máximo um quarto do mapa), e recolhida no resto, inclusive em 1280 px, onde o mapa tem cerca de 550 px. Aberta, nunca passa por baixo dos controles de baixo: termina acima da pilha de zoom, Enquadrar e tela cheia e rola por dentro quando não cabe (§13) |
| Inferior direito | grupo único: zoom +/−, **Enquadrar o Paraná** e tela cheia |
| Inferior esquerdo | **escala** métrica e créditos **compactos e recolhidos** depois do primeiro `idle` |

É o arranjo do mapa 1, que já resolve a disputa pelos cantos de cima (`mapa.js:616-625`). Botões de 32 px, que viram 44 px com `pointer: coarse`, como já é hoje (`app.css:222-224`). Gestos cooperativos fora da tela cheia e do modo apresentação. Rotação desligada.

O `maxZoom` pode variar: 18 em obras, onde há pontos com espiral de perto, e 14 nos outros, onde o ponto é a sede do município. Varia porque os dados pedem.

### 3. Gramática de interação

| Gesto | Efeito, igual nos três |
|---|---|
| **Passar o mouse** sobre um município ou marca | prévia no cartão do canto superior esquerdo (não um popup flutuante) e contorno leve de foco na marca |
| **Clique** | seleção **→ D1** (abre o painel, ou filtra) |
| **Toque** | 1º toque: prévia com um botão de ação. 2º toque, ou o botão: o mesmo efeito do clique. É o que o mapa 1 já faz (`mapa.js:534`) |
| **Teclado** | Tab chega à lista de municípios do painel (**→ D5**). O foco num item mostra a prévia no mapa; Enter equivale ao clique. Os grupos e pontos do mapa 1 continuam focáveis |
| **Esc** | limpa a seleção (o painel volta ao estado padrão), fecha o balão e devolve o foco a quem abriu |
| **Enquadrar** | volta ao Paraná inteiro sem limpar filtro nem seleção |

**Seleção:** fica marcada no mapa por um **anel duplo**: branco por dentro e `--color-mapa-selecao` por fora. É legível por luminosidade em qualquer deficiência de cor (04 §10.1). Sai o âmbar da Itaipu, que fica com 1,93:1.

### 4. Painel

| Estado | Conteúdo, mesma ordem nos três |
|---|---|
| Padrão (nada selecionado) | resumo do recorte e "Municípios com mais …", com links (**→ D5**); "Como ler" recolhível |
| Carregando | "Carregando {município}…" no lugar do conteúdo; `aria-busy` |
| Selecionado | `h2` com o município, a contagem com os filtros, **"Ver em lista"** com município e filtros, os itens e o botão **× Limpar** (equivale a Esc) |
| Município sem itens | "Nenhum {item} em {município} com estes filtros." e "Ver todos os municípios" |
| Erro | "Não foi possível carregar {município}." com link para a lista filtrada |

### 5. "Ver em lista" e URL

- **Invariante:** todo link para a lista (no cabeçalho, no painel e no rodapé) leva **o recorte que está na tela**, filtros e município. Ele é **atualizado** a cada troca, seja por htmx ou por seleção (bugs 4, 8). O mesmo vale para "Ver no mapa" na lista e para "Painel" na Itaipu.
- **Invariante:** filtros e seleção ficam na URL. Recarregar e colar a URL em aba nova restauram filtros, seleção e enquadramento. Números de município sempre com `unlocalize` ou `{% querystring %}`. Campos vazios não entram na URL (bug 32).
- Se o clique cria entrada no histórico, e o que o Voltar faz: **→ D4**.

### 6. Estados do mapa

| Estado | Regra |
|---|---|
| Carregando | véu "Carregando o mapa…" com `aria-busy="true"` na moldura; o mesmo véu "Atualizando…" ao filtrar (o de hoje, `app.css:75-85`) |
| Erro na malha | mensagem dentro da moldura: "Não foi possível carregar o mapa." com link "Ver os mesmos dados na lista" (bug 6) |
| Fundo indisponível | fundo liso (`estiloOffline`, como hoje), sem aviso |
| Filtro sem resultado | aviso no centro do mapa: "Nenhum {item} com estes filtros." e "Limpar filtros". O painel e o anúncio dizem o mesmo; nenhum texto manda passar o mouse ou clicar (bug 22) |
| Itens sem coordenada | linha no rodapé: "N {itens} não aparecem no mapa (sem local). Estão na lista." |

### 7. Acessibilidade

- **Um anúncio por mapa:** `#mapa-anuncio`, `sr-only`, `aria-live="polite"`, com uma frase curta como "Mostrando 308 obras com estes filtros." ou "Curitiba: 91 apontamentos.". O painel **não** é região viva (bug 23).
- Foco preservado nas trocas por htmx, com `id` estável nos controles (bug 15). `scroll-padding-top: var(--altura-topo)` para o foco não sumir sob a barra (bug 17).
- O mapa continua `role="region"` com rótulo que aponta para a lista equivalente.
- Cor nunca é o único canal. A situação sempre vem com texto. Nos anéis dos grupos, um separador branco entre os segmentos (bug 18).

### 8. Legenda padrão (mesmo componente nos três, no canto superior direito)

Ordem:
1. **Título com medida e unidade**: "Obras por município (nº)" ou "(R$ previstos)"; "Apontamentos por município (nº)"; "Convênios da Itaipu por município (R$)".
2. **Cor**: só quando a cor codifica categoria, com rótulo, contagem e, no mapa 1, clique para ocultar.
3. **Escala de tamanho** (mapas de círculos) **→ D7**.
4. **"Zero" e "sem dado"** como itens separados.
5. **Amostra do anel de seleção.**
6. **Nota de local**: "ponto na sede do município" ou "local aproximado".

As amostras são pintadas **na opacidade em que o mapa pinta** (04 #9).

### 9. O que cada mapa pode variar

| | Obras federais | Apontamentos | Itaipu |
|---|---|---|---|
| Codificação | coroplético (nº ou valor) com pontos e grupos por situação | círculos proporcionais, cor por tribunal | círculos proporcionais, cor única; vazado = só patrocínio |
| Filtros | Situação, Região, Município, Quem executa, Mais filtros | Tribunal, "Só os que citam a Itaipu" | Tipo, destino, Ano, Pesquisar |
| Ação do cabeçalho | Modo apresentação (**→ D3**) | — | Painel |
| Conteúdo do painel selecionado | **→ D1** | apontamentos do município | instrumentos do município e obras paralisadas do TCE-PR que citam a Itaipu |
| Resumo | 4 KPIs com aviso de cobertura | uma frase | uma frase |
| `maxZoom` | 18 | 14 | 14 |
| Textos e unidades | próprios | próprios | próprios |

O mecanismo de filtro (htmx com troca parcial no mapa 1, recarga nos mapas 2 e 3) não aparece para quem usa, exceto no histórico. Fica atrelado a **D4**.

### 10. Tokens novos em `assets/app.css`

Layout, em `@theme`:
```css
--largura-painel: 24rem;                 /* hoje 20/22/26/28rem soltos */
--altura-topo: 5rem;                     /* hoje h-16 e top-20; também scroll-padding-top */
--altura-painel: min(calc(100dvh - 8rem), 48rem);
--shadow-overlay: …;                     /* unifica as 5 sombras de painel, popup, controles, segmentado e anel */
```

Cores dos mapas, em `@theme static` porque o JS lê. Os hex soltos de `mapa.js`, `apontamentos.js` e `itaipu.js` passam a vir de `cor("--color-mapa-…")`:
```css
--color-mapa-limite-municipio: var(--color-slate-400);
--color-mapa-limite-estado: var(--color-slate-600);   /* novo: traço do PR nos três */
--color-mapa-separador: var(--color-white);
--color-mapa-zero: var(--color-white);
--color-mapa-sem-dado: var(--color-slate-100);        /* com hachura e item na legenda */
--color-mapa-faixa-1 … -4: slate-300 / 400 / 500 / 700;
--color-mapa-magnitude: var(--color-slate-700);       /* círculos da Itaipu */
--color-mapa-selecao: var(--color-slate-950);
--color-mapa-foco: var(--color-slate-900);
```

- **Saem** as variáveis `--fiscal-*` (`app.css:52-59`), que nada lê (04 #11).
- **`--color-fonte-tcepr`:** a troca de `amber-600` por `teal-700` (sai do laranja de "atrasada") é **→ D8**.
- Também entram, para as outras páginas (03, "Tokens que faltam"): cor do anel de foco, `--color-alerta-*`, utilitário `fiscal-sobretitulo` e `shadow-box` como utilitário.

### 11. Arquitetura proposta

**Módulo ES comum:** `obras/static/obras/js/mapa-base.js`, importado por caminho relativo (`import … from "./mapa-base.js"`). Isso funciona hoje com o whitenoise sem manifesto (02, "Diferenças"). Ele concentra o que hoje está copiado: 42 linhas idênticas nos três arquivos, e 109 das 161 linhas de `apontamentos.js` repetem `itaipu.js` (01 §4).

```js
export const ESTILO_FUNDO, LIMITES_PR, PT;
export function cor(token, reserva);                       // oklch → rgb, já existe 3×
export async function criarMapa(moldura, { maxZoom });     // opções, fundo/offline, controles nos cantos fixos,
                                                           // escala, créditos recolhidos, Enquadrar, tela cheia da moldura
export function estados(moldura);                          // .carregando() .erro(urlLista) .vazio(texto) .pronto()
export function interacao(mapa, { camadas, previa, selecionar, limpar });
                                                           // hover → prévia, toque em 2 passos, Esc, foco vindo da lista
export function selecao(mapa, fonte);                      // feature-state + anel duplo
export function anunciar(texto);                           // #mapa-anuncio
export function sincronizarLinks(moldura, params);         // "Ver em lista", filtros e Painel acompanham o recorte
export function legenda(moldura, { titulo, cores, tamanhos, notas });
```

Cada mapa fica só com a sua fonte de dados, as camadas, o conteúdo da prévia e os textos. Mantém-se a recusa do estilo remoto (`estiloRecusado`) e o `MOVIMENTO = 0` com movimento reduzido.

**Componente Cotton da moldura:** `templates/cotton/mapa/moldura.html`, usado como `<c-mapa.moldura>`.
```django
<c-mapa.moldura id="mapa-apontamentos" rotulo="Mapa de apontamentos por município"
                :url_lista="url_lista" js="obras/js/apontamentos.js">
  <c-slot name="painel_padrao">…ranking…</c-slot>
  <c-slot name="rodape">{% include "apontamentos/_coletas.html" %}</c-slot>
</c-mapa.moldura>
```
- **Desenha:** grade, mapa, prévia, legenda, painel com os estados da §4, anúncio, rodapé e os véus de estado.
- **Componentes menores** que 03 pediu, usados também nas listas: `<c-chip-filtro>` e `<c-vazio>`.

### 12. Ordem da F3 (depois do OK)

1. **Linha de base:** capturas de cada mapa nos 4 tamanhos e estados. As de 1280 e 375 px já existem (`capturas/01-prancha-*`).
2. **Bugs que não dependem de decisão**, cada um em commit próprio, com teste quando der: em ordem, os bugs 2, 4, 5, 3, 20, 7, 6 e 15. Os testes entram em `apontamentos/tests/test_telas.py` e nos equivalentes novos em `obras/tests` e `itaipu/tests`.
3. **`mapa-base.js`, tokens e `<c-mapa.moldura>`**, adotados primeiro em **apontamentos**, depois na **Itaipu** e por fim em **obras**. A cada mapa: comparação com a linha de base e `python manage.py test`.
4. **Bugs que dependem das decisões**, conforme as respostas.
5. **F4:** axe sem violação séria ou crítica, console limpo em produção (contêiner novo no 8012; o 8011 ficou como o "antes"), prancha antes e depois, matriz refeita, contagem de linhas duplicadas e roteiro de teste com uma pessoa do gabinete. Resultado em `07-verificacao-final.md`.

### 13. O que a implementação acrescentou (F3 e F4)

Regras que não estavam escritas acima e que quem usa ou mantém o site precisa conhecer. Cada uma vem com o lugar no código.

| Regra | Como funciona | Onde |
|---|---|---|
| **Legenda aberta só com o mapa ≥ 50rem** | A legenda começa aberta se o **mapa** (não a janela) tem pelo menos 50rem (800 px): prévia (16,5rem) e legenda (17rem) cabem lado a lado com uma faixa livre. Em 1280 px o mapa tem cerca de 550 px e ela começa recolhida; em 1920 px, aberta. Com o recorte vazio, começa recolhida | `obras/static/obras/js/mapa-base.js:30-35`, `:241-245` |
| **Legenda nunca sob os controles** | O canto de cima à direita termina acima dos 4 botões de baixo (32 px, ou 44 px no toque, mais as margens); a legenda fica mais curta e rola por dentro. Com a folha do celular aberta, o limite sobe junto com ela | `assets/app.css`, regra `.fiscal-mapa .maplibregl-ctrl-top-right` |
| **`?aberto=` no mapa de obras** | `?aberto=<código>` abre o painel do município **sem filtrar** (é a seleção, D1a); `?municipio=` continua sendo **filtro** (muda indicadores, mapa e lista). O clique no mapa e no ranking grava `aberto`, por `replaceState` (D4c). Nos mapas 2 e 3, `?municipio=` é a seleção, porque lá não há filtro de município | `obras/views.py:215-220` |
| **Tolerância de 8 px no toque e no clique** | Se nenhuma marca está exatamente sob o ponto, vale a mais próxima numa caixa de 8 px em volta (distância à borda do círculo). Onde já havia marca no ponto, ganha a de cima, como antes | `mapa-base.js:511-527` (`marcaSob`) |
| **1º toque desloca o mapa se a prévia cobre o ponto** | No celular, a prévia do 1º toque ocupa boa parte do mapa; se ela cobre o ponto tocado, o mapa anda o mínimo (no eixo que couber) para o ponto sair de baixo dela, e o 2º toque cai no município | `mapa-base.js:592-607` |
| **O painel que se refaz fica com o foco** | Quem abriu pelo painel (ranking, caixa de município) ou estava nele quando ele se refaz (ex.: "Ver só este município") recebe o foco no próprio painel, e não no `body` (bug 15) | `mapa-base.js:438-449` |
| **Cortes fixos do coroplético** | Nº de obras: **1 / 2–3 / 4–9 / 10+**. Valor previsto: **até R$ 1 mi / 1–5 / 5–20 / 20 mi+**. "Nenhuma obra" e, no modo valor, **"sem valor informado"** (hachura) são classes à parte. O mesmo tom vale o mesmo em qualquer filtro | `obras/static/obras/js/mapa.js:16-24`, `:336-346` |
| **Painel padrão da Itaipu conta municípios** | Sem município aberto, o painel diz "N municípios com convênio e M só com patrocínio" (com os filtros, "…, com os filtros escolhidos"), em vez de um valor em reais | `itaipu/templates/itaipu/_painel_padrao.html:11` |
| **Mesmo município nos outros mapas (D2b)** | O painel de um município tem "Ver {município} em: …" com os outros dois mapas e `?municipio=`. Ao chegar no mapa de obras por esse link, o município entra como **filtro** (não como `aberto`) | `obras/templates/obras/_municipio.html:25`, `apontamentos/…/_municipio.html:13`, `itaipu/…/_municipio.html:13` |
| **A fonte é a Inter (D11)** | woff2 variável servido pelo site (`obras/static/obras/fonts`), com `font-display: swap`, preload do subconjunto latin e `tnum` nos números. É mais larga que as fontes do sistema: a legenda aberta tem 17rem, o menu lateral 12 px de margem, títulos usam `text-wrap: balance` e parágrafos `pretty`. A página 500 é autônoma e usa a pilha do sistema, de propósito | `assets/app.css:21-36`, `templates/base.html:10`, `templates/500.html` |

---

## Decisões para o usuário

Cada decisão muda comportamento (o que um clique faz, o que a URL guarda, o que se vê) e por isso é sua. Onde há uma recomendação, ela vem marcada; a escolha continua sendo sua.

### D1 — O clique filtra (como no mapa 1) ou abre o painel (como no 2 e no 3)?
- **(a) Abrir o painel nos três.** No mapa 1, o painel mostraria o município (números por situação, as maiores obras) com o botão "Ver só este município", que aplica o filtro. É o que o toque do mapa 1 já faz em dois passos.
  - **Prós:** uma gramática só; o clique não altera os KPIs nem o mapa sem querer; o caminho por teclado fica igual nos três.
  - **Contras:** no mapa 1, filtrar passa a custar dois cliques; o painel do mapa 1 precisa de um conteúdo de município que hoje não existe.
- **(b) Filtrar nos três.** O clique nos mapas 2 e 3 vira filtro (`?municipio=`), enquadra o município, e o painel lista os itens.
  - **Prós:** o recorte vale para tudo (resumo, lista, "ver em lista"); um clique.
  - **Contras:** nos mapas 2 e 3, explorar vizinhos fica mais lento (cada clique refaz o recorte); a spec de apontamentos pede "lista lateral do município clicado" (`docs/superpowers/specs/2026-12-02-mapa-apontamentos-design.md:56-57`).
- **(c) Híbrido declarado.** O clique seleciona e abre o painel nos três. Nos três, o painel tem "Filtrar por este município", e o enquadramento acompanha a seleção.
  - **Prós:** igual a (a), mais enquadrar.
  - **Contras:** o enquadramento automático pode desorientar quem está comparando vizinhos.
- *Recomendação do orquestrador:* **(a)**, porque é a que menos muda o que já funciona nos mapas 2 e 3 e reaproveita o toque do mapa 1.

### D2 — Ao trocar de mapa, o município selecionado e o enquadramento vão junto?
- **(a) Não** (como hoje). **Pró:** cada mapa abre no Paraná inteiro, previsível. **Contra:** "ache Foz nos três mapas" exige achar Foz três vezes.
- **(b) O município vai junto pela URL** (`?municipio=4108304` nos links do menu e numa barra "Ver Foz do Iguaçu em: Obras · Apontamentos · Itaipu" no painel). O enquadramento não vai.
  - **Prós:** atende direto o roteiro de teste; é explícito, porque o link diz o que leva.
  - **Contras:** mais um elemento no painel.
- **(c) Município e enquadramento vão junto** (estado guardado na sessão do navegador).
  - **Pró:** continuidade total.
  - **Contra:** estado escondido; quem abre o link de outra pessoa vê outra coisa.
- *Recomendação:* **(b)**.

### D3 — O modo apresentação vale para os três?
- **(a) Sim, na moldura comum.** **Prós:** a spec da Itaipu cita apresentação ao vivo (`portal-itaipu-design.md:7`); custo baixo depois da moldura. **Contra:** mais um botão no cabeçalho dos mapas 2 e 3.
- **(b) Só no mapa 1**, como hoje. **Pró:** nada muda. **Contra:** é uma divergência que fica.

### D4 — Histórico: o que o Voltar faz?
Hoje o mapa 1 empilha cada filtro (`pushState`) e o Voltar quebra o mapa (bug 1). Os mapas 2 e 3 só substituem a URL (`replaceState`), e o Voltar sai da página.
- **(a) Empilhar filtros e seleção nos três; o Voltar desfaz o último passo.** O mapa é recriado na restauração.
  - **Pró:** o Voltar funciona como "desfazer".
  - **Contras:** muitas entradas no histórico; mais código para restaurar.
- **(b) Substituir nos três (`replaceState`); o Voltar sai do mapa.**
  - **Prós:** simples e robusto; acaba de vez com a classe de bugs 1 e 2.
  - **Contra:** quem usa o Voltar para desfazer um filtro sai da página.
- **(c) Empilhar só os filtros e substituir a seleção.**
  - **Pró:** meio-termo.
  - **Contra:** duas regras para explicar.
- Em qualquer opção, o conserto do bug 2 (`Vary` e restauração com página inteira) entra.

### D5 — Lista de municípios no painel (caminho por teclado e por nome)
- **(a) "Municípios com mais …" no estado padrão do painel dos três**, como o ranking do mapa 1, com os 10 primeiros e uma caixa para buscar município (o `c-campo-select` que já existe).
  - **Prós:** resolve o teclado (bug 12) e "ache Foz" sem mirar no mapa; o mesmo padrão do mapa 1.
  - **Contra:** o painel padrão dos mapas 2 e 3 deixa de ser só uma instrução.
- **(b) Só a caixa de busca de município**, sem ranking.
  - **Pró:** mais enxuto.
  - **Contra:** perde a visão "onde há mais".
- *Recomendação:* **(a)**.

### D6 — No celular (< 1280 px), o que acontece ao selecionar?
- **(a) Rolar a página até o painel**, com "Voltar ao mapa".
  - **Pró:** mínimo.
  - **Contra:** perde o mapa de vista.
- **(b) Folha inferior sobre o mapa** (meia altura, arrastável).
  - **Prós:** mapa e detalhe juntos; padrão conhecido em celular.
  - **Contra:** mais código.
- **(c) Prévia no mapa com "Ver detalhes"**, que rola até o painel.
  - **Pró:** mantém o toque em dois passos.
  - **Contra:** igual a (a) no segundo passo.

### D7 — Escala de tamanho dos círculos
Hoje o raio é fixo em pixels, a área não é proporcional, embora o texto diga que é, e a escala muda com o filtro (bugs 13, 14).
- **(a) Área proporcional ao valor**, com piso de 4 px, escala por zoom e referência fixa por domínio. A legenda tem três círculos aninhados.
  - **Prós:** fiel ao texto atual; honesto.
  - **Contra:** 134 de 174 municípios de apontamentos e 74 de 78 da Itaipu ficam no piso (o retrato vira "Foz e o resto").
- **(b) Círculos graduados em 5 classes fixas**, os mesmos raios nos dois mapas. A legenda tem 5 círculos com as faixas, e o texto passa a ser "o tamanho indica a faixa".
  - **Prós:** lê-se o meio da distribuição; vale igual entre filtros.
  - **Contra:** perde a proporção exata.
- Cortes propostos e contagens reais em 04 §10.2. O coroplético do mapa 1 tem a mesma escolha (quartis do recorte ou cortes fixos).

### D8 — Cores dos tribunais
O laranja do TCE-PR é quase igual ao laranja de "atrasada" (ΔE de 0,9 em protanopia), e o branco sobre ele fica abaixo de 4,5:1.
- **(a) TCE-PR em `teal-700`**, mantendo TCU em índigo. **Prós:** sai do laranja reservado à situação; passa no contraste (calculado, não renderizado). **Contra:** muda a identidade visual já vista pelo gabinete.
- **(b) Manter o âmbar e escurecer** (`amber-800`) para o contraste. **Pró:** mudança mínima. **Contra:** o conflito com "atrasada" continua.
- Para "os dois tribunais": uma 3ª cor, como hoje, ou preenchimento TCU com anel TCE-PR (04 §10.1).

### D9 — Obra ligada a mais de um município
O painel e o ranking contam pelo município principal; o indicador conta todos os municípios ligados. Em Santa Cruz de Monte Castelo, dá 10 contra 11 (bug 21).
- **(a) Contar em todos os municípios ligados.** **Pró:** bate com o filtro. **Contra:** somar os municípios passa do total.
- **(b) Manter e trocar o rótulo** ("10 com sede aqui; 1 também passa por aqui"). **Pró:** explícito. **Contra:** texto a mais.

### D10 — Sobre os dados
Incluir TCE-PR, TCU e os PDFs da Itaipu, hoje só nos rodapés de 12 px? É decisão de conteúdo (03 C6).

### D11 — Fonte
Empacotar a Inter (woff2 em `obras/static`, com `tnum`) ou declarar a pilha do sistema? Hoje a Inter é declarada e nunca carregada; no Windows sai a Segoe UI (03 C3).
