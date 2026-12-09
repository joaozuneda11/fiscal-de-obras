# 07 — Verificação final (F4)

Data: 2026-12-09. Worktree `ui-padronizacao`. Código verificado: `bdce9cc` (acabamentos da Inter sobre `ee7a7bc`). Servidor: imagem nova `fiscal-ui:depois`, contêiner `fiscal-ui-depois` em `127.0.0.1:8012`, montado como o `fiscal-ui-prod` (gunicorn, whitenoise, `DJANGO_DEBUG=0`, volume próprio `fiscal-ui-depois-dados`). O banco de demonstração vem da imagem, com o mesmo sha do 8011 (`76347448b951`; 6.807 obras e 2.111 instrumentos).

Os arquivos de `docs/ui/capturas/` ficam fora do git, por regra. Os scripts de medida que não são do repositório ficam em `scratchpad/pw/f4/`.

## Metas e resultado

| # | Meta | Resultado | Evidência |
|---|---|---|---|
| 1 | Testes passam | **333 OK** | `.venv/bin/python manage.py test` em `bdce9cc` e de novo antes do commit dos documentos |
| 2 | Imagem e contêiner novos em 8012 | feito | `docker build -t fiscal-ui:depois .`; `docker run … -p 127.0.0.1:8012:8000 … fiscal-ui:depois` |
| 3a | 0 erros de console | **0** erros, 0 avisos, 0 `pageerror` | `capturas/depois-final/resumo.md` |
| 3b | 0 sérios ou críticos do axe nas páginas inteiras | **0** críticos; **0** sérios nas páginas inteiras (antes: 80 regra × combinação). Os 4 sérios que restam são `target-size` no fragmento htmx da Itaipu, iguais aos da linha de base | idem; explicação em `auditoria-visual.md`, "Depois" |
| 3c | 0 rolagem lateral | **0** de 158 (antes: 1 de 128) | idem |
| 3d | Controles nos mesmos cantos nos três mapas | **0 diferenças** em 58 combinações de mapa: legenda no canto superior direito, zoom, enquadrar e tela cheia no inferior direito, escala e créditos no inferior esquerdo, prévia no superior esquerdo | `resultado.json`, campo dos cantos; matriz 3.5 |
| 3e | 404 e 500 com `DEBUG=False`; estados vazio, zero e inexistente | 404 e 500 em 4 larguras, status certo e axe 0. Vazio e zero nos três mapas e listas. Inexistente em mapas, listas, fragmentos, detalhe de obra e de instrumento (os quatro últimos dão 404, o esperado) | `resumo.md`; `docs/ui/verificacao/paginas.mjs` |
| 4 | Prancha antes × depois | 8 pranchas (375, 768, 1280 e 1920 × sem filtro e Curitiba) | `capturas/comparativo-final/` |
| 5 | Matriz da F1-A refeita, medida | 21 linhas, cada diferença marcada como "dados pedem", "decisão registrada" ou pendência; **6 pendências** (P1–P6) | `07-matriz-depois.md`; `capturas/depois-final/matriz.json` |
| 6 | Duplicação entre os JS dos mapas | ver abaixo | `docs/ui/verificacao/duplicadas.py` |
| 7 | Roteiro do teste no gabinete, com caminho de referência medido | escrito; referência de Foz medida em 1280 e 375 | `roteiro-teste-gabinete.md`; `capturas/depois-final/caminho-foz.json` |
| 8 | Documentos | `DESIGN.md` §13, `bugs.md` (situação de cada bug), `auditoria-visual.md` ("Depois"), este arquivo | — |

### Como o 500 foi verificado

Nenhuma URL do site produz um 500 de verdade: todas as tentativas com parâmetros inválidos deram 404 ou 200. A página verificada é a resposta de `django.views.defaults.server_error` do próprio contêiner (`templates/500.html`, 868 bytes, salva em `scratchpad/pw/f4/500.html`). O `verificar.mjs` a serve com status 500 por interceptação (`--html500`), e o axe, o console e a largura são medidos sobre ela. Um 500 que nasça de uma exceção real no gunicorn não foi visto.

### Caminho de Foz do Iguaçu (referência do roteiro)

Medido por script, que sabe onde clicar. Não diz quanto uma pessoa demora.

| Aparelho | Pelo ranking | Pela caixa "Município" |
|---|---|---|
| 1280×800 | 3 cliques, 1 rolagem, 6,5 s até o 3º mapa (1,6 s no 1º passo, à espera do mapa) | 4 cliques e "Foz", 1 rolagem, 3,4 s |
| 375×812 | 3 toques, 2 rolagens, 3,3 s | 4 toques e "Foz", 2 rolagens, 3,6 s |

Os passos 2 e 3 são os links "Ver Foz do Iguaçu em: Apontamentos · Itaipu" do painel. Todos chegam a `?municipio=4108304`, com o painel de Foz aberto.

### Duplicação (método de 01 §4)

| | Antes (`1795ebc`) | Depois (`HEAD`, com `mapa-base.js`) |
|---|---|---|
| Linhas: obras / apontamentos / Itaipu / base | 665 / 161 / 179 / — | 556 / 110 / 110 / 670 |
| obras × apontamentos, linhas em blocos ≥ 4 | 41 | 8 |
| obras × Itaipu | 41 | 8 |
| apontamentos × Itaipu | 108 (67 % de apontamentos.js) | 53 (48 % de 110) |
| qualquer um × `mapa-base.js` | — | 0, 0 e 20 (o mapa de obras repete 5 blocos curtos) |

Os blocos que restam entre apontamentos e Itaipu são a ligação com a base: a chamada a `painelDoMapa` e `interacao` com as opções de cada mapa (`apontamentos.js:78-110`, `itaipu.js:78-110`), além de `comFiltros` e `manterVisivel` (`apontamentos.js:15-19`, `:35-39`). Os dois últimos podem ir para `mapa-base.js` numa refatoração sem efeito visível. Não foi feito agora porque a F4 é de verificação.

## Pendências

| # | O quê | Por quê |
|---|---|---|
| Bug 26 | "ver ressalva" só no `title`; cabeçalho da contagem só para leitor de tela | mostrar a ressalva muda o que a tela faz (texto na linha ou um controle que abre): decisão do usuário |
| Bug 13 (sobra) / P4 | na Itaipu, o centro do círculo de Foz abre outro município | os círculos pequenos ficam por cima para seguirem clicáveis; ranking e caixa são o caminho garantido |
| P1 | o painel padrão da Itaipu não tem "Como ler" | pede texto novo |
| P2 | a data da base do mapa de obras fica na barra, não no rodapé | lugar de conteúdo; decisão do usuário |
| P3 | `/?municipio=9999999` não avisa no mapa de obras | no mapa de obras, `municipio` é filtro validado; avisar muda o tratamento do filtro |
| P5 | o link "Ver … em: Obras federais" chega como filtro (`?municipio=`), não como seleção (`?aberto=`) | é o que D2b pediu; trocar muda o que a URL guarda |
| P6 | no celular, quem chega com município aberto precisa rolar até a folha | rolar sozinho na chegada é comportamento |
| Refatoração | `comFiltros` e `manterVisivel` repetidos em apontamentos e Itaipu | sem efeito para quem usa |
| Servidor | estáticos sem hash, com `max-age=60`, e sem compressão de `maplibre-gl.mjs` e da malha | configuração de servidor, fora do escopo sem o OK (ver `bugs.md`, "Riscos de produção") |

## Incidente durante a verificação

Às 10:18 do dia 2026-12-09, todos os contêineres da máquina foram parados de fora. O usuário informou que parou sem querer. O `fiscal-ui-depois` voltou às 10:19:33. A primeira rodada completa teve 25 falhas por causa da queda e foi refeita inteira, e os números acima são da segunda. O `fiscal-ui-prod` (8011), o `n8n` e o `pv-teste` **continuam parados**: o pedido para religar o 8011 foi negado pelo sistema de permissões, e os outros dois não foram tocados. O 8011 não é necessário para esta verificação, porque a linha de base já estava gravada em `capturas/antes/`.

## O que não foi verificado

- **Aparelho físico com toque.** O 375 é emulação do Chromium (`isMobile`, `hasTouch`), com os toques disparados por script.
- **Safari e Firefox.** Só o Chromium 1243 do Playwright foi usado.
- **Windows**, onde a Inter agora é servida pelo site, mas a renderização e o hinting não foram vistos.
- **Leitor de tela real.** Anúncios e foco foram conferidos pelo DOM (`aria-live`, `document.activeElement`), sem VoiceOver ou NVDA.
- **A pessoa do gabinete.** O roteiro está pronto e nenhum teste com gente foi feito. Os números de referência são do script.
- **Um 500 de exceção real** (ver acima).
- **Anel de foco, simulação de daltonismo dos anéis, contraste da seleção da Itaipu e Esc no balão de obra.** Ficaram com a evidência dos commits e testes da F3, sem nova medida.
- **Zoom só de texto e o mapa sem internet** (`estiloOffline`). O fundo bloqueado foi testado: o mapa fica com as camadas próprias.
