/* Mapa dos convênios da Itaipu, sobre a base comum (mapa-base.js). Um círculo por município, na
   sede, com tamanho por faixa do valor dos convênios (D7); município só com patrocínio leva um anel
   pequeno vazado. O clique abre o painel do município (HTML pronto do servidor); a URL é
   substituída, não empilhada (D4c). Sem JS, a lista mostra tudo; sem internet, falta só o fundo. */
import {
  apresentacao, cor, criarMapa, escapar, interacao, MOVIMENTO, numero, painelDoMapa, primeiraCamadaDeTexto, raioPorFaixa,
  selecao,
} from "./mapa-base.js";

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
const plural = (n, um, varios) => `${numero(n)} ${n === 1 ? um : varios}`;

function pontos(municipios) {
  return {
    type: "FeatureCollection",
    features: Object.entries(municipios).map(([cod, m]) => ({
      type: "Feature",
      id: Number(cod),
      geometry: { type: "Point", coordinates: [m.lon, m.lat] },
      properties: { valor: m.valor },
    })),
  };
}

let mapa, dados, marcas, painel;

// "R$ 2,8 bi em 108 convênios e 107 patrocínios" (prévia e anúncio).
function resumo(m) {
  const partes = [];
  if (m.n) partes.push(`<span class="font-semibold text-ink-900 tabular-nums">${BRL.format(m.valor)}</span> em ${plural(m.n, "convênio", "convênios")}`);
  if (m.patrocinios) partes.push(plural(m.patrocinios, "patrocínio", "patrocínios"));
  return partes.join(" e ") + (m.n ? "" : ", sem convênio");
}

// Endereço com os filtros da tela.
function comFiltros(base, extra = {}) {
  const url = new URL(base, location.href);
  for (const [k, v] of Object.entries({ ...dados.filtros, ...extra })) url.searchParams.set(k, v);
  return url.href;
}

// Conteúdo da prévia (canto superior esquerdo): o município sob o cursor, o foco ou o 1º toque.
function previa(id, como) {
  const m = dados.municipios[String(id)];
  if (!m) return null;
  const itens = m.n ? "convênios" : "patrocínios";
  const acao = String(id) === painel.atual() ? '<p class="mt-1.5 text-xs text-ink-500">Aberto no painel.</p>'
    : como === "toque" ? `<button type="button" data-mapa-acao class="fiscal-previa__acao focus-ring">Ver os ${itens}</button>`
    : como === "teclado" ? `<p class="mt-1.5 text-xs text-ink-500">Enter abre os ${itens} no painel.</p>`
    : `<p class="mt-1.5 text-xs text-ink-500">Clique para ver os ${itens}.</p>`;
  return `<p class="fiscal-painel__titulo">${escapar(m.nome)}</p><p class="mt-0.5 text-ink-600">${resumo(m)}</p>${acao}`;
}

// Na folha do celular, o círculo aberto não pode ficar por baixo dela: desloca só se precisar.
function manterVisivel(cod) {
  const m = dados.municipios[cod];
  if (!m || !mapa || !painel.estreito()) return;
  const h = mapa.getContainer().clientHeight;
  const y = mapa.project([m.lon, m.lat]).y;
  if (y > h * 0.45 - 40 || y < 40) mapa.easeTo({ center: [m.lon, m.lat], offset: [0, -h * 0.275], duration: MOVIMENTO });
}

function adicionarCamadas(malha) {
  const texto = primeiraCamadaDeTexto(mapa);  // limites por baixo dos nomes de cidades
  mapa.addSource("municipios", { type: "geojson", data: malha });
  mapa.addLayer({ id: "municipios-linha", type: "line", source: "municipios", paint: { "line-color": cor("--color-mapa-limite-municipio"), "line-width": 0.4, "line-opacity": 0.7 } }, texto);
  mapa.addSource("itaipu", { type: "geojson", data: pontos(dados.municipios) });
  // Raio por faixa do valor dos convênios (D7), com os raios e o fator de zoom de apontamentos. Quem
  // só tem patrocínio (valor 0) fica abaixo da 1ª faixa, com um anel de 3 px, menor que o menor cheio.
  const faixas = [{ de: 0, raio: 3 }, ...dados.faixas];
  const raio = (extra = 0) => raioPorFaixa(faixas, { valor: ["get", "valor"], extra });
  const tinta = cor("--color-mapa-magnitude");
  mapa.addLayer({
    id: "itaipu-circulo", type: "circle", source: "itaipu", filter: [">", ["get", "valor"], 0],
    // Pequenos por cima dos grandes, para o município vizinho continuar clicável.
    layout: { "circle-sort-key": ["-", 0, ["get", "valor"]] },
    paint: {
      "circle-radius": raio(),
      // Opaco: no cruzamento, a cor não escurece. O contorno branco só separa os vizinhos.
      "circle-color": tinta,
      "circle-stroke-color": cor("--color-mapa-separador", "#ffffff"),
      "circle-stroke-width": 1.25,
    },
  });
  mapa.addLayer({
    id: "itaipu-vazado", type: "circle", source: "itaipu", filter: ["==", ["get", "valor"], 0],
    paint: { "circle-radius": raio(), "circle-color": "rgba(0, 0, 0, 0)", "circle-stroke-color": tinta, "circle-stroke-width": 1.5 },
  });
  marcas = selecao(mapa, { fonte: "itaipu", raio });
}

async function iniciar() {
  const moldura = document.querySelector("[data-mapa-moldura]");
  const bloco = document.getElementById("itaipu-dados");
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
      return m ? `${nome}: ${resumo(m).replace(/<[^>]+>/g, "")}.` : `Nenhum convênio ou patrocínio em ${nome} com estes filtros.`;
    },
    anuncioGeral: dados.anuncio,
    marcar: (id) => marcas?.marcar(id),
    aoAbrir: manterVisivel,
  });
  const criado = await criarMapa(moldura, { maxZoom: 14, creditos: "Dados: relatórios mensais da Itaipu Binacional · Malha municipal: IBGE" });
  if (!criado) return;
  mapa = criado.mapa;
  adicionarCamadas(criado.malha);
  const controle = interacao(mapa, {
    moldura, camadas: ["itaipu-circulo", "itaipu-vazado"], previa, marcas,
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
