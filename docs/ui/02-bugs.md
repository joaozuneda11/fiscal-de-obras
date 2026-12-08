# 02 — Auditoria de bugs (F1-B)

Data: 2026-12-08. Worktree `ui-padronizacao` (base `origin/publicar-vps` 1795ebc). Foco: o que está quebrado, não o que é feio.

## Como foi testado
- Playwright em script Node (Chromium 1243 headless, WebGL por SwiftShader). Os três mapas pintaram em headless (fundo OpenFreeMap, malha e camadas). Não foi preciso `headless: false`.
- Scripts em `/private/tmp/claude-501/s/166082802581/scratchpad/pw/b/`. Para medir os mapas, o teste intercepta `mapa.js`, `apontamentos.js` e `itaipu.js` e expõe a instância como `window.__mapa`. Os arquivos do projeto não mudam (`lib.mjs`, função `instrumentar`).
- **Cargas** (`cargas.mjs`): 14 URLs (todas as páginas de 00-preparo, mais os parciais) × 4 larguras (375, 768, 1280, 1920) × 2 servidores = 112 cargas, com registro de console (erro e aviso), `pageerror`, status ≥ 400 e `requestfailed`.
- **Fluxos** (1280 e 375, nos dois servidores): histórico (voltar, avançar, recarregar, sair e voltar), teclado, toque emulado (`isMobile`, `hasTouch`, 375×812), tela cheia e modo apresentação, htmx (trocas rápidas, resposta lenta, 500, resposta vazia), estados vazios e parâmetros inválidos, nome longo, links internos (395 por servidor).
- 8010 e 8011 servem os mesmos estáticos (md5 igual para `mapa.js`, `apontamentos.js`, `itaipu.js`, `campos.js`, `app.css`, `maplibre-gl.mjs`, `cotton-ui.min.js`) e o mesmo HTML (fora o token CSRF). Todos os bugs abaixo reproduzem nos dois, salvo indicação.
- Avisos `GPU stall due to ReadPixels` vêm do SwiftShader no headless. Não contam como bug.

## Resumo

| # | Bug | Severidade | Onde |
|---|---|---|---|
| 1 | Voltar no navegador deixa o mapa de obras morto, e ele deixa de seguir os filtros | **bloqueia** | `/` |
| 2 | Voltar a uma URL filtrada mostra o fragmento htmx sem CSS, sem menu e sem filtros | **bloqueia** | `/`, `/obras/` |
| 3 | "Ver em lista" do painel de apontamentos leva `?municipio=4.106.902` e a lista mostra os 465 | **atrapalha** | `/apontamentos/` |
| 4 | Botões "Ver em lista", "Ver no mapa" e "Painel" não acompanham o filtro nem o município escolhido | **atrapalha** | `/`, `/obras/`, `/apontamentos/`, `/itaipu/mapa/` |
| 5 | Apontamentos: filtrar depois de clicar num município fecha o painel | **atrapalha** | `/apontamentos/` |
| 6 | Toque em 375: o painel do município abre fora da tela | **atrapalha** | `/apontamentos/`, `/itaipu/mapa/` |
| 7 | Foco do teclado vai para o `body` depois de paginar, ordenar, mudar linhas por página e "Voltar ao Paraná" | **atrapalha** | `/obras/`, `/` |
| 8 | Painel do município inalcançável pelo teclado nos mapas de apontamentos e Itaipu | **atrapalha** | `/apontamentos/`, `/itaipu/mapa/` |
| 9 | Painel e ranking do mapa de obras contam menos que os indicadores (obra em vários municípios) | **atrapalha** | `/` |
| 10 | Erro do servidor no filtro htmx é silencioso; resposta vazia desliga os filtros | **atrapalha** | `/`, `/obras/` |
| 11 | Tela cheia em apontamentos e Itaipu: o clique abre um painel que fica fora da tela cheia | **atrapalha** | `/apontamentos/`, `/itaipu/mapa/` |
| 12 | Município maior é quase inclicável: Curitiba recebe 19% (1280) e 7% (375) dos cliques no próprio círculo | **atrapalha** | `/apontamentos/`, `/itaipu/mapa/` |
| 13 | Painel do mapa de obras pisca com o mouse logo abaixo dele | **atrapalha** | `/` |
| 14 | Produção: 404 e 500 sem página própria (em inglês, sem menu) | **atrapalha** | 8011, qualquer URL inexistente |
| 15 | Restaurar do histórico gera 5.772 erros do Alpine e duplica as opções das caixas | **acabamento** | `/`, `/obras/` |
| 16 | `/sobre-os-dados/` estoura 37 px na horizontal em 375 | **acabamento** | `/sobre-os-dados/` |
| 17 | Município sem item ou inexistente na URL: apontamentos não abre o painel, a Itaipu abre "R$ 0" ou um erro | **acabamento** | `/apontamentos/`, `/itaipu/mapa/` |
| 18 | Mapa sem resultado manda "passar o mouse" ou "clicar num círculo" que não existe | **acabamento** | `/`, `/itaipu/mapa/` |
| 19 | Créditos dos mapas de apontamentos e Itaipu começam abertos e cobrem o pé do mapa no celular | **acabamento** | `/apontamentos/`, `/itaipu/mapa/` |

---

## Bloqueia

### 1. Voltar no navegador deixa o mapa de obras morto, e ele deixa de seguir os filtros
- **Severidade:** bloqueia. **Servidor:** ambos. **Páginas:** `/` (mecanismo independe da largura; medido em 1280).
- **Passos:** abrir `/?categoria=parada`, clicar num município do mapa (Cerro Azul), clicar em Voltar no navegador. Depois mudar Situação para "Atrasada".
- **Esperado:** o mapa volta ao estado anterior e continua respondendo ao mouse e aos filtros.
- **Obtido:** depois do Voltar, o canvas do mapa fica liso (sem malha, sem fundo e sem pontos), restam só os grupos HTML congelados. Passar o mouse não muda o painel. Filtrar depois disso atualiza os indicadores (245 atrasadas) e o ranking, mas o mapa continua dizendo "63 obras no mapa" e "Parada 63". Medição (`hist2.mjs`): `mapaVivo: false` (o contêiner da instância MapLibre não está mais no documento). No passo F, KPI 245 e painel "63 obras no mapa".
- **Causa provável:** o formulário usa `hx-push-url="true"` (`obras/templates/obras/_filtros.html:4`). O htmx guarda o `innerHTML` do `<body>` e, no Voltar, troca o corpo inteiro por essa cópia. A cópia leva o DOM do MapLibre (canvas vazio, controles), mas não a instância. A instância (`let mapa` em `obras/static/obras/js/mapa.js:34`) continua presa ao contêiner antigo, que saiu do documento. `iniciar()` não roda de novo (só no carregamento, `mapa.js:664-665`, e com a guarda `if (... || mapa) return` em `mapa.js:599`). A partir daí, `aoFiltrar()` (`mapa.js:582-593`, chamado em `htmx:afterSettle`, `mapa.js:661-663`) redesenha o mapa invisível.
- **Opções (decisão do usuário):** (a) não guardar o mapa no histórico do htmx (`hx-history-elt` num contêiner que exclua o mapa, ou `hx-history="false"` e recarga completa no Voltar); (b) recriar o mapa em `htmx:historyRestore`; (c) deixar de empilhar a URL a cada filtro (`hx-replace-url`). Muda o que o Voltar faz.
- **Capturas:** `capturas/02-obras-voltar-mapa-morto.png` (mapa logo depois do Voltar), `capturas/02-obras-voltar-filtro-ignorado.png` (indicadores com 245 atrasadas, mapa com 63 paradas), `capturas/02-obras-municipio-filtrado.png` (antes do Voltar).

### 2. Voltar a uma URL filtrada mostra o fragmento htmx sem CSS, sem menu e sem filtros
- **Severidade:** bloqueia (página inutilizável, sem navegação). Alcance condicionado aos gatilhos abaixo. **Servidor:** ambos. **Páginas:** `/` e `/obras/`.
- **Gatilho A, cache HTTP:**
  - **Passos:** em `/obras/` (ou `/`), mudar Situação para "Parada". Ir para outra página por link comum (`/sobre-os-dados/`). Clicar em Voltar com o navegador sem bfcache. No teste o bfcache foi desligado (`--disable-features=BackForwardCache`). Na prática isso acontece quando a página sai do bfcache por memória, por tempo ou por um bloqueador.
  - **Obtido:** aparece o fragmento `_lista_resultados.html` ou `_mapa_resultados.html` sozinho, sem CSS (fonte Times, ícone SVG enorme). O CDP mostra o documento servido `fromDiskCache: true`, ou seja, a resposta XHR guardada (`hist5b.mjs`).
- **Gatilho B, falta no cache de histórico do htmx:**
  - **Passos:** filtrar duas vezes e apagar `htmx-history-cache` do `sessionStorage` (simula a falta, que ocorre além de 10 passos ou quando a cota estoura). Clicar em Voltar.
  - **Obtido:** o htmx pede a URL ao servidor com `HX-Request: true` e `HX-History-Restore-Request: true`. O servidor devolve o parcial, que vira o corpo inteiro: some cabeçalho, menu e filtros (`header:false, menu:false`).
  - **Medida:** cada entrada do cache tem cerca de 460 mil caracteres (600 mil no mapa com "sem início"). Em uso normal, com 4 filtros e 4 Voltar, o cache segurou (`hist4.mjs`).
- **Esperado:** a página inteira.
- **Causa provável:**
  - As views escolhem o template só pelo cabeçalho `HX-Request`: `obras/views.py:96` e `:114` (mapa), `obras/views.py:156` (lista). A mesma URL devolve dois HTMLs diferentes, sem `Vary: HX-Request` na resposta (conferido com `curl -I`; nenhum `Vary`/`patch_vary_headers` no código).
  - O htmx 2.0.11 manda `HX-Request` também na restauração do histórico (`historyRestoreAsHxRequest: true` por padrão, no `htmx-2.0.11.min.js`), e a view não olha `HX-History-Restore-Request`.
  - O tamanho da cópia vem das 10 caixas com 400 municípios e dos clones do `x-for` (ver bug 15).
- **Capturas:** `capturas/02-voltar-de-outra-pagina-parcial-mapa.png`, `capturas/02-voltar-de-outra-pagina-parcial-lista.png`, `capturas/02-lista-voltar-sem-cache.png`.

---

## Atrapalha

### 3. "Ver em lista" do painel de apontamentos leva `?municipio=4.106.902` e a lista mostra os 465
- **Servidor:** ambos. **Páginas:** `/apontamentos/` (todas as larguras) e o parcial `/apontamentos/municipio/<cod>/`.
- **Passos:** clicar no círculo de Curitiba (ou abrir `/apontamentos/?municipio=4106902`) e clicar em "Ver em lista" no painel.
- **Esperado:** "Apontamentos em Curitiba", 91 itens.
- **Obtido:** `href="/apontamentos/lista/?municipio=4.106.902"`. A lista abre como "Lista de apontamentos" com 465 apontamentos (todos). Nada avisa que o filtro foi ignorado.
- **Causa provável:** `apontamentos/templates/apontamentos/_municipio.html:5` escreve `{{ municipio.pk }}` sem `unlocalize`, com `USE_THOUSAND_SEPARATOR = True` (`config/settings.py:78`). O filtro só aceita dígitos (`apontamentos/consultas.py:18`). O mesmo link na Itaipu já usa `unlocalize` (`itaipu/templates/itaipu/_municipio.html:13`). Nenhum outro href localizado foi achado nas páginas (busca por `=\d.\d{3}.\d{3}` no HTML de 10 páginas).
- **Captura:** `capturas/02-apontamentos-ver-em-lista-ignora-municipio.png`.

### 4. Botões "Ver em lista", "Ver no mapa" e "Painel" não acompanham o filtro nem o município escolhido
- **Servidor:** ambos. **Páginas:** `/`, `/obras/`, `/apontamentos/`, `/itaipu/mapa/`, todas as larguras.
- **Passos:**
  - Em `/`, mudar Situação para "Atrasada" e clicar em "Ver em lista": vai a `/obras/` com "Paradas e atrasadas".
  - Em `/obras/`, filtrar e clicar em "Ver no mapa": vai a `/`.
  - Em `/apontamentos/` ou `/itaipu/mapa/`, clicar num círculo: "Ver em lista" do topo continua `/apontamentos/lista/` (ou `/itaipu/lista/`) sem o município.
- **Esperado:** levar o recorte que está na tela, como já faz o link "lista" do rodapé do mapa (`/obras/?categoria=atrasada…`).
- **Causa provável:**
  - O botão é renderizado uma vez no bloco `actions` (`obras/templates/obras/mapa.html:13`, `obras/templates/obras/lista.html:5`) e não entra nas trocas OOB (`obras/templates/obras/_mapa_resultados.html:13-18`; `_lista_resultados.html` não tem OOB para ele).
  - Na Itaipu, `manterMunicipioNosFiltros` atualiza só os links da `nav` de filtros (`obras/static/obras/js/itaipu.js:107-111`), não os botões de `itaipu/templates/itaipu/mapa.html:12-13`.
  - Em apontamentos não há atualização nenhuma (`obras/static/obras/js/apontamentos.js:84-86` só troca a URL).
- **Captura:** `capturas/02-mapa-ver-em-lista-sem-filtro.png` (indicadores já filtrados; o botão continua apontando para `/obras/`).

### 5. Apontamentos: filtrar depois de clicar num município fecha o painel
- **Servidor:** ambos. **Página:** `/apontamentos/`.
- **Passos:** clicar no círculo de Foz do Iguaçu (a URL vira `?municipio=4108304`) e clicar em "TCU: empresas e entidades".
- **Esperado:** o painel de Foz continua aberto, agora só com TCU. O comentário do template diz "Mantém o município aberto" (`apontamentos/templates/apontamentos/_filtros.html:1`).
- **Obtido:** a URL vira `?fonte=tcu`, sem município. O painel volta para "Clique num círculo…".
- **Causa provável:** os links de filtro são montados no servidor com `{% querystring %}` da carga inicial (`_filtros.html:4-9`). O clique só faz `history.replaceState` (`apontamentos.js:84-86`) e não atualiza os links. Na Itaipu isso está resolvido com `manterMunicipioNosFiltros` (`itaipu.js:98-112`), e lá o município se mantém (verificado).
- **Captura:** `capturas/02-apontamentos-filtro-perde-municipio.png`.

### 6. Toque em 375: o painel do município abre fora da tela
- **Servidor:** ambos. **Páginas:** `/apontamentos/`, `/itaipu/mapa/` em 375 (e em qualquer largura abaixo de `xl`, onde o painel vai para baixo do mapa).
- **Passos:** em 375×812 com toque emulado, tocar num círculo.
- **Esperado:** ver o resultado do toque.
- **Obtido:** o painel carrega com o topo em y=878 (apontamentos) ou y=938 (Itaipu), com a janela de 812. Nada rola. Na tela fica só a dica ("Pinhais: 3 apontamentos"), que não some. A legenda e a fonte ficam entre o mapa e o painel.
- **Causa provável:** o painel fica depois do mapa no grid de uma coluna (`apontamentos/templates/apontamentos/mapa.html:17-37`, `itaipu/templates/itaipu/mapa.html:21-36`). `abrirPainel` só troca o `innerHTML` e faz `painel.scrollTop = 0` (`apontamentos.js:75-76`, `itaipu.js:81-82`), que rola o painel por dentro, não a página até ele.
- **Opções:** rolar até o painel no celular; abrir o painel sobre o mapa (folha inferior); mostrar no mapa um resumo com "Ver detalhes". Decisão do usuário.
- **Capturas:** `capturas/02-toque-apontamentos-painel-fora-da-tela-375.png`, `capturas/02-toque-itaipu-painel-fora-da-tela-375.png`.

### 7. Foco do teclado vai para o `body` depois de paginar, ordenar, mudar linhas por página e "Voltar ao Paraná"
- **Servidor:** ambos. **Páginas:** `/obras/` (todas as larguras) e `/` (painel do mapa).
- **Passos:**
  - Em `/obras/`: dar Enter em "Próxima página", num cabeçalho ordenável ("Valor previsto") ou mudar "Linhas por página".
  - No mapa, com um município filtrado: Tab até "Voltar ao Paraná" e dar Enter.
- **Esperado:** o foco fica no controle usado (ou no começo dos resultados).
- **Obtido:** `document.activeElement` é o `body` nos quatro casos (`lista-tecl.mjs`, `tecl-obras.mjs`). Quem usa teclado volta ao começo: cerca de 20 paradas de Tab (menu e filtros) até a tabela.
- **Causa provável:**
  - Lista: `#lista-resultados` é trocado inteiro (`hx-swap="outerHTML"`, `obras/templates/obras/_lista_resultados.html:3`) e os links e o select de dentro não têm `id` estável, então o htmx não tem como devolver o foco.
  - Mapa: o botão "Voltar ao Paraná" está no painel, e o painel é reescrito com `innerHTML` depois do filtro (`mapa.js:331`, então `trocarMunicipio` e `aoFiltrar`, então `redesenhar`, então `Painel.mostrarPadrao`, `mapa.js:345`).
- Sem captura (estado de foco). Evidência: saída dos scripts acima.

### 8. Painel do município inalcançável pelo teclado nos mapas de apontamentos e Itaipu
- **Servidor:** ambos. **Páginas:** `/apontamentos/`, `/itaipu/mapa/`.
- **Passos:** dar Tab desde o topo até o fim.
- **Obtido:** a ordem é menu, filtros, canvas "Mapa", zoom, créditos, tela cheia (`teclado-8010-1280.json`). Nenhum controle abre o painel de um município. Os círculos só respondem a `click` (`apontamentos.js:124-127`, `itaipu.js:145-148`). A alternativa é a lista, o que dá informação equivalente, mas sem o painel.
- **Observação (não verificada com leitor de tela):** o painel tem `aria-live="polite"` em toda a área (`apontamentos/templates/apontamentos/mapa.html:32`, `itaipu/templates/itaipu/mapa.html:31`). Ao trocar o `innerHTML`, o leitor deve ler o painel inteiro (Curitiba: 91 apontamentos). O mapa de obras usa uma frase curta separada (`obras/templates/obras/mapa.html:27`).
- **Opções:** caixa "Município" com busca (como no mapa de obras); lista de municípios ao lado do mapa. Decisão do usuário.

### 9. Painel e ranking do mapa de obras contam menos que os indicadores (obra em vários municípios)
- **Servidor:** ambos. **Página:** `/`.
- **Passos:** abrir `/?categoria=todas&municipio=4123303` (Santa Cruz de Monte Castelo).
- **Obtido:** o indicador "Valor previsto" e o anúncio dizem "11 obras mostradas". O painel do mapa diz "10 obras mostradas" e "Sem início 5". A 11ª obra, `426.41-83`, tem município principal 4113809 e está ligada a Santa Cruz só pela relação de municípios. No PR há 58 obras ativas com mais de um município, 5 delas no filtro padrão (consulta só de leitura no banco).
- **Causa provável:** o filtro usa a relação muitos-para-muitos (`obras/filtros.py:88-89`, `municipios__cod_ibge`), e as contagens por município do mapa e do ranking agrupam pelo município principal (`obras/mapa.py:41-46`, `municipio_id`).
- **Observação:** pode ser intencional (cada obra pintada uma vez). Se for, o painel não deveria usar o mesmo rótulo "obras mostradas" do indicador. Decisão do usuário.
- **Capturas:** `capturas/02-painel-nome-longo-1280.png`, `capturas/02-painel-nome-longo-375.png` (painel com 10 e "Sem início 5").

### 10. Erro do servidor no filtro htmx é silencioso; resposta vazia desliga os filtros
- **Servidor:** ambos. **Páginas:** `/` e `/obras/`.
- **Passos:** simular 500 com `page.route` na requisição de `categoria=em_execucao` e escolher "Em execução no prazo".
- **Obtido (500):** nada aparece. A caixa mostra "Em execução no prazo", mas os chips, os indicadores e o mapa continuam em "Cancelada" (129). O console registra `Response Status Error Code 500`.
- **Obtido (200 vazio):** `#mapa-resultados` (ou `#lista-resultados`) some da página. Todo filtro seguinte falha com `htmx:targetError, #mapa-resultados`, e a URL fica parada.
- **Esperado:** aviso de falha e caixa coerente com o que está na tela. Os filtros continuam funcionando.
- **Causa provável:** `responseHandling` com `"[45]..", swap:false, error:true` (`templates/base.html:11`) e nenhum ouvinte de `htmx:responseError` ou `htmx:sendError` no projeto (busca no código, fora `vendor`). A troca é `outerHTML` no próprio alvo (`obras/templates/obras/_filtros.html:4`), então uma resposta sem o contêiner o remove.
- **Verificado sem problema:** duas trocas seguidas em 30 ms e uma resposta lenta (3 s) seguida de outra rápida terminam no último filtro escolhido.
- **Capturas:** `capturas/02-htmx-erro-500-mapa.png`, `capturas/02-htmx-erro-500-lista.png`.

### 11. Tela cheia em apontamentos e Itaipu: o clique abre um painel que fica fora da tela cheia
- **Servidor:** ambos. **Páginas:** `/apontamentos/`, `/itaipu/mapa/` (1280).
- **Passos:** clicar em "Tela cheia" e clicar num círculo.
- **Obtido:** a URL vira `?municipio=…` e o painel carrega, mas `document.fullscreenElement.contains(painel) === false`: nada muda na tela além do contorno do círculo.
- **Causa provável:** `new maplibregl.FullscreenControl()` sem `container` põe só o mapa em tela cheia (`apontamentos.js:145`, `itaipu.js:166`), e o painel é irmão do mapa.
- **Verificado sem problema:** na tela cheia a roda do mouse aproxima sem Ctrl/⌘ nos três mapas. Ao sair, os gestos cooperativos voltam.
- **Capturas:** `capturas/02-tela-cheia-apontamentos-painel-invisivel.png`, `capturas/02-tela-cheia-itaipu-painel-invisivel.png`.

### 12. Município maior é quase inclicável: Curitiba recebe 19% (1280) e 7% (375) dos cliques no próprio círculo
- **Servidor:** ambos. **Páginas:** `/apontamentos/` e `/itaipu/mapa/` no zoom inicial.
- **Medição (`foz.mjs`):** dos pixels dentro do círculo de Curitiba (91 apontamentos), só 19% (1280) e 7% (375) devolvem Curitiba. O resto cai em Pinhais, São José dos Pinhais, Campo Magro etc. Em 375, o centro do círculo de Curitiba abre Pinhais. Na Itaipu, o centro do círculo de Foz do Iguaçu (caso de teste do usuário) abre Santa Terezinha de Itaipu, e 62% a 69% do círculo ainda é Foz.
- **Causa provável:** os círculos pequenos ficam por cima de propósito (`circle-sort-key`, `apontamentos.js:99`, `itaipu.js:125`), e os grandes chegam a 26 e 30 px de raio (`apontamentos.js:102`, `itaipu.js:129`). Na região metropolitana, os vizinhos pequenos cobrem quase todo o círculo grande.
- **Opções:** aproximar a região ao tocar num aglomerado; caixa de município (bug 8); limitar o raio ao zoom. Decisão do usuário.
- **Captura:** `capturas/02-toque-apontamentos-painel-fora-da-tela-375.png` (o toque mirado em Curitiba abriu Pinhais).

### 13. Painel do mapa de obras pisca com o mouse logo abaixo dele
- **Servidor:** ambos (medido no 8010 e no 8011). **Página:** `/`, a partir de 768.
- **Passos:** em 1280, com `?categoria=parada`, parar o mouse logo abaixo do painel "Paraná" (ex.: Terra Rica, cursor em y=277, painel até y=271).
- **Obtido:** o painel alterna sem parar entre "Terra Rica" e "Paraná": 12 trocas em 6 movimentos de 1 px (`dbg2.mjs`, `dbg2b.mjs`).
- **Causa provável:** o painel do município é mais alto que o do Paraná e passa a cobrir o cursor. O canvas recebe `mouseleave`, que chama `focar(null)` (`mapa.js:516-521`). O painel encolhe, o cursor volta ao canvas, e um novo `mousemove` chama `focar(cod)` (`mapa.js:510-514`), e assim por diante. Afeta os municípios do noroeste e do norte, que ficam sob o canto do painel.
- Sem captura (efeito de animação). Evidência: pilha das trocas, `mostrarMunicipio` chamado por `focar` em `mapa.js:514` e `mostrarPadrao` chamado por `focar` em `mapa.js:520`.

### 14. Produção: 404 e 500 sem página própria (em inglês, sem menu)
- **Servidor:** só 8011 (no 8010 aparece a página de depuração do Django).
- **Passos:** abrir `http://127.0.0.1:8011/obras/nao-existe/` (ou `/itaipu/convenio/nao-existe/`, `/itaipu/municipio/9999999/`).
- **Obtido:** 179 bytes, `<html lang="en">`, "Not Found / The requested resource was not found on this server.", sem menu nem link de volta. O 500 também usa a página padrão do Django (inferido, não provocado).
- **Causa provável:** não há `templates/404.html` nem `templates/500.html` (`ls templates/`).

---

## Acabamento

### 15. Restaurar do histórico gera 5.772 erros do Alpine e duplica as opções das caixas
- **Servidor:** ambos. **Páginas:** `/` e `/obras/`, a cada Voltar ou Avançar restaurado pelo htmx.
- **Obtido:** 1.443 vezes cada, `Alpine Expression Error: i is not defined` e `op is not defined` (console e `pageerror`), 5.772 registros por restauração. A caixa "Município" passa de 400 para 800 `li[role=option]` no DOM. Na tela continuam 401 visíveis, e buscar "Curitiba" mostra 1.
- **Causa provável:** a cópia do corpo guardada pelo htmx inclui os `<li>` já gerados pelo `<template x-for>` (`templates/cotton/campo_select.html:34-41`). O Alpine reinicia o componente e avalia `:id="idOpcao(i)"` e `op.valor` nesses clones, fora do escopo do `x-for`. A mesma cópia faz cada entrada do histórico pesar cerca de 460 mil caracteres (bug 2).

### 16. `/sobre-os-dados/` estoura 37 px na horizontal em 375
- **Servidor:** ambos. **Página:** `/sobre-os-dados/`, só em 375 (768 em diante passou).
- **Obtido:** `scrollWidth` 412 com janela de 375. Todos os cartões ficam com 396 px numa coluna de 343 px, cortados à direita (a coluna "Mudanças" some).
- **Causa provável:** a grade `grid items-start gap-6 lg:grid-cols-2` (`obras/templates/obras/sobre.html:7`) não define coluna abaixo de `lg`. A coluna implícita cresce até o mínimo da tabela "Últimas atualizações" (`sobre.html:49-60`, data com `whitespace-nowrap` e 4 colunas).
- **Captura:** `capturas/02-sobre-estouro-375.png`.

### 17. Município sem item ou inexistente na URL: apontamentos não abre o painel, a Itaipu abre "R$ 0" ou um erro
- **Servidor:** ambos.
- **Obtido:**
  - `/apontamentos/?fonte=tcu&municipio=4100103` (Abatiá) e `/apontamentos/?municipio=4123303`: o painel fica em "Clique num círculo…", e a URL guarda o município.
  - `/itaipu/mapa/?municipio=4100103`: o painel abre "Abatiá… R$ 0 em 0 convênios…".
  - `/itaipu/mapa/?municipio=9999999`: o painel mostra "Não foi possível carregar o município. Veja na lista.", o console registra 404 de `/itaipu/municipio/9999999/`, e o link vai para a lista com `municipio=9999999`.
  - `/apontamentos/lista/?municipio=9999999`: a lista fica vazia, com o título "Lista de apontamentos" e sem "Ver todos os municípios".
- **Causa provável:**
  - `apontamentos.js:156` só abre o painel se o município está em `dados.municipios`, e `itaipu.js:174` abre sempre.
  - `itaipu.js:85` monta o link de erro sem os filtros.
  - `apontamentos/views.py:16` deixa `municipio=None` quando o código não existe, e `lista.html:5-6` esconde o título e o link.
- **Captura:** `capturas/02-itaipu-mapa-sem-resultado.png` (relacionada, bug 18).

### 18. Mapa sem resultado manda "passar o mouse" ou "clicar num círculo" que não existe
- **Servidor:** ambos.
- **Obtido:**
  - `/?q=zzzzqqq`: o painel diz "0 obras no mapa… Passe o mouse num município para ver os números dele.", e a legenda mantém "Local aproximado".
  - `/itaipu/mapa/?q=zzzzqqq`: o mapa fica sem círculos e o painel diz "Clique num círculo do mapa…", sem dizer que o filtro não achou nada. A lista e o painel geral da Itaipu têm estado vazio (`itaipu/templates/itaipu/_vazio.html`), o mapa não.
- **Causa provável:** `mapa.js:345-348` não trata `visiveis === 0`; `itaipu/templates/itaipu/mapa.html:32` tem texto fixo.
- **Captura:** `capturas/02-itaipu-mapa-sem-resultado.png`.

### 19. Créditos dos mapas de apontamentos e Itaipu começam abertos e cobrem o pé do mapa no celular
- **Servidor:** ambos. **Páginas:** `/apontamentos/`, `/itaipu/mapa/`, sobretudo em 375.
- **Obtido:** a faixa de créditos aberta ("Dados: TCE-PR (PIT) e TCU | OpenFreeMap…") ocupa duas linhas na base do mapa, e os três links de crédito entram no Tab. No mapa de obras os créditos começam recolhidos.
- **Causa provável:** `mapa.js:625` remove `maplibregl-compact-show` no primeiro `idle`, e `apontamentos.js` e `itaipu.js` não fazem isso.
- **Captura:** `capturas/02-toque-apontamentos-painel-fora-da-tela-375.png` (pé do mapa).

---

## Diferenças DEBUG x produção
- **Estáticos:** iguais nos dois (md5 conferido). Não há `STORAGES` com manifesto (`config/settings.py:80-81`): o whitenoise serve os nomes sem hash, então o `import "../vendor/maplibre/maplibre-gl.mjs"` relativo de `mapa.js:4`, `apontamentos.js:4` e `itaipu.js:4` funciona no 8011, assim como o worker do MapLibre (`maplibre-gl-worker.mjs`, 200). Nenhum 404 de estático nas 56 cargas do 8011 (só `/favicon.ico` ao abrir os parciais soltos, que não são páginas).
- **Cache:** no 8011, `Cache-Control: max-age=60, public` com `ETag` em todo estático; no 8010, sem `Cache-Control`. Como os nomes não têm hash, depois de um deploy o navegador pode usar JS e CSS antigos por até 60 s, inclusive misturados. Risco, não observado.
- **Compressão:** nenhum dos dois comprime (sem `Content-Encoding` para `maplibre-gl.mjs`, 1,1 MB, nem para `municipios-pr.geojson`, 938 KB, com `Accept-Encoding: gzip, br`). No VPS, depende do proxy (não verificado).
- **404 e 500:** só no 8011 aparece a página padrão em inglês (bug 14).
- **Cookies `Secure` sobre HTTP:** nenhum fluxo público faz POST (filtros e painéis são GET; o `hx-headers` com CSRF em `templates/base.html:21` não chegou a ser usado). Nenhuma falha atribuível a isso foi observada.
- **Comportamento:** os bugs 1 a 13 e 15 a 19 reproduzem igual no 8011, com os mesmos scripts e os mesmos números (ex.: 5.772 erros do Alpine, painel em y=878 e y=938, foco no `body`, `municipio=4.108.304`).

## Verificado e sem problema
- **Cargas:** as 112 cargas (14 URLs × 4 larguras × 2 servidores) não deram nenhum erro de console, `pageerror`, requisição falha ou status ≥ 400 nas páginas. Os três mapas pintam em headless (fundo, malha, pontos ou círculos, controles).
- **Links:** 395 href internos únicos por servidor (24 páginas e parciais, inclusive painéis) responderam 200, com zero 3xx, 4xx ou 5xx. Números de instrumento com barra e espaço (`/itaipu/convenio/JD/JE/0018/26/`, `/itaipu/patrocinio/Termo de Patrocínio 480006964/`) respondem 200.
- **Parâmetros inválidos** (todos 200, ignorados sem derrubar a tela): `?ano=abc`, `?municipio=9999999`, `?municipio=²`, `?ordem=xxx`, `?categoria=xyz`, `?por_pagina=-1` e `abc` (volta a 20), `?page=9999`, `-1` e `abc` (última ou primeira página), `/itaipu/?ano=1999` e `2099`, `q` com 300 caracteres, `?fonte=xxx&itaipu=abc`. Rotas inexistentes dão 404. `?categoria=paralisada` (citado em 00-preparo) não existe: é ignorado e mostra o padrão; o valor válido é `parada`.
- **Item sem coordenada:** a obra `70702.41-87` e o instrumento `convenio/4500085739` abrem sem erro em 375 e 1280.
- **Nome longo:** "Santa Cruz de Monte Castelo" em 375 cabe sem estourar na caixa de filtro, nos chips e no painel (quebra em linhas). O painel da Itaipu de Foz em 375 não estoura (`scrollWidth = clientWidth = 341`).
- **Teclado:**
  - "Pular para o conteúdo" funciona.
  - Foco visível (contorno de 3 px) nas amostras: indicadores, caixas, "Ver em lista".
  - Caixa de município com busca: Enter abre, a digitação filtra, Enter escolhe e o foco volta ao botão.
  - Menu do celular: abre com foco no primeiro link, prende o Tab, Esc fecha e devolve o foco ao botão "Abrir menu", e o menu fechado fica `inert`.
- **Toque (mapa de obras, 375):** o primeiro toque mostra os números e o botão "Ver só este município", o segundo filtra, e tocar numa obra abre o balão com o resumo (`capturas/02-toque-obras-primeiro-toque-375.png`, `capturas/02-toque-obras-balao-375.png`).
- **Recarregar e colar a URL:** filtro e município na URL voltam após recarregar e em aba nova, nos três mapas (apontamentos só quando o município tem círculo, bug 17).
- **Voltar e avançar:** com 4 filtros seguidos, 4 Voltar restauram a URL e os chips na lista e no mapa (o mapa, porém, morre, bug 1). Na Itaipu e em apontamentos o clique usa `replaceState` e não cria entradas.
- **Painéis dos mapas:** em apontamentos, cliques rápidos (resposta lenta e depois uma rápida) mostram o último município, e um 500 no painel mostra "Não foi possível carregar… Veja na lista" com link correto. Na Itaipu o código é o mesmo (`itaipu.js:71-86`); o 500 ali não foi exercido porque o clique mirado em Foz caiu em Santa Terezinha.
- **Itaipu:** depois de clicar num círculo, os filtros mantêm o município (`?conjunto=convenio&municipio=4124053`), e o "Ver em lista" do painel leva o município e os filtros.
- **Modo apresentação:** esconde o menu em `lg` ou mais, troca o rótulo para "Sair da apresentação" e libera a roda do mouse. Ao recarregar, volta ao normal.
- **htmx:** trocas rápidas e resposta lenta terminam no último filtro (bug 10 para erros). Filtrar depois de ordenar mantém `ordem` e `por_pagina`.

## Não verificado
- Leitor de tela real (o efeito do `aria-live` no bug 8 é inferido do código).
- Select "Ano" da Itaipu com `onchange="this.form.submit()"` (`itaipu/templates/itaipu/_filtros.html:19`): no Chromium do macOS a seta não muda o valor sem abrir a lista (testado, sem recarga). No Windows a seta costuma mudar o valor e disparar `change` a cada tecla. Não testado.
- Safari e Firefox (outras regras de bfcache e de cota do `sessionStorage`), aparelho real com toque, navegador com GPU real.
- Fluxos de interação em 768 e 1920: só as cargas passaram nessas larguras; os fluxos foram feitos em 1280 e 375.
- Fundo do mapa sem internet (caminho `estiloOffline`).
- Resposta 500 real do servidor (simulada com `page.route`).
- Painel da Itaipu com erro 500 (ver acima).
