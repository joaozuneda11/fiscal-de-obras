# 00 — Preparo da auditoria (F0)

## Ambiente
- Worktree: `/Users/jmzr/Dev/fiscal-de-obras-ui`, branch `ui-padronizacao` criada de `origin/publicar-vps` (1795ebc), sem upstream.
- Banco: `db.sqlite3` do worktree, descompactado de `deploy/db-demo.sqlite3.gz` (6.807 obras, 465 apontamentos, 2.111 instrumentos da Itaipu, 399 municípios).
- **Modo DEBUG**: `runserver` em http://127.0.0.1:8010 (`.venv/bin/python manage.py runserver 127.0.0.1:8010`).
- **Modo produção**: contêiner Docker `fiscal-ui-prod` (imagem `fiscal-ui:base`, construída do Dockerfile: collectstatic, whitenoise, gunicorn, `DJANGO_DEBUG=0`) em http://127.0.0.1:8011. Volume `fiscal-ui-dados`. Cookies de sessão/CSRF são `Secure` nesse modo (HTTP local): POST com CSRF pode falhar só por isso, não é bug do VPS.
- Ambos responderam 200 em `/`, `/apontamentos/`, `/itaipu/` em 2026-12-08.

## Páginas
| Página | URL |
|---|---|
| Mapa de obras federais | `/` |
| Lista de obras | `/obras/` |
| Detalhe de obra | `/obras/<id_projeto>/` (resumo htmx: `/obras/<id>/resumo/`) |
| Sobre os dados | `/sobre-os-dados/` |
| Mapa de apontamentos | `/apontamentos/` |
| Lista de apontamentos | `/apontamentos/lista/` |
| Apontamentos de um município (htmx) | `/apontamentos/municipio/<cod_ibge>/` |
| Painel da Itaipu | `/itaipu/` |
| Mapa da Itaipu | `/itaipu/mapa/` |
| Lista da Itaipu | `/itaipu/lista/` |
| Município da Itaipu (htmx) | `/itaipu/municipio/<cod_ibge>/` |
| Detalhe de instrumento | `/itaipu/<conjunto>/<numero>/` |

## Casos extremos (use em todo teste)
| Caso | Obras federais | Apontamentos | Itaipu |
|---|---|---|---|
| Município com mais itens | Curitiba 4106902 (330) | Curitiba 4106902 (91) | Foz do Iguaçu 4108304 (215) |
| Município com zero | nenhum sem obra no total; use um filtro (ex.: `?categoria=parada&municipio=4100103`, Abatiá zerado). Atenção: `paralisada` não existe, o valor é `parada` | Abatiá 4100103 (225 zerados) | Abatiá 4100103 (169 zerados) |
| Nome mais longo | Santa Cruz de Monte Castelo 4123303 (27 caracteres); Nova Esperança do Sudoeste 4116950 | idem | idem |
| Filtro sem resultado | `/?q=zzzzqqq` (mostra "0 obras mostradas") | `/apontamentos/?fonte=tcu&itaipu=1` (0 itens; o `?fonte=tcu&municipio=4100103` não é vazio) | `/itaipu/mapa/?q=zzzzqqq` |
| Item sem coordenada | obra `70702.41-87` (414 sem lat/lon, 425 sem município) | nenhum apontamento sem município | instrumento `convenio/4500085739` (1.056 sem município) |
| Teste do usuário | Foz do Iguaçu 4108304: 125 obras | 7 apontamentos | 215 instrumentos |

Parâmetros de filtro conhecidos: apontamentos `fonte`, `itaipu=1`, `municipio`; Itaipu `conjunto`, `ano` (20xx), `destino`, `municipio`, `q`, `ordem`, `page`; obras `q`, `categoria` e outros do formulário em `obras/views.py`.


## Correções depois da F1
- `?categoria=paralisada` era um valor inexistente (ignorado em silêncio); o certo é `parada` (achado de 02-bugs.md).
- O vazio de apontamentos passou a ser `?fonte=tcu&itaipu=1` (achado de 01-inventario-mapas.md §3.18).
- Linha de base dos testes: `python manage.py test` → 247 testes, OK (2026-12-08).
