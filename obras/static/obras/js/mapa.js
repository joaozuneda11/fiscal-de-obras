/* Mapa das obras federais, sobre a base comum (mapa-base.js). Coroplético dos municípios (nº de
   obras ou valor previsto) com as obras por cima: pontos por situação e grupos com o anel das
   situações. Os dados vêm prontos do servidor (bloco JSON #obras-dados, trocado pelo htmx a cada
   filtro). Sem JS, a lista e os indicadores continuam funcionando; sem internet, falta só o fundo. */
import {
  apresentacao, atualizarUrl, criarMapa, cor, escapar, estados, interacao, LIMITES_PR, limitesMunicipais, manterAVista, maplibregl,
  marcaSob, MOVIMENTO, numero, painelDoMapa, primeiraCamadaDeTexto, selecao, sincronizarLinks,
} from "./mapa-base.js";

const ORDEM = ["parada", "atrasada", "sem_inicio", "em_execucao", "cadastrada", "concluida", "cancelada", "outra"];
const ROTULOS = {
  parada: ["parada", "paradas"], atrasada: ["atrasada", "atrasadas"], sem_inicio: ["sem início", "sem início"],
  em_execucao: ["em execução", "em execução"], cadastrada: ["cadastrada", "cadastradas"],
  concluida: ["concluída", "concluídas"], cancelada: ["cancelada", "canceladas"], outra: ["outra situação", "outras situações"],
};
// Coroplético em ardósia (a cor fica reservada às situações das obras), com cortes fixos: o mesmo
// tom quer dizer o mesmo valor em qualquer filtro, como o tamanho dos círculos nos outros mapas (D7).
// Nº de obras: 1 / 2–3 / 4–9 / 10+ (04 §10.2). Valor previsto: até R$ 1 mi / 1–5 mi / 5–20 mi /
// 20 mi+, perto dos quartis dos municípios com obra no filtro padrão (mediana R$ 0,9 mi) e em
// "Todas" (3º quartil R$ 20 mi). Zero e "sem valor informado" são classes à parte (bug 28).
const CORTES = {
  n: [{ de: 1, rotulo: "1" }, { de: 2, rotulo: "2–3" }, { de: 4, rotulo: "4–9" }, { de: 10, rotulo: "10+" }],
  v: [{ de: 1, rotulo: "até 1 mi" }, { de: 1e6, rotulo: "1–5 mi" }, { de: 5e6, rotulo: "5–20 mi" }, { de: 2e7, rotulo: "20 mi+" }],
};
// Opacidade do coroplético na vista do estado (até o zoom 8); a legenda pinta as amostras assim (04 #9).
const OPACIDADE = 0.78;

let mapa, malha, dados, moldura, cartao, controle, marcas, balao, legenda, painel;
let metrica = "n";             // colorir municípios por quantidade ("n") ou valor previsto ("v")
const ocultas = new Set();     // situações escondidas pela legenda (só no mapa)
const marcadores = new Map();  // grupos desenhados como HTML (anel por situação)
const resumos = {};
const limitesMunicipio = {}, nomes = {};

/* ---------- utilidades ---------- */

const plural = (n, c) => ROTULOS[c][n === 1 ? 0 : 1];
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// Espaço inseparável depois de "R$" e antes do sufixo: "R$ 12,6 mi" não quebra no fim da linha.
const NBSP = " ";
function reais(v) {
  if (!v) return `R$${NBSP}0`;
  for (const [limite, sufixo] of [[1e9, "bi"], [1e6, "mi"], [1e3, "mil"]]) {
    if (Math.abs(v) >= limite) return `R$${NBSP}${(v / limite).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}${NBSP}${sufixo}`;
  }
  return `R$${NBSP}${numero(Math.round(v))}`;
}

function lerDados() {
  const el = document.getElementById("obras-dados");
  return el ? JSON.parse(el.textContent) : null;
}

function caixa(coords, limites = [[180, 90], [-180, -90]]) {
  for (const c of coords) {
    if (typeof c[0] === "number") {
      limites[0][0] = Math.min(limites[0][0], c[0]); limites[0][1] = Math.min(limites[0][1], c[1]);
      limites[1][0] = Math.max(limites[1][0], c[0]); limites[1][1] = Math.max(limites[1][1], c[1]);
    } else caixa(c, limites);
  }
  return limites;
}

/* ---------- dados para o mapa ---------- */

// Obras no mesmo ponto (em geral, centro do município) se abrem numa espiral de ~55 m por
// volta: dá para clicar em cada uma de perto; de longe continuam agrupadas.
function pontosGeoJSON() {
  const porLugar = new Map();
  const features = [];
  dados.pontos.forEach((p) => {
    if (ocultas.has(p.c)) return;
    const chave = p.lat + "," + p.lon;
    const i = porLugar.get(chave) || 0;
    porLugar.set(chave, i + 1);
    let { lat, lon } = p;
    if (i) {
      const raio = 0.0005 * Math.sqrt(i), angulo = i * 2.39996;  // ângulo de ouro
      lat += raio * Math.sin(angulo);
      lon += (raio * Math.cos(angulo)) / Math.cos((lat * Math.PI) / 180);
    }
    features.push({ type: "Feature", geometry: { type: "Point", coordinates: [lon, lat] }, properties: { id: p.id, c: p.c, a: p.a ? 1 : 0 } });
  });
  return { type: "FeatureCollection", features };
}

// Contagem e valor do município só com as situações visíveis. semValor: tem obra, mas nenhuma
// com valor previsto informado (o servidor manda null, não 0).
function doMunicipio(cod) {
  const m = dados.municipios[String(cod)];
  const r = { n: 0, v: 0, c: {}, semValor: false };
  if (!m) return r;
  let comValor = false;
  for (const c of ORDEM) {
    if (!m.c[c] || ocultas.has(c)) continue;
    r.c[c] = m.c[c];
    r.n += m.c[c];
    if (m.v[c] !== null && m.v[c] !== undefined) { r.v += m.v[c]; comValor = true; }
  }
  r.semValor = r.n > 0 && !comValor;
  return r;
}

// Cor composta como o mapa pinta: a cor a OPACIDADE sobre o fundo do mapa.
function naOpacidade(rgb, fundo) {
  const [a, b] = [rgb, fundo].map((c) => c.match(/\d+/g).slice(0, 3).map(Number));
  return `rgb(${a.map((x, i) => Math.round(x * OPACIDADE + b[i] * (1 - OPACIDADE))).join(", ")})`;
}

// Hachura do "sem valor informado": traço diagonal num quadrado de 8 px, por cima da cor própria.
function hachura() {
  const t = document.createElement("canvas");
  t.width = t.height = 8;
  const g = t.getContext("2d");
  g.strokeStyle = cor("--color-mapa-limite-municipio");
  g.lineWidth = 1.25;
  g.beginPath();
  g.moveTo(-2, 10); g.lineTo(10, -2);
  g.moveTo(-2, 2); g.lineTo(2, -2);
  g.moveTo(6, 10); g.lineTo(10, 6);
  g.stroke();
  return g.getImageData(0, 0, 8, 8);
}

/* ---------- camadas ---------- */

function adicionarCamadas() {
  const antes = primeiraCamadaDeTexto(mapa);  // municípios ficam por baixo dos nomes de cidades
  mapa.addSource("veu", {
    type: "geojson",
    data: { type: "Feature", geometry: { type: "Polygon", coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]]] } },
  });
  // Esmaece o entorno; o Paraná aparece por cima, com as faixas.
  mapa.addLayer({ id: "veu", type: "fill", source: "veu", paint: { "fill-color": "#f1f5f9", "fill-opacity": 0.6 } }, antes);
  // Malha com o código IBGE como id da feição: feature-state do coroplético, do foco e da seleção.
  limitesMunicipais(mapa, malha, { promoteId: "cod_ibge" });
  mapa.addLayer({
    id: "municipios", type: "fill", source: "municipios",
    // De perto, as faixas clareiam para as ruas aparecerem.
    paint: {
      "fill-color": cor("--color-mapa-zero", "#ffffff"),
      "fill-opacity": ["interpolate", ["linear"], ["zoom"],
        8, ["case", ["boolean", ["feature-state", "foco"], false], 0.95, OPACIDADE],
        12, ["case", ["boolean", ["feature-state", "foco"], false], 0.6, 0.4]],
    },
  }, "municipios-linha");
  // "Sem valor informado" (modo valor): hachura por cima da cor própria, para não parecer zero.
  mapa.addImage("hachura", hachura());
  mapa.addLayer({
    id: "municipios-sem-valor", type: "fill", source: "municipios",
    paint: { "fill-pattern": "hachura", "fill-opacity": ["case", ["boolean", ["feature-state", "semValor"], false], 0.9, 0] },
  }, "municipios-linha");
  // Foco (passar o mouse, teclado) e seleção com o anel duplo comum, por baixo dos nomes.
  marcas = selecao(mapa, { fonte: "municipios", geometria: "poligono", antes });

  // Obras: grupos calculados pelo MapLibre, com a contagem de cada situação dentro do grupo.
  const propriedades = {};
  ORDEM.forEach((c) => { propriedades[c] = ["+", ["case", ["==", ["get", "c"], c], 1, 0]]; });
  mapa.addSource("obras", { type: "geojson", data: pontosGeoJSON(), cluster: true, clusterRadius: 44, clusterMaxZoom: 14, clusterProperties: propriedades });

  const coresCat = ["match", ["get", "c"]];
  ORDEM.forEach((c) => coresCat.push(c, cor("--color-cat-" + c)));
  coresCat.push(cor("--color-cat-outra"));
  const ehParada = ["==", ["get", "c"], "parada"];
  // O zoom tem de ficar no topo da expressão; a situação decide dentro de cada parada.
  const raio = (parada, outra) => ["interpolate", ["linear"], ["zoom"],
    6, ["case", ehParada, parada, outra], 10, ["case", ehParada, parada + 2, outra + 2], 15, ["case", ehParada, parada + 4, outra + 4]];
  const soltos = ["!", ["has", "point_count"]];
  mapa.addLayer({
    id: "obras", type: "circle", source: "obras", filter: soltos,
    paint: {
      "circle-color": coresCat,
      // Parada tem segunda codificação além da cor: maior e com contorno escuro.
      "circle-radius": raio(6.5, 5),
      "circle-stroke-color": ["case", ehParada, cor("--color-ink-900"), ["==", ["get", "c"], "cancelada"], cor("--color-ink-700"), "#ffffff"],
      "circle-stroke-width": ["case", ehParada, 2.25, ["==", ["get", "c"], "cancelada"], 2, 1.5],
    },
  });
  // Local aproximado: miolo branco, como na legenda.
  mapa.addLayer({
    id: "obras-aprox", type: "circle", source: "obras", filter: ["all", soltos, ["==", ["get", "a"], 1]],
    paint: { "circle-color": "#ffffff", "circle-radius": ["interpolate", ["linear"], ["zoom"], 6, 1.6, 15, 2.8] },
  });
  mapa.addLayer({
    id: "obra-foco", type: "circle", source: "obras", filter: ["==", ["get", "id"], ""],
    paint: { "circle-color": "rgba(0,0,0,0)", "circle-radius": raio(11, 9.5), "circle-stroke-color": cor("--color-mapa-foco"), "circle-stroke-width": 2 },
  });
}

const coresFaixas = () => [1, 2, 3, 4].map((i) => cor(`--color-mapa-faixa-${i}`));

function pintarMunicipios() {
  if (!mapa.getSource("municipios")) return;
  // Sem removeFeatureState: o foco e a seleção moram no mesmo feature-state.
  for (const f of malha.features) {
    const cod = f.properties.cod_ibge;
    const m = doMunicipio(cod);
    const semValor = metrica === "v" && m.semValor;
    mapa.setFeatureState({ source: "municipios", id: cod }, { valor: metrica === "n" ? m.n : m.v, semValor });
  }
  const cores = coresFaixas();
  const passos = ["step", ["coalesce", ["feature-state", "valor"], 0], cor("--color-mapa-zero", "#ffffff")];
  CORTES[metrica].forEach((c, i) => passos.push(c.de, cores[i]));
  mapa.setPaintProperty("municipios", "fill-color",
    ["case", ["boolean", ["feature-state", "semValor"], false], cor("--color-mapa-sem-dado"), passos]);
  desenharEscala();
}

/* ---------- prévia (canto superior esquerdo) ---------- */

function barra(contagens, total) {
  return `<span class="fiscal-barra" aria-hidden="true">${ORDEM.filter((c) => contagens[c])
    .map((c) => `<span data-c="${c}" style="width:${((100 * contagens[c]) / total).toFixed(2)}%;background:var(--color-cat-${c})"></span>`).join("")}</span>`;
}

function listaContagens(contagens) {
  return `<ul class="fiscal-contagens">${ORDEM.filter((c) => contagens[c]).map((c) =>
    `<li><span class="fiscal-cor fiscal-cor--${c}" aria-hidden="true"></span><span>${escapar(maiuscula(plural(contagens[c], c)))}</span><span class="tabular-nums font-medium text-ink-900">${numero(contagens[c])}</span></li>`).join("")}</ul>`;
}

function frase(contagens) {
  return ORDEM.filter((c) => contagens[c]).map((c) => numero(contagens[c]) + " " + plural(contagens[c], c)).join(", ");
}

// O município sob o cursor, o foco do teclado ou o 1º toque.
function previa(id, como) {
  const m = doMunicipio(id);
  const nome = nomes[id];
  if (!nome) return null;
  const acao = String(id) === painel.atual() ? '<p class="mt-1.5 text-xs text-ink-500">Aberto no painel.</p>'
    : como === "toque" ? '<button type="button" data-mapa-acao class="fiscal-previa__acao focus-ring">Abrir no painel</button>'
    : como === "teclado" ? '<p class="mt-1.5 text-xs text-ink-500">Enter abre o município no painel.</p>'
    : '<p class="mt-1.5 text-xs text-ink-500">Clique para abrir o município no painel.</p>';
  // D9: a contagem é pela sede da obra, e o rótulo diz quantas de outra sede também passam por ali.
  const t = dados.municipios[String(id)]?.t || 0;
  const tambem = t ? `; <span class="tabular-nums">${numero(t)}</span> ${m.n ? "também " : ""}${t === 1 ? "passa" : "passam"} por aqui` : "";
  return `<p class="fiscal-painel__titulo">${escapar(nome)}</p>
    ${m.n ? `<p class="mt-0.5 text-ink-600"><span class="font-semibold text-ink-900 tabular-nums">${numero(m.n)}</span> ${m.n === 1 ? "obra" : "obras"} com sede aqui${tambem}</p>
      <p class="text-ink-600">${m.semValor ? "Valor previsto não informado" : `<span class="tabular-nums">${reais(m.v)}</span> previstos`}</p>
      <div class="mt-2">${barra(m.c, m.n)}</div><div class="mt-2">${listaContagens(m.c)}</div>`
      : `<p class="mt-0.5 text-ink-600">${t ? `Nenhuma obra com sede aqui${tambem}.` : "Nenhuma obra com estes filtros."}</p>`}${acao}`;
}

// Prévia de uma marca que não é município (obra solta ou grupo).
function previaLivre(html) {
  cartao.innerHTML = html;
  cartao.hidden = false;
}

/* ---------- grupos (HTML) ---------- */

// Anel com a proporção de cada situação e um separador branco entre os segmentos (bug 18): sem
// ele, parada e atrasada viram um anel só sob deuteranopia, protanopia e acromatopsia.
const SEPARADOR = 1.6;  // % da volta (cerca de 6°)
function anel(props, total) {
  const presentes = ORDEM.filter((c) => props[c]);
  const vao = presentes.length > 1 ? SEPARADOR : 0;
  let inicio = 0;
  const partes = [];
  presentes.forEach((c) => {
    const fim = inicio + (100 * props[c]) / total;
    const corte = Math.max(inicio, fim - vao);
    partes.push(`var(--color-cat-${c}) ${inicio.toFixed(2)}% ${corte.toFixed(2)}%`);
    if (vao) partes.push(`var(--color-mapa-separador) ${corte.toFixed(2)}% ${fim.toFixed(2)}%`);
    inicio = fim;
  });
  return `conic-gradient(${partes.join(", ")})`;
}

function previaGrupo(p) {
  const n = p.point_count;
  return `<p class="fiscal-painel__titulo">${numero(n)} obras próximas</p>
    <div class="mt-2">${barra(p, n)}</div><div class="mt-2">${listaContagens(p)}</div>
    <p class="mt-2 text-xs text-ink-500">Clique no grupo para aproximar.</p>`;
}

function criarGrupo(f) {
  const p = f.properties, n = p.point_count;
  const tamanho = n < 10 ? 36 : n < 100 ? 42 : 50;
  const el = document.createElement("button");
  el.type = "button";
  el.className = "fiscal-grupo";
  el.style.width = el.style.height = tamanho + "px";
  el.setAttribute("aria-label", `Grupo de ${numero(n)} obras: ${frase(p)}. Aproximar.`);
  // Segunda codificação da parada, além da cor: um selo com o número de paradas, com o contorno
  // escuro da bolinha de parada da legenda.
  const paradas = p.parada ? `<span class="fiscal-grupo__paradas" aria-hidden="true">${numero(p.parada)}</span>` : "";
  el.innerHTML = `<span class="fiscal-grupo__anel" style="background:${anel(p, n)}"><span class="fiscal-grupo__n">${numero(n)}</span></span>${paradas}`;
  el.addEventListener("click", async (e) => {
    e.stopPropagation();
    const zoom = await mapa.getSource("obras").getClusterExpansionZoom(p.cluster_id);
    mapa.easeTo({ center: f.geometry.coordinates, zoom: Math.min(zoom, 17), duration: MOVIMENTO });
  });
  const mostrar = () => previaLivre(previaGrupo(p));
  const esconder = () => controle.mostrar(null);
  el.addEventListener("mouseenter", mostrar);
  el.addEventListener("mouseleave", esconder);
  el.addEventListener("focus", mostrar);
  el.addEventListener("blur", esconder);
  return new maplibregl.Marker({ element: el }).setLngLat(f.geometry.coordinates);
}

function atualizarGrupos() {
  if (!mapa.getSource("obras") || !mapa.isSourceLoaded("obras")) return;
  const vistos = new Set();
  for (const f of mapa.querySourceFeatures("obras")) {
    if (!f.properties.cluster) continue;
    const id = f.properties.cluster_id;
    if (vistos.has(id)) continue;
    vistos.add(id);
    if (!marcadores.has(id)) marcadores.set(id, criarGrupo(f).addTo(mapa));
  }
  for (const [id, m] of marcadores) {
    if (!vistos.has(id)) { m.remove(); marcadores.delete(id); }
  }
}

function limparGrupos() {
  for (const m of marcadores.values()) m.remove();
  marcadores.clear();
}

/* ---------- legenda (canto superior direito, do template) ---------- */

function desenharSituacoes() {
  const itens = dados.legenda || [];
  legenda.querySelector("[data-situacoes]").innerHTML = itens.length ? itens.map((i) => {
    const visivel = !ocultas.has(i.c);
    return `<button type="button" class="fiscal-legenda__item focus-ring" data-situacao="${escapar(i.c)}" aria-pressed="${visivel}">
      <span class="fiscal-cor ${visivel ? "fiscal-cor--" + escapar(i.c) : "fiscal-cor--oculta"}" aria-hidden="true"></span>
      <span class="fiscal-legenda__rotulo">${escapar(i.rotulo)}</span><span class="tabular-nums font-medium">${numero(i.n)}</span></button>`;
  }).join("") : '<p class="text-ink-600">Nenhuma obra com estes filtros.</p>';
}

// Faixas fixas, depois "nenhuma obra" e, no modo valor, "sem valor informado", como itens à parte
// (DESIGN §8). As amostras saem na opacidade em que o mapa pinta, sobre o fundo dele.
function desenharEscala() {
  const fundo = "rgb(242, 243, 240)";  // fundo do Positron (04 §1)
  const amostra = (c) => naOpacidade(c, fundo);
  const cores = coresFaixas();
  legenda.querySelector("[data-escala]").innerHTML = CORTES[metrica]
    .map((c, i) => `<span style="--fiscal-faixa:${amostra(cores[i])}">${c.rotulo}</span>`).join("");
  legenda.querySelector("[data-classes]").innerHTML =
    `<p class="fiscal-legenda__linha"><span class="fiscal-amostra-area" style="--fiscal-faixa:${amostra(cor("--color-mapa-zero", "#ffffff"))}" aria-hidden="true"></span>Nenhuma obra</p>`
    + (metrica === "v" ? `<p class="fiscal-legenda__linha"><span class="fiscal-amostra-area fiscal-amostra-area--sem-valor" style="--fiscal-faixa:${amostra(cor("--color-mapa-sem-dado"))}" aria-hidden="true"></span>Obras sem valor informado</p>` : "");
}

function ligarLegenda() {
  legenda.addEventListener("click", (e) => {
    const item = e.target.closest("[data-situacao]");
    if (item) {
      const c = item.dataset.situacao;
      ocultas.has(c) ? ocultas.delete(c) : ocultas.add(c);
      redesenhar();
      legenda.querySelector(`[data-situacao="${c}"]`)?.focus();
      return;
    }
    const botao = e.target.closest("[data-metrica]");
    if (botao && botao.dataset.metrica !== metrica) {
      metrica = botao.dataset.metrica;
      legenda.querySelectorAll("[data-metrica]").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
      const titulo = legenda.querySelector(".fiscal-legenda__titulo");
      if (titulo) titulo.textContent = metrica === "v" ? "Obras por município (R$ previstos)" : "Obras por município (nº)";
      pintarMunicipios();
    }
  });
}

/* ---------- painel do município (D1a) ---------- */

const filtroMunicipio = () => (dados.municipio_ativo_cod ? String(dados.municipio_ativo_cod) : null);

// A seleção vai na URL como ?aberto= (substituída, D4c): ?municipio= é o filtro, que o htmx empilha.
// "Ver em lista" (cabeçalho e véu de erro) leva o município aberto, ou o filtrado.
function aoTrocar(cod) {
  atualizarUrl({ aberto: cod && cod !== filtroMunicipio() ? cod : null });
  sincronizarLinks({ municipio: cod || filtroMunicipio() }, { seletor: "#botao-ver-lista a, .fiscal-veu--erro a" });
}

function comFiltros(base) {
  return dados.filtros ? `${base}?${dados.filtros}` : base;
}

// Na folha do celular, o município aberto não pode ficar por baixo dela.
function manterVisivel(cod) {
  const b = limitesMunicipio[cod];
  if (b) manterAVista(mapa, painel.estreito(), [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2]);
}

function criarPainel() {
  painel = painelDoMapa(moldura, {
    aberto: dados.aberto,
    urlPainel: (cod) => comFiltros(dados.url_painel.replace("__COD__", cod)),
    urlLista: (cod) => {
      const url = new URL(dados.url_lista, location.href);
      url.search = dados.filtros;
      url.searchParams.set("municipio", cod);
      return url.href;
    },
    nomeDe: (cod) => nomes[cod],
    anuncio: (cod, nome) => {
      const m = doMunicipio(cod);
      return m.n ? `${nome}: ${numero(m.n)} ${m.n === 1 ? "obra" : "obras"} com sede aqui.` : `Nenhuma obra com sede em ${nome} com estes filtros.`;
    },
    anuncioGeral: () => dados.anuncio,
    marcar: (id) => marcas?.marcar(id),
    aoAbrir: (cod) => mapa && manterVisivel(cod),
    aoTrocar,
  });
  // "Ver só este município" aplica o filtro (htmx, URL empilhada); "Voltar ao Paraná" o tira.
  moldura.addEventListener("click", (e) => {
    const so = e.target.closest("[data-filtrar-municipio]");
    const voltar = e.target.closest("[data-voltar-parana]");
    if (!so && !voltar) return;
    e.preventDefault();
    if (so) return trocarMunicipio(so.dataset.filtrarMunicipio);
    controle?.fechar();
    trocarMunicipio("");
  });
}

/* ---------- obras soltas: prévia e balão ---------- */

function trocarMunicipio(codigo) {
  const campo = document.querySelector("#filtros-obras [name=municipio]");
  if (!campo) return;
  campo.value = String(codigo);
  campo.dispatchEvent(new Event("change", { bubbles: true }));  // o htmx filtra no "change" e a caixa do filtro se atualiza
}

// Cada abertura do balão ganha um número; resposta de uma abertura anterior (outra obra, ou
// balão já fechado) é descartada em vez de aparecer no balão de agora.
let aberturaBalao = 0;

function carregarResumo(id) {
  const abertura = ++aberturaBalao;
  if (resumos[id]) { balao.setHTML(resumos[id]); return; }
  const atual = () => abertura === aberturaBalao && balao.isOpen();
  fetch(dados.url_resumo.replace("__ID__", encodeURIComponent(id)), { headers: { "HX-Request": "true" } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then((html) => { resumos[id] = html; if (atual()) balao.setHTML(html); })
    .catch(() => { if (atual()) balao.setHTML('<p class="text-ink-600">Não foi possível carregar o resumo. Clique na obra de novo.</p>'); });
}

// Pontos e grupos ficam por cima dos municípios: aqui eles respondem, e a interação do município
// (base) fica de fora. Passar o mouse numa obra mostra a prévia dela; o clique abre o balão.
function interceptar(e, tipo) {
  if (tipo === "mover" && e.originalEvent.target.closest?.(".fiscal-grupo")) return true;
  const obra = marcaSob(mapa, e.point, ["obras"]);
  if (tipo === "clique") {
    if (!obra) { balao.remove(); return false; }
    balao.setLngLat(obra.geometry.coordinates).setHTML('<p class="text-ink-500">Carregando…</p>').addTo(mapa);
    carregarResumo(obra.properties.id);
    return true;
  }
  if (!obra) { mapa.setFilter("obra-foco", ["==", ["get", "id"], ""]); return false; }
  const p = obra.properties;
  mapa.getCanvas().style.cursor = "pointer";
  mapa.setFilter("obra-foco", ["==", ["get", "id"], p.id]);
  const rotulo = (dados.legenda.find((i) => i.c === p.c) || {}).rotulo || p.c;
  previaLivre(`<p class="fiscal-painel__titulo">${escapar(rotulo)}</p>${p.a ? '<p class="mt-0.5 text-ink-600">Local aproximado (centro do município)</p>' : ""}
    <p class="mt-1.5 text-xs text-ink-500">Clique para ver o resumo da obra.</p>`);
  return true;
}

/* ---------- ciclo ---------- */

function enquadrar(duracao) {
  const { clientWidth: w, clientHeight: h } = mapa.getContainer();
  if (!w || !h) return;
  const opcoes = { padding: { top: 56, bottom: 56, left: 40, right: Math.min(120, w * 0.12) }, duration: duracao, maxZoom: 11 };
  const cod = dados.municipio_ativo_cod;
  if (cod && limitesMunicipio[cod]) return mapa.fitBounds(limitesMunicipio[cod], opcoes);
  const visiveis = dados.pontos.filter((p) => !ocultas.has(p.c));
  if (!visiveis.length) return mapa.fitBounds(LIMITES_PR, opcoes);
  const b = new maplibregl.LngLatBounds();
  visiveis.forEach((p) => b.extend([p.lon, p.lat]));
  mapa.fitBounds(b, opcoes);
}

// Redesenha pontos, faixas e legenda com os dados e as situações visíveis de agora.
function redesenhar() {
  limparGrupos();
  mapa.getSource("obras").setData(pontosGeoJSON());
  desenharSituacoes();
  pintarMunicipios();
}

function aoFiltrar() {
  const novos = lerDados();
  if (!novos) return;
  // Guarda já: filtro que chega enquanto o fundo carrega é o que o "style.load" vai desenhar.
  dados = novos;
  // Situação que sumiu do filtro não fica "oculta" escondida para a próxima vez.
  for (const c of [...ocultas]) if (!dados.legenda.some((i) => i.c === c)) ocultas.delete(c);
  // Filtro sem resultado: o véu "Nenhuma obra com estes filtros" (bug 22); o template só o põe
  // no carregamento da página.
  estados(moldura).vazio(!!dados.vazio);
  // O município aberto continua aberto, com os números do filtro novo; a URL que o htmx empilhou
  // ganha o ?aberto= de volta, e "Ver em lista" (trocado por OOB) volta a levar o município.
  const aberto = painel.atual();
  if (aberto) painel.selecionar(aberto);
  else aoTrocar(null);
  if (!mapa || !mapa.getSource("obras")) return;
  balao.remove();
  redesenhar();
  enquadrar(MOVIMENTO);
}

async function iniciar() {
  moldura = document.querySelector("[data-mapa-moldura]");
  dados = lerDados();
  if (!moldura || !dados || mapa) return;
  apresentacao();
  cartao = moldura.querySelector("[data-mapa-previa]");
  legenda = moldura.querySelector("[data-mapa-legenda]");
  criarPainel();
  const criado = await criarMapa(moldura, { maxZoom: 18, creditos: "Dados: Obrasgov.br · Malha municipal: IBGE" });
  if (!criado) return;
  ({ mapa, malha } = criado);
  for (const f of malha.features) {
    limitesMunicipio[f.properties.cod_ibge] = caixa(f.geometry.coordinates);
    nomes[f.properties.cod_ibge] = f.properties.nome;
  }
  adicionarCamadas();
  // Sem closeOnClick: o MapLibre fecharia o balão recém-aberto ao clicar de uma obra em outra
  // (o fechamento da obra anterior roda no mesmo clique). O clique fora de obra fecha em interceptar.
  balao = new maplibregl.Popup({ offset: 12, maxWidth: "20rem", focusAfterOpen: true, closeOnClick: false });
  balao.on("close", () => { aberturaBalao++; });
  // Esc fecha primeiro o balão da obra (bug 31); o foco volta ao mapa, de onde ele foi aberto.
  // Na captura e com preventDefault, o Esc da moldura (que limpa o painel) fica para o próximo.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented || !balao.isOpen()) return;
    e.preventDefault();
    const dentro = balao.getElement()?.contains(document.activeElement);
    balao.remove();
    if (dentro) mapa.getCanvas().focus();
  }, true);
  controle = interacao(mapa, {
    moldura, camadas: ["municipios"], previa, marcas, interceptar,
    selecionar: painel.selecionar, limpar: painel.limpar, selecionado: painel.atual,
  });
  painel.aoEscolherNaBusca(controle.lembrarOrigem);
  mapa.on("render", atualizarGrupos);
  ligarLegenda();
  redesenhar();
  enquadrar(0);
  if (painel.atual()) marcas.marcar(Number(painel.atual()));
  criado.estado.pronto();
}

document.addEventListener("htmx:afterSettle", (e) => {
  if (e.target && e.target.id === "mapa-resultados") aoFiltrar();
});
iniciar();
