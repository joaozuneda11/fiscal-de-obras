/* Mapa de apontamentos, sobre a base comum (mapa-base.js). Um círculo por município, na sede,
   com tamanho por faixa de nº de apontamentos (D7) e cor por tribunal. O clique abre o painel
   do município (HTML pronto do servidor); a URL é substituída, não empilhada (D4c). Sem JS, a
   lista de apontamentos mostra tudo; sem internet, falta só o fundo. */
import {
  apresentacao, contraste, cor, criarMapa, escapar, interacao, limitesMunicipais, manterAVista, numero, numeroCabe,
  painelDoMapa, pontosDosMunicipios, raioPorFaixa, selecao,
} from "./mapa-base.js";

const contagem = (n) => `${numero(n)} ${n === 1 ? "apontamento" : "apontamentos"}`;

let mapa, dados, marcas, painel;

// Endereço com os filtros da tela (o município vai no caminho ou no parâmetro).
function comFiltros(base, extra = {}) {
  const url = new URL(base, location.href);
  for (const [k, v] of Object.entries({ ...dados.filtros, ...extra })) url.searchParams.set(k, v === "true" ? "1" : v);
  return url.href;
}

// Conteúdo da prévia (canto superior esquerdo): o município sob o cursor, o foco ou o 1º toque.
function previa(id, como) {
  const m = dados.municipios[String(id)];
  if (!m) return null;
  const partes = [m.tcepr && `${numero(m.tcepr)} do TCE-PR`, m.tcu && `${numero(m.tcu)} do TCU`].filter(Boolean).join(", ");
  const acao = String(id) === painel.atual() ? '<p class="mt-1.5 text-xs text-ink-500">Aberto no painel.</p>'
    : como === "toque" ? '<button type="button" data-mapa-acao class="fiscal-previa__acao focus-ring">Ver os apontamentos</button>'
    : como === "teclado" ? '<p class="mt-1.5 text-xs text-ink-500">Enter abre os apontamentos no painel.</p>'
    : '<p class="mt-1.5 text-xs text-ink-500">Clique para ver os apontamentos.</p>';
  return `<p class="fiscal-painel__titulo">${escapar(m.nome)}</p>
    <p class="mt-0.5 text-ink-600"><span class="font-semibold text-ink-900 tabular-nums">${contagem(m.tcepr + m.tcu)}</span>${partes ? `: ${partes}` : ""}</p>${acao}`;
}

// Na folha do celular, o círculo aberto não pode ficar por baixo dela.
function manterVisivel(cod) {
  const m = dados.municipios[cod];
  if (m) manterAVista(mapa, painel.estreito(), [m.lon, m.lat]);
}

function adicionarCamadas(malha, temFontes) {
  limitesMunicipais(mapa, malha);
  mapa.addSource("apontamentos", { type: "geojson", data: pontosDosMunicipios(dados.municipios, (m) => ({
    n: m.tcepr + m.tcu, fonte: m.tcepr && m.tcu ? "ambos" : m.tcepr ? "tcepr" : "tcu",
  })) });
  const raio = (extra = 0) => raioPorFaixa(dados.faixas, { extra });
  const cores = { tcepr: cor("--color-fonte-tcepr"), tcu: cor("--color-fonte-tcu"), ambos: cor("--color-fonte-ambos") };
  mapa.addLayer({
    id: "apontamentos-circulo", type: "circle", source: "apontamentos",
    // Círculos pequenos por cima dos grandes, para o município vizinho continuar clicável.
    layout: { "circle-sort-key": ["-", 0, ["get", "n"]] },
    paint: {
      "circle-radius": raio(),
      "circle-color": ["match", ["get", "fonte"], "tcepr", cores.tcepr, "tcu", cores.tcu, cores.ambos],
      // Opaco: no cruzamento, a cor não escurece. O contorno branco só separa os vizinhos.
      "circle-stroke-color": cor("--color-mapa-separador", "#ffffff"),
      "circle-stroke-width": 1.25,
    },
  });
  marcas = selecao(mapa, { fonte: "apontamentos", raio });
  // O número só entra no círculo onde cabe e com contraste de 4,5:1 sobre a cor; senão, só na prévia.
  if (!temFontes) return;
  const branco = "rgb(255, 255, 255)";
  const legiveis = Object.entries(cores).filter(([, c]) => contraste(c, branco) >= 4.5).map(([k]) => k);
  mapa.addLayer({
    id: "apontamentos-numero", type: "symbol", source: "apontamentos",
    filter: ["in", ["get", "fonte"], ["literal", legiveis]],
    layout: {
      "text-field": ["to-string", ["get", "n"]], "text-size": 11, "text-font": ["Noto Sans Bold"],
      "text-allow-overlap": true, "text-ignore-placement": true, "symbol-sort-key": ["-", 0, ["get", "n"]],
    },
    paint: { "text-color": branco, "text-opacity": numeroCabe(dados.faixas) },
  });
}

async function iniciar() {
  const moldura = document.querySelector("[data-mapa-moldura]");
  const bloco = document.getElementById("apontamentos-dados");
  if (!moldura || !bloco) return;
  dados = JSON.parse(bloco.textContent);
  apresentacao();
  painel = painelDoMapa(moldura, {
    aberto: dados.aberto,
    urlPainel: (cod) => comFiltros(dados.url_painel.replace("__COD__", cod)),
    urlLista: (cod) => comFiltros(dados.url_lista, { municipio: cod }),
    nomeDe: (cod) => dados.municipios[cod]?.nome,
    anuncio: (cod, nome) => {
      const m = dados.municipios[cod];
      return m ? `${nome}: ${contagem(m.tcepr + m.tcu)}.` : `Nenhum apontamento em ${nome} com estes filtros.`;
    },
    anuncioGeral: dados.anuncio,
    marcar: (id) => marcas?.marcar(id),
    aoAbrir: manterVisivel,
  });
  const criado = await criarMapa(moldura, { maxZoom: 14, creditos: "Dados: TCE-PR (PIT) e TCU · Malha municipal: IBGE" });
  if (!criado) return;
  mapa = criado.mapa;
  adicionarCamadas(criado.malha, criado.temFontes);
  const controle = interacao(mapa, {
    moldura, camada: "apontamentos-circulo", previa, marcas,
    selecionar: painel.selecionar, limpar: painel.limpar, selecionado: painel.atual,
  });
  painel.aoEscolherNaBusca(controle.lembrarOrigem);
  if (painel.atual()) {
    marcas.marcar(Number(painel.atual()));
    manterVisivel(painel.atual());
  }
  criado.estado.pronto();
}

iniciar();
