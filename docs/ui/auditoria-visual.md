# Auditoria visual de todas as páginas (F2)

Síntese de `03-auditoria-visual.md` (qualidade visual e acessibilidade; 10 páginas, 46 estados, axe em 56 combinações, 144 capturas `capturas/03-*`) e de `04-cartografia.md` (codificação dos mapas; 54 capturas `capturas/04-*`). Os bugs de quebra estão em `bugs.md`. Aqui ficam a nota geral, o que muda a leitura da tela e o que manter.

**Severidade:** bloqueia · atrapalha · acabamento.

## Nota geral

Pela rubrica `impeccable audit`, o site tem **12/20**: acessibilidade 2, desempenho 3, temas e tokens 2, responsivo 2, integridade 3 (03, "Pontuação"). A linguagem visual é própria do produto e coerente: selo de fonte em todo número, situação com ícone e texto, ardósia neutra com cor só para dado. O problema não é o estilo. É a **deriva entre páginas irmãs**: o mesmo padrão refeito à mão de três jeitos, nos mapas, nas listas e nos detalhes.

## axe-core (produção, 8011)

- **Em todas as páginas:** `color-contrast` (sério), 4 nós, nos títulos de grupo do menu, a 2,63:1 (bugs #16).
- **Lista de apontamentos:** até 25 nós por causa do selo TCE-PR, a 3,19:1.
- **Mapa da Itaipu:** `link-in-text-block` (sério), 3 nós, nos créditos abertos.
- **Lista da Itaipu:** `heading-order` (moderado).
- **Nenhuma violação crítica.** A tabela página × estado completa está em 03, "Tabela axe-core".
- **Meta da F4:** zero sérias e zero críticas. Os 4 nós do menu vêm do kit (`django_cotton_ui`, `navlist/group.html:37`); a correção entra por cima, no projeto, sem editar o pacote.

## Achados que mudam a leitura

### Consistência entre páginas irmãs (atrapalha)
- **Mapas:** três larguras de painel (20, 26 e 28rem), legenda em três lugares (dentro do mapa, abaixo dele, ausente), controles em cantos diferentes, créditos abertos ou fechados, data da base na barra superior num mapa e no rodapé nos outros dois. Matriz completa em 01 §3; a proposta está em `DESIGN.md`.
- **Listas:** a de obras é tabela com ordenação e "linhas por página". As de apontamentos e da Itaipu são artigos com outra paginação e outros filtros (formulário, chips ou chips com formulário). A Itaipu usa `select` nativo e as obras usam `c-campo-select` (03 A10).
- **Detalhes:** o de obra tem caminho, duas colunas, `c-ui.alert` e selo de fonte por cartão. O de instrumento tem uma coluna, `h1` truncado em 120 caracteres (esconde o beneficiário), alerta laranja feito à mão e nenhum selo (03 C5).
- **Painel da Itaipu × Sobre os dados:** o Sobre não tem sobretítulo e só explica Obrasgov.br e o Portal. TCE-PR, TCU e os PDFs da Itaipu aparecem só nos rodapés de 12 px (03 C6). Incluir essas fontes no Sobre é **decisão de conteúdo** (D10).

### Codificação dos mapas (atrapalha)
- **A mesma cor diz coisas diferentes entre os mapas:**
  - laranja é "atrasada" (obras), "TCE-PR" (apontamentos) e "selecionado" (Itaipu); atrasada e TCE-PR ficam praticamente iguais em protanopia, com ΔE de 0,9;
  - azul é "em execução" e "TCU";
  - ardósia escura é "sem início", "tem valor de convênio" e "selecionado".
  
  Tabela cor → significado em 04 §8.
- **A escala é recalculada a cada filtro:** o mesmo tamanho ou tom não vale o mesmo entre recortes (04 #6).
- **Nenhum mapa de círculos mostra escala de tamanho.** A Itaipu não tem nenhuma amostra de legenda. No mapa de obras, as amostras do coroplético estão em opacidade 1 e o mapa pinta mais claro, com opacidade de 0,78 a 0,4 (04 #9).
- **Os dados ficam sobre os rótulos do mapa base nos três mapas.** Mapas 2 e 3 não traçam o limite do PR (04 #10).
- **Seleção e passar o mouse são diferentes em cada mapa.** Nos mapas de círculos, passar o mouse não muda a marca (04 §9).

### Responsivo e leitura (atrapalha)
- **Em 375 px, o mapa de obras começa a cerca de 1.470 px do topo**, depois de filtros, quatro KPIs e o aviso de gastos (03 A14).
- **Linhas de 90 a 220 caracteres em 1280 e 1920 px:** aviso de cobertura, Sobre, rodapé do mapa, listas e alertas (03 A9).
- **Rolagem dentro de rolagem** nos painéis de município abaixo de 1280 px (03 C16; depende de D6).

### Acabamento (resumo de 03 C1–C16)
- **Cabeçalhos numéricos** ordenáveis alinhados à esquerda sobre números alinhados à direita (C1).
- **Gráfico "Por ano"** com valores soltos (C2).
- **Fonte Inter declarada e nunca carregada.** No Windows do gabinete sai a Segoe UI (C3; decisão D11: empacotar a Inter ou declarar a pilha do sistema).
- **Barra superior parece um caminho** e nunca muda (C7).
- **Espaço comum dentro de valores em R$** (C8).
- **Quatro estilos de cabeçalho de tabela** (C9).
- **`dl` desalinhadas** entre itens (C10).
- **Títulos de item sem cara de link** (C11).
- **Movimento reduzido parcial** (C12).
- **Escala do mapa em 10 px** (C13).
- **"Limpar filtros" da Itaipu desalinhado** (C14).
- **"Convênio Convênio 4500085739"** (C15).

## Componentes e tokens

- **Recriados à mão quando o kit já tem:** caminho (breadcrumb), três paginações, quatro tabelas cruas, seis cartões crus e um alerta (03, "Uso de componentes").
- **Componentes que faltam no projeto:**
  - chip de filtro (2 cópias);
  - estado vazio (3 cópias);
  - sobretítulo (a mesma classe 9 vezes);
  - botão com ícone (11 vezes com `!` para vencer o kit);
  - rodapé de fonte e coleta;
  - **moldura de mapa** (ver `DESIGN.md`).
- **Tokens que faltam:** a lista de 03 ("Tokens que faltam") e a de 04 §10.3 foram unidas na seção "Tokens novos" de `DESIGN.md`.

## Manter (o que já funciona)

- **Selo de confiabilidade** em todo número: fonte, data e se é conferível (`c-selo`).
- **Situação nunca só por cor:** ícone e texto no selo, na legenda, no balão e na lista; `sr-only` com as contagens das barras.
- **`tabular-nums`** e números alinhados à direita nas tabelas.
- **Anúncio curto do mapa de obras** (`_mapa_anuncio.html`) e mapa com `role="region"` e rótulo que aponta para a lista.
- **Caixa de seleção acessível** (`combobox`/`listbox`, busca, `select` nativo de reserva).
- **Menu do celular** com `inert`, `x-trap` e devolução do foco; link "Pular para o conteúdo".
- **Mapa:**
  - respeita o movimento reduzido;
  - botões de 44 px em `pointer: coarse`;
  - gestos cooperativos que se desligam em tela cheia;
  - toque em dois passos no mapa de obras.
- **Mensagem de erro do painel** com saída para a lista; estado vazio do mapa de obras.
- **Vermelho reservado às obras paradas** (`assets/app.css:46`).
- **Nenhum alvo de toque abaixo de 24 px** (WCAG 2.5.8) em 184 cargas.

## Não verificado

- Leitor de tela real.
- Aparelho físico.
- Safari, Firefox e Windows.
- Zoom só de texto.
- Contraste do texto sobre o mapa: o axe deixa como incompleto.
- As paletas propostas: só calculadas, não renderizadas.

## Depois (F4, 2026-12-09)

Medido em `fiscal-ui-depois` (8012, `DEBUG=False`) com `docs/ui/verificacao/verificar.mjs`: 158 combinações página × estado × largura (375 com toque, 768, 1280, 1920), contra 128 na linha de base. As 30 novas são os estados inexistente e `?aberto=`, o 404 de detalhe, fragmento e instrumento, e as páginas 404 e 500. Resultado em `capturas/depois-final/resumo.md` e `resultado.json`. Prancha antes × depois em `capturas/comparativo-final/` (8 pranchas, 4 larguras × sem filtro e Curitiba). As capturas ficam fora do git.

| Medida | Antes (8011, 128 comb.) | Depois (8012, 158 comb.) |
|---|---|---|
| axe crítico | 0 | 0 |
| axe sério, páginas inteiras (regra × combinação) | 80 | **0** |
| axe sério, fragmentos htmx (regra × combinação) | 4 | 4 (`target-size`, ver abaixo) |
| axe moderado | 0 | 0 |
| Erros e avisos de console, `pageerror` | 0 | 0 |
| HTTP ≥ 400 inesperado, falhas de rede | 0 | 0 |
| Combinações com rolagem lateral | 1 (Sobre em 375) | **0** |
| Altura do mapa de apontamentos com Curitiba, 1280 | 19.606 px | 1.180 px |
| Controles em cantos diferentes entre os 3 mapas | sim (01 §3.5) | nenhum, em 58 combinações de mapa |

**Os 4 `target-size` do fragmento da Itaipu.** São 16 nós (4 por largura) em `/itaipu/municipio/4108304/`: os links "Convênio 45000…" de cada item. O fragmento é o HTML que o mapa busca para pôr no painel (`itaipu/views.py:85`, `obras/static/obras/js/itaipu.js:83`). Nenhum link do site aponta para ele, e ele vem sem folha de estilo (`curl` em 8012: 0 ocorrências de `stylesheet`). O axe mede os links com o estilo padrão do navegador, em linhas de texto coladas. Dentro da página, com o mesmo município aberto (`/itaipu/mapa/?municipio=4108304`), o `target-size` dá 0 nós em 375 e 1280, e o estado `mun-mais` do mapa da Itaipu dá axe 0 nas 4 larguras. Não é defeito de quem usa. Fica registrado porque a ressalva "nenhum alvo abaixo de 24 px" vale para as páginas, não para o fragmento solto.

**Acabamento da Inter (`bdce9cc`).** Com a fonte real, cinco textos quebravam mal: o item do menu "Mapa de apontamentos", o item da legenda "Só patrocínio, sem convênio", a legenda aberta sob o "+" em 1280×800, as viúvas no h1 e nos parágrafos da Itaipu, e "Foz do Iguaçu" partido na tabela do painel. Foram 73 falhas na verificação própria antes e 1 depois. A que sobra é um dado de PDF sem espaços, que não quebra em lugar nenhum. Capturas em `capturas/inter/` (fora do git).

**O que continua como antes:** as listas seguem com três formatos (03 C9) e o detalhe de instrumento com uma coluna. A padronização desta etapa foi a dos mapas.
