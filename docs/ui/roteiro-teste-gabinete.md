# Roteiro de teste com uma pessoa do gabinete

Teste de uso, curto (cerca de 30 minutos), com **uma** pessoa do gabinete que não participou do projeto. O objetivo é ver se os três mapas (obras federais, apontamentos, Itaipu) se usam do mesmo jeito sem explicação. Ninguém fez este teste ainda: os resultados abaixo ficam em branco até ele acontecer.

## Preparo

- **Quem conduz:** uma pessoa só, que fala pouco. Não aponta, não ensina o caminho, não diz se está certo. Se a pessoa travar por mais de 2 minutos, pergunta "o que você tentaria agora?" e, se ela desistir, anota como "não concluiu" e passa à próxima.
- **Quem anota:** de preferência uma segunda pessoa, na folha da última seção. Se não houver, quem conduz grava a tela (com o consentimento da pessoa) e anota depois.
- **Aparelhos:** o computador que a pessoa usa no gabinete (o navegador dela, a janela do tamanho de sempre) e um celular dela ou do gabinete. Anote o navegador, o sistema e o tamanho da janela.
- **Endereço:** o do site publicado. Começar sempre do mapa de obras (`/`), com o navegador recém-aberto e sem histórico do site.
- **Antes de começar, diga:** "Estamos testando o site, não você. Pense em voz alta: diga o que procura e o que espera que aconteça. Não há resposta errada."
- **Cronômetro:** começa quando você termina de ler a tarefa e para quando a pessoa diz que achou (ou desiste).

## Referência: o caminho feito por script

Para comparar, o caminho da tarefa 1 foi feito por um script (Playwright, Chromium, servidor de produção local, `DEBUG=False`) em 2026-12-09. Não é tempo de pessoa: o script sabe onde clicar. Serve para saber quantos passos o caminho mais curto tem e quanto o site demora a responder.

Fonte: `docs/ui/capturas/depois-final/caminho-foz.json`, capturas em `capturas/depois-final/caminho-foz/` (fora do git), script `scratchpad/pw/f4/caminho-foz.mjs`. "Rolar" quer dizer que o próximo alvo estava fora da tela e o script rolou até ele; "espera" vai do clique até o painel mostrar Foz do Iguaçu.

| Aparelho | Caminho | Cliques/toques | Rolagens | Digitação | Espera por passo (ms) | Total, da carga ao 3º mapa |
|---|---|---|---|---|---|---|
| Computador, 1280×800 | ranking "Municípios com mais obras" → "Foz do Iguaçu"; no painel, "Ver Foz do Iguaçu em: Apontamentos"; depois "Itaipu" | 3 | 1 (o ranking fica abaixo da dobra) | — | 1.626 / 486 / 723 | 6,5 s |
| Computador, 1280×800 | caixa "Município" → digitar "Foz" e Enter; depois os dois links do painel | 4 | 1 | "Foz" | 428 / 280 / 341 / 809 | 3,4 s |
| Celular, 375×812 | ranking → "Foz do Iguaçu"; links do painel (folha) | 3 | 2 (o ranking; no mapa da Itaipu, a folha fica abaixo da dobra) | — | 453 / 264 / 409 | 3,3 s |
| Celular, 375×812 | caixa "Município" → "Foz"; links do painel | 4 | 2 | "Foz" | 120 / 456 / 304 / 700 | 3,6 s |

O 1º passo no computador inclui a espera do mapa ficar pronto (1,6 s). Pelo mapa, sem ranking nem caixa, Foz se abre com 1 clique em cada mapa no computador (medido na matriz, `07-matriz-depois.md`), mas é preciso achar Foz no oeste do estado e, no mapa de obras, clicar no polígono fora dos grupos de obras. No celular, o 1º toque mostra a prévia e o botão abre o painel (2 toques por mapa); no mapa de obras em 375 px, porém, Foz fica sob os grupos de obras no zoom inicial e o script não achou ponto livre do polígono (mediu com Cascavel): ali, pelo mapa, é preciso aproximar antes. O que conta no teste é se a pessoa acha esses caminhos sozinha, e quanto demora: o script não diz nada sobre isso.

## Tarefas

### 1. Foz do Iguaçu nos três mapas (tarefa principal)

- **Diga:** "Você precisa preparar uma conversa sobre Foz do Iguaçu. Ache o que o site tem sobre Foz: obras federais, apontamentos dos tribunais e dinheiro da Itaipu."
- **Observe:**
  - Por onde a pessoa procura Foz no primeiro mapa: clica no mapa, usa a lista "Municípios com mais…", a caixa "Município", o menu, a lista de obras.
  - Se ela vê e usa a linha "Ver Foz do Iguaçu em: …" do painel, ou se volta ao menu e procura Foz de novo em cada mapa.
  - Se, ao trocar de mapa, ela percebe que Foz já veio aberto.
  - Hesitações: tempo parada olhando, cliques que não fazem nada, voltas.
  - O que ela diz que encontrou em cada mapa (números, nomes).
- **Sucesso:** em menos de 5 minutos, a pessoa chega ao painel de Foz do Iguaçu nos três mapas e diz pelo menos um número de cada um (ex.: quantas obras, quantos apontamentos, quanto da Itaipu).
- **Tempo máximo:** 8 minutos.
- **Anote:** tempo total; tempo até o 1º mapa; caminho em cada mapa (mapa, ranking, caixa, menu, link do painel); número de cliques; onde travou; frases dela.

### 2. Filtrar e voltar

- **Diga:** "No mapa de obras, mostre só as obras paradas. Depois volte a ver todas, como estava no começo."
- **Observe:** onde ela procura o filtro (caixa "Situação", legenda, indicadores); se usa "Limpar filtros", o botão Voltar do navegador ou o filtro de novo; se o mapa e os números mudam junto; se ela estranha alguma coisa ao voltar.
- **Sucesso:** filtra por paradas e volta ao estado inicial em menos de 2 minutos, sem recarregar a página por conta própria.
- **Tempo máximo:** 3 minutos.
- **Anote:** caminho para filtrar; caminho para voltar (Limpar, Voltar, filtro); se o mapa pareceu travado ou diferente.

### 3. No celular

- **Diga:** "Agora no celular. Abra o mapa de apontamentos e veja os apontamentos de Curitiba. Depois feche e volte ao mapa inteiro."
- **Observe:** se ela toca no mapa ou rola até a lista; o 1º toque (aparece a prévia com o botão "Ver os apontamentos") e o que ela faz com ele; se a folha que sobe de baixo é entendida (arrastar, fechar no ×); se ela se perde rolando a página.
- **Sucesso:** abre Curitiba e volta ao mapa inteiro em menos de 2 minutos.
- **Tempo máximo:** 3 minutos.
- **Anote:** toques até abrir; se tentou pinça ou dois dedos; como fechou; frases dela.

### 4. De onde vem um número

- **Diga:** "No mapa da Itaipu, o painel diz quanto foi para Foz do Iguaçu. De onde vem esse número? Como você conferiria?"
- **Observe:** se ela acha o selo de fonte, o rodapé "PDFs mensais… coletados em", a página "Sobre os dados" ou o detalhe de um convênio com o link do PDF.
- **Sucesso:** em menos de 3 minutos, diz a fonte (relatórios em PDF da Itaipu) e chega a um lugar onde dá para conferir (o PDF ou o detalhe do convênio).
- **Tempo máximo:** 4 minutos.
- **Anote:** onde procurou primeiro; o que achou; se a explicação fez sentido para ela.

### 5. Ver em lista (opcional, se houver tempo)

- **Diga:** "No mapa de apontamentos, você quer mandar para alguém a lista dos apontamentos do TCU em Curitiba. Como faria?"
- **Observe:** se ela filtra TCU, abre Curitiba e usa "Ver em lista"; se a lista que abre tem os mesmos itens; se copia o endereço.
- **Sucesso:** chega à lista com o filtro TCU e Curitiba em menos de 2 minutos.
- **Tempo máximo:** 3 minutos.
- **Anote:** caminho; se a lista bateu com o que esperava.

## Depois das tarefas (5 minutos)

Pergunte, sem defender o site:
1. "O que foi mais fácil? E o mais difícil?"
2. "Os três mapas pareceram o mesmo site ou três coisas diferentes?"
3. "Alguma palavra que você não entendeu?" (anote as palavras exatas: apontamento, indício, instrumento, patrocínio…)
4. "Você usaria isso no seu trabalho? Para quê?"

## Folha de anotação

Copie uma por pessoa. Guarde em `docs/ui/teste-gabinete/AAAA-MM-DD-<iniciais>.md` (sem nome completo nem dados pessoais).

| Campo | Anotação |
|---|---|
| Data, hora | |
| Pessoa (iniciais, função) | |
| Computador: sistema, navegador, tamanho da janela | |
| Celular: modelo, navegador | |
| T1 Foz: tempo total / até o 1º mapa | |
| T1 caminho em obras / apontamentos / Itaipu | |
| T1 usou "Ver Foz do Iguaçu em"? | |
| T1 números que ela disse | |
| T1 concluiu? (sim / com ajuda / não) | |
| T2 filtrar e voltar: tempo, caminho, concluiu? | |
| T3 celular: tempo, toques, concluiu? | |
| T4 fonte do número: tempo, onde achou, concluiu? | |
| T5 ver em lista: tempo, concluiu? | |
| Travou em (tarefa, tela, o que esperava) | |
| Frases dela (literais) | |
| Respostas das 4 perguntas finais | |

## Como ler o resultado

Com uma pessoa só, o teste mostra **onde** alguém trava, não **quantas** pessoas travariam. Cada travada vira um item com a tarefa, a tela, o que ela esperava e o que aconteceu. Mudança de comportamento que sair daí (o que um clique faz, o que a URL guarda) é decisão do usuário.
