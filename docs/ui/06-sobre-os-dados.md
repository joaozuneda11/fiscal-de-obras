# Sobre os dados: fontes novas (decisão D10)

Data: 08/12/2026. Para revisão do usuário.

A página `/sobre-os-dados/` ganhou três cartões, um por fonte, no formato dos atuais: o que é a
fonte, o que o site usa, o que o dado não diz, a última coleta (data do banco), o link para a tela
do site e o link para a fonte original. Texto em `obras/templates/obras/_sobre_outras_fontes.html`.

Abaixo, cada afirmação nova e de onde ela saiu. Caminhos relativos à raiz do repositório.

## Mudanças de organização (não são afirmações)

- Sobretítulo "Transparência", no padrão das outras páginas (é o nome da seção no menu).
- Uma coluna de cartões em vez da grade de 2 colunas (fim dos buracos apontados na auditoria C6).
- Cartão "Fonte" renomeado para "Obrasgov.br: cadastro das obras", e "Últimas atualizações" para
  "Últimas atualizações do Obrasgov.br", porque agora há quatro fontes na página.
- Tabela de atualizações: a data deixou de ser `whitespace-nowrap` e a tabela recebeu
  `tabindex="0"`. Em 375 px ela rola um pouco na horizontal (cabeçalhos do kit não quebram) e o axe
  acusava `scrollable-region-focusable` (sério). Focada, ela rola pelo teclado.

## TCE-PR: obras paralisadas (PIT)

| Afirmação na página | Fonte |
|---|---|
| Portal Informação para Todos (PIT), do TCE-PR; público e sem chave, só em HTML | `apontamentos/sync/tcepr.py:3` |
| Selo "Informado pelo município" | `apontamentos/templates/apontamentos/_coletas.html:3` |
| Usa as obras paralisadas declaradas ao PIT com recurso federal | `README.md:152`; spec apontamentos `:23` |
| Entram as que citam "Federal" na coluna Fonte de Recurso, não só as exclusivamente federais | `apontamentos/sync/tcepr.py:9-10` |
| Paralisadas só com recurso municipal ou estadual ficam de fora | spec apontamentos `:27` |
| Só apontamentos com ponta federal, porque o requerimento (art. 50, §2º da CF) é dirigido a ministro de Estado | `apontamentos/templates/apontamentos/_como_ler.html:2` |
| Cada obra aparece com o link da ficha no PIT | `README.md:149`; spec apontamentos `:19` |
| Marcada à parte quando cita a Itaipu; o TCE-PR classifica esse dinheiro como federal | `_como_ler.html:7`; spec apontamentos `:24` |
| Dado declaratório, informado pelo próprio município ao Tribunal | spec apontamentos `:40`; `_como_ler.html:4` |
| O PIT não informa o local da obra; o ponto fica na sede do município | `README.md:159`; spec apontamentos `:38` |
| "Cita a Itaipu" é busca no texto da obra e do convênio; nomes de municípios com "Itaipu" não contam | `README.md:159-160` |
| A menção muitas vezes só aparece na aba Convênio, não na ficha principal | `_como_ler.html:7` |
| Os apontamentos não são pareados com as obras do Obrasgov.br | `README.md:147`; spec apontamentos `:31` |
| Obra que sai da lista (pode ter sido retomada) fica marcada com a data, nunca apagada | `apontamentos/sync/tcepr.py:13`; `apontamentos/models.py:46-47` |
| A coleta não entra na atualização diária automática | `README.md:156` ("Ainda **não** estão na coleta das 03h15") |
| A ficha de cada obra é relida quando a cópia tem mais de 7 dias | `README.md:153`; `apontamentos/sync/tcepr.py:11,47` |
| Última coleta: `concluida_em` da última `Coleta` concluída (status ok) da fonte | `apontamentos/consultas.py:56-58` |
| Link da fonte: https://pit.tce.pr.gov.br/ | `apontamentos/sync/tcepr.py:39` |

## TCU: contas irregulares e inidôneas

| Afirmação na página | Fonte |
|---|---|
| Selo "Listas de responsáveis do TCU" | `_coletas.html:4` |
| O TCU publica listas de responsáveis; o site usa contas julgadas irregulares e inidôneos | spec apontamentos `:25-26`; `apontamentos/sync/tcu.py:31` |
| Inidônea: empresa proibida de licitar com a União | `_como_ler.html:5` |
| Contas irregulares: empresa ou entidade com contas julgadas irregulares pelo TCU | `_como_ler.html:6` |
| Só registros do Paraná com CNPJ | `README.md:154-155`; spec apontamentos `:76` |
| Situados pelo município que a própria lista informa | spec apontamentos `:26,65` |
| Link do acompanhamento do processo e, quando há, do acórdão | spec apontamentos `:80`; `apontamentos/templates/apontamentos/_item.html:27-28` |
| A data mostrada é a do trânsito em julgado | `apontamentos/models.py:58`; `_item.html:23` |
| Pessoas físicas (CPF) não são gravadas | `README.md:155`; spec apontamentos `:62-64,78` |
| A lista de inabilitados, que no Paraná só tem CPF, fica de fora | spec apontamentos `:76-77` |
| Registro sem município reconhecido não entra no mapa, fica só na lista | `apontamentos/templates/apontamentos/_resumo.html:6`; spec apontamentos `:65-66` |
| Não pareados com as obras do Obrasgov.br | `README.md:147` |
| Registro que sai da lista (ex.: sanção vencida) fica marcado com a data, nunca apagado | `apontamentos/models.py:46-47`; spec apontamentos `:53` |
| A coleta não entra na atualização diária automática | `README.md:156` |
| Link da fonte: https://certidoes.apps.tcu.gov.br/, rotulado "Plataforma de Certidões do TCU" | host da API em `apontamentos/sync/tcu.py:30`; o rótulo é o `<title>` da página, conferido em 08/12/2026 |

Frase entre os cartões do TCE-PR e do TCU: "Um apontamento não é prova de irregularidade: é um
ponto de partida para pedir informação. Confira sempre na fonte." (`_como_ler.html:9`).

## Itaipu Binacional: convênios e patrocínios

| Afirmação na página | Fonte |
|---|---|
| Selo "PDFs mensais da Itaipu" | `itaipu/templates/itaipu/_coleta.html:2` |
| A Itaipu publica na página de transparência PDFs mensais de convênios (desde nov/2019) e patrocínios (desde out/2019) | `README.md:164` |
| Não há API nem planilha; o site lê as tabelas dos PDFs | `README.md:164`; spec Itaipu `:26-27` |
| Guarda uma cópia de cada PDF | `README.md:171` |
| Cada linha de PDF é guardada como veio, agrupada pelo instrumento (número do convênio ou do termo de patrocínio) | `README.md:172` |
| Somam o convênio original e o termo de patrocínio | `README.md:173` |
| O aditamento troca o valor pelo "Para" mais recente e nunca soma como dinheiro novo | `README.md:173` |
| Acordo de cooperação, protocolo de intenções e aditamento com original anterior a nov/2019 aparecem, mas não somam | `README.md:173` |
| Até out/2022 só valor total (com contrapartida); de nov/2022 em diante também a parte da Itaipu e a contrapartida | `README.md:174` |
| Somas, comparação entre anos, mapa e rankings usam o valor total; a parte da Itaipu aparece à parte, só no formato novo, e nunca se soma | `README.md:174` (regra de 03/12/2026; o spec `:53` diz o contrário e está superado) |
| Os PDFs não trazem CNPJ nem município; o local sai do texto e cada item mostra de onde | `_coleta.html:3`; `README.md:175` |
| Na dúvida, "sem local identificado" | `README.md:175`; spec Itaipu `:85` |
| A data é só o mês do relatório | spec Itaipu `:28` |
| Célula de valor ambígua fica sem número, com alerta; o valor nunca é deduzido | `README.md:173-174`; spec Itaipu `:55` |
| Se o site trocar o conteúdo de um PDF, a versão anterior fica inativa, não é apagada | `README.md:171` |
| Doações, licitações e viagens ficam de fora | spec Itaipu `:16,79` (o spec diz "por ora") |
| Última coleta: `concluida_em` da última `Coleta` concluída; avisos da coleta num `<details>`, como no rodapé | `itaipu/consultas.py:142-143`; `_coleta.html:5-10` |
| Link da fonte: https://www.itaipu.gov.br/institucional/transparencia | `README.md:164`; `itaipu/sync/fonte.py:20` |

## Deixado de fora por falta de fonte ou por cautela

- Contagens (paralisadas, CNPJs, instrumentos). Os `totais` da coleta têm esses números, mas as
  chaves não estão documentadas para leitura pública. Só entra a data.
- Se a coleta da Itaipu é automática ou não: o README não diz, e o spec só propõe entrar nas 03h15
  (spec Itaipu `:74`). Por isso a frase "não entra na atualização diária automática" está só nos
  cartões do TCE-PR e do TCU.
- Uma frase "não é prova de irregularidade" para a Itaipu: nenhuma fonte diz isso dos convênios.
- Link público para as listas do TCU: o código usa a API (`/api/publico/responsaveis-…`), que não
  é página para pessoas. O link vai para a raiz da Plataforma de Certidões.
- O link da Itaipu responde 403 a `curl`, provavelmente bloqueio de robô. Não abri no navegador.

## Para revisar

1. A frase "a coleta não entra na atualização diária automática" fica velha quando as coletas
   entrarem no agendamento das 03h15.
2. "Doações, licitações e viagens ficam de fora" depende do recorte atual; o spec diz que viagens é a
   próxima candidata.
