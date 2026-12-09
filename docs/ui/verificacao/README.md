# Verificação de UI dos mapas

Ferramenta reutilizável da padronização de UI (linha de base em `docs/ui/05-linha-de-base.md`). Não altera o projeto: a instância do MapLibre é exposta só dentro do Playwright, acrescentando um registro ao módulo vendorizado `maplibre-gl*.mjs` servido (`page.route`).

## Arquivos
- `paginas.mjs`: páginas, estados (URLs de `docs/ui/00-preparo.md`) e larguras. Edite aqui para mudar o que é coberto.
- `verificar.mjs`: capturas de página inteira, console/pageerror/HTTP ≥ 400/falhas de rede, axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa), rolagem lateral e altura, e, nos mapas, caixas e canto de moldura, canvas, painel, legenda, zoom, enquadrar, tela cheia, escala, créditos e dica (depois de passar o mouse sobre Curitiba). Gera `resultado.json`, `resumo.md` e `capturas/`.
- `prancha.mjs`: os três mapas lado a lado por largura e estado (`sem-filtro`, `curitiba`). Com `--depois`, põe antes em cima e depois embaixo.
- `duplicadas.py`: linhas e blocos (≥ 4 linhas) idênticos entre os JS dos mapas.

## Requisitos
Node ≥ 20 com `playwright` e `@axe-core/playwright` resolvíveis (rode de uma pasta cujo `node_modules` os tenha, ou `npm i playwright @axe-core/playwright`). Chromium do Playwright:

```sh
export PW_CHROMIUM="$(ls -d ~/Library/Caches/ms-playwright/chromium-1243/chrome-mac*/*.app/Contents/MacOS/* | head -1)"
```

## Como rodar
```sh
# linha de base (produção original) ou qualquer outra base
node verificar.mjs --base http://127.0.0.1:8011 --saida ../capturas/antes
node verificar.mjs --base http://127.0.0.1:8010 --saida ../capturas/depois-debug
# opções: --paralelo 3 (padrão), --so mapa-obras,mapa-itaipu, --larguras 375,1280

# pranchas: só uma pasta, ou comparativa
node prancha.mjs --antes ../capturas/antes --saida ../capturas/antes/pranchas
node prancha.mjs --antes ../capturas/antes --depois ../capturas/depois --saida ../capturas/comparativo

# duplicação: no disco ou num commit
python3 duplicadas.py obras/static/obras/js/mapa.js obras/static/obras/js/apontamentos.js obras/static/obras/js/itaipu.js
python3 duplicadas.py --rev 1795ebc --repo . obras/static/obras/js/mapa.js obras/static/obras/js/apontamentos.js obras/static/obras/js/itaipu.js
```

Larguras: todos os estados em 375 e 1280; em 768 e 1920, só os estados marcados `todas` (o principal de cada página e `curitiba` nos mapas). 375 px emula celular (isMobile, hasTouch, 375×812).

## Limites conhecidos
- Seletores de painel e legenda são procurados numa lista (`[data-mapa-painel]`, `#painel-municipio`, `#mapa-lateral`; `[data-mapa-legenda]`, `.fiscal-legenda`, `[aria-label="Legenda"]`). Se a refatoração mudar os nomes, acrescente-os em `medirMapa` (ou use os atributos `data-mapa-*`).
- Sem a instância do mapa (se o registro no módulo falhar), espera rede ociosa + 1 s e passa o mouse no centro do mapa.
- `net::ERR_ABORTED` (blocos cancelados pelo MapLibre) é contado à parte, não como falha.
- Fragmentos htmx rodam o axe sem as regras de documento (`html-has-lang`, `document-title`, `landmark-one-main`, `page-has-heading-one`, `region`).
