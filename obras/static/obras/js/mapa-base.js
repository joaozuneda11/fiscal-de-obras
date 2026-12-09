/* Base comum dos mapas (docs/ui/DESIGN.md §11). Cada mapa (obras, apontamentos, Itaipu) fica só
   com a sua fonte de dados, as camadas, o conteúdo da prévia e os textos; daqui vêm a moldura
   viva (<c-mapa.moldura>), os controles nos cantos fixos, os estados, a gramática de interação
   (passar o mouse, toque em dois passos, teclado pelo painel, Esc), a seleção com anel duplo,
   o anúncio para leitor de tela, a URL e os links que acompanham o recorte.
   Importado por caminho relativo (import … from "./mapa-base.js"): funciona com o whitenoise
   sem manifesto. */
import * as maplibregl from "../vendor/maplibre/maplibre-gl.mjs";

export { maplibregl };

// Fundo vetorial gratuito e sem chave. Se não carregar, o mapa usa um fundo liso.
export const ESTILO_FUNDO = "https://tiles.openfreemap.org/styles/positron";
export const LIMITES_PR = [[-54.62, -26.72], [-48.02, -22.52]];
export const PT = {
  "NavigationControl.ZoomIn": "Aproximar", "NavigationControl.ZoomOut": "Afastar",
  "NavigationControl.ResetBearing": "Voltar ao norte", "FullscreenControl.Enter": "Tela cheia",
  "FullscreenControl.Exit": "Sair da tela cheia", "AttributionControl.ToggleAttribution": "Créditos do mapa",
  "Popup.Close": "Fechar", "Map.Title": "Mapa", "ScaleControl.Meters": "m", "ScaleControl.Kilometers": "km",
  "CooperativeGesturesHandler.WindowsHelpText": "Use Ctrl + rolagem para aproximar o mapa",
  "CooperativeGesturesHandler.MacHelpText": "Use ⌘ + rolagem para aproximar o mapa",
  "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa",
};
// Sem mouse (celular, tablet): o primeiro toque mostra a prévia, o segundo seleciona.
export const TOQUE = window.matchMedia("(hover: none)").matches;
// Movimento reduzido: o mapa salta em vez de deslizar.
export const MOVIMENTO = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 600;
// Abaixo de 1280 px o painel fica embaixo do mapa, e a seleção abre como folha sobre ele (D6).
const ESTREITO = window.matchMedia("(max-width: 79.98rem)");
// Largura mínima do mapa, em rem, para a legenda começar aberta. Prévia e legenda têm 16,5 e 17rem;
// com 50rem sobra entre elas uma faixa livre de cerca de 16rem e, abertas, cobrem no máximo um
// quarto do mapa. Em 1280 px o mapa tem cerca de 34rem (550 px): abertas, as duas tomariam a
// largura inteira da metade de cima, e a legenda começa recolhida; em 1920 px (70rem), aberta.
const LARGURA_LEGENDA_ABERTA = 50;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

/* ---------- utilidades ---------- */

export const numero = (n) => Number(n).toLocaleString("pt-BR");

export function escapar(texto) {
  const d = document.createElement("div");
  d.textContent = texto;
  return d.innerHTML;
}

// As cores do Tailwind 4 são oklch(); o MapLibre recebe rgb, então convertemos pelo canvas.
const tinta = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
export function cor(variavel, reserva = "#64748b") {
  const valor = getComputedStyle(document.documentElement).getPropertyValue(variavel).trim() || reserva;
  tinta.clearRect(0, 0, 1, 1);
  tinta.fillStyle = valor;
  tinta.fillRect(0, 0, 1, 1);
  const [r, g, b] = tinta.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

// Razão de contraste WCAG entre duas cores "rgb(r, g, b)".
export function contraste(a, b) {
  const lum = (c) => {
    const [r, g, bl] = c.match(/\d+/g).slice(0, 3).map((x) => {
      const v = Number(x) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [claro, escuro] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

/* ---------- tamanho por faixa (D7) ---------- */

// Multiplicador do raio pelo zoom: 0,6 com o PR inteiro no celular, 1 no desktop, 1,8 de perto.
const FATOR_ZOOM = [[5, 0.6], [6.5, 1], [9, 1.8]];

// faixas: [{de, raio}] em ordem crescente, vindas do servidor (obras/faixas.py), com o raio em
// zoom 6,5. O zoom tem de ficar no topo da expressão; a faixa decide dentro de cada parada.
function passo(faixas, valor, fator, extra) {
  const e = ["step", valor, faixas[0].raio * fator + extra];
  faixas.slice(1).forEach((f) => e.push(f.de, f.raio * fator + extra));
  return e;
}

export function raioPorFaixa(faixas, { valor = ["get", "n"], extra = 0 } = {}) {
  return ["interpolate", ["linear"], ["zoom"], ...FATOR_ZOOM.flatMap(([z, f]) => [z, passo(faixas, valor, f, extra)])];
}

// 1 quando o número cabe dentro do círculo, 0 quando não cabe (fica só na prévia). Em cada
// intervalo de zoom vale o menor raio do intervalo, para o número nunca vazar.
export function numeroCabe(faixas, { valor = ["get", "n"], tamanho = 11 } = {}) {
  const largura = ["max", tamanho + 2, ["+", 4, ["*", tamanho * 0.62, ["length", ["to-string", valor]]]]];
  const cabe = (fator) => ["case", [">=", ["*", 2, passo(faixas, valor, fator, 0)], largura], 1, 0];
  const fator = (z) => {
    const i = FATOR_ZOOM.findIndex(([zz]) => zz > z);
    if (i <= 0) return i === 0 ? FATOR_ZOOM[0][1] : FATOR_ZOOM.at(-1)[1];
    const [[z0, f0], [z1, f1]] = [FATOR_ZOOM[i - 1], FATOR_ZOOM[i]];
    return f0 + ((f1 - f0) * (z - z0)) / (z1 - z0);
  };
  return ["step", ["zoom"], cabe(fator(5)), 6.5, cabe(1), 7.5, cabe(fator(7.5)), 8.5, cabe(fator(8.5))];
}

/* ---------- estilo de fundo ---------- */

function estiloOffline() {
  return { version: 8, sources: {}, layers: [{ id: "fundo", type: "background", paint: { "background-color": "#eef1f4" } }] };
}

async function estiloFundo() {
  const parar = new AbortController();
  // O prazo vale até o corpo chegar: um servidor que manda o cabeçalho e trava não segura o mapa.
  const prazo = setTimeout(() => parar.abort(), 6000);
  try {
    const r = await fetch(ESTILO_FUNDO, { signal: parar.signal });
    if (!r.ok) throw new Error(r.status);
    const estilo = await r.json();
    // Sem escudos de rodovia, aeroportos e nomes de estados vizinhos: tiram atenção dos dados.
    estilo.layers = estilo.layers.filter((l) => !/shield|airport|label_state/.test(l.id));
    return estilo;
  } catch {
    return estiloOffline();
  } finally {
    clearTimeout(prazo);
  }
}

export function primeiraCamadaDeTexto(mapa) {
  return mapa.getStyle().layers.find((l) => l.type === "symbol")?.id;
}

/* ---------- dados e camadas comuns dos mapas de círculos ---------- */

// Um ponto por município ({cod: {lon, lat, …}}), com o código como id numérico (feature-state).
export function pontosDosMunicipios(municipios, propriedades) {
  return {
    type: "FeatureCollection",
    features: Object.entries(municipios).map(([cod, m]) => ({
      type: "Feature", id: Number(cod), geometry: { type: "Point", coordinates: [m.lon, m.lat] }, properties: propriedades(m),
    })),
  };
}

// Limites municipais da malha, por baixo dos nomes de cidades.
// promoteId: o mapa que seleciona o polígono (obras) usa o código IBGE como id da feição.
export function limitesMunicipais(mapa, malha, { promoteId } = {}) {
  mapa.addSource("municipios", { type: "geojson", data: malha, ...(promoteId ? { promoteId } : {}) });
  mapa.addLayer({
    id: "municipios-linha", type: "line", source: "municipios",
    paint: { "line-color": cor("--color-mapa-limite-municipio"), "line-width": 0.4, "line-opacity": 0.7 },
  }, primeiraCamadaDeTexto(mapa));
}

// Na folha do celular (estreito), o ponto aberto não pode ficar por baixo dela: desloca só se precisar.
export function manterAVista(mapa, estreito, lngLat) {
  if (!mapa || !estreito) return;
  const h = mapa.getContainer().clientHeight;
  const y = mapa.project(lngLat).y;
  if (y > h * 0.45 - 40 || y < 40) mapa.easeTo({ center: lngLat, offset: [0, -h * 0.275], duration: MOVIMENTO });
}

/* ---------- estados da moldura (DESIGN §6) ---------- */

// O texto de cada véu vem do template; aqui só se troca o estado. "vazio" é independente:
// o recorte sem resultado continua vazio depois que o mapa carrega.
export function estados(moldura) {
  const definir = (estado) => {
    moldura.dataset.estado = estado;
    moldura.setAttribute("aria-busy", String(estado === "carregando"));
  };
  return {
    carregando: () => definir("carregando"),
    erro: () => definir("erro"),
    pronto: () => definir("pronto"),
    vazio(ativo = true) {
      if (ativo) moldura.dataset.vazio = "";
      else delete moldura.dataset.vazio;
    },
  };
}

/* ---------- controles ---------- */

// Elemento do template (prévia, legenda) posto num canto do MapLibre: vai junto para a tela
// cheia e divide o canto com os controles sem se sobrepor.
class Elemento {
  constructor(el) { this.el = el; }
  onAdd() {
    this.el.classList.add("maplibregl-ctrl");
    this.el.classList.remove("fiscal-sobre-mapa");
    return this.el;
  }
  onRemove() { this.el.remove(); }
}

const ICONE_ENQUADRAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></svg>';

class Enquadrar {
  constructor(rotulo, acao) { this.rotulo = rotulo; this.acao = acao; }
  onAdd() {
    this.el = document.createElement("div");
    this.el.className = "maplibregl-ctrl maplibregl-ctrl-group";
    this.el.innerHTML = `<button type="button" class="fiscal-enquadrar" title="${escapar(this.rotulo)}" aria-label="${escapar(this.rotulo)}">${ICONE_ENQUADRAR}</button>`;
    this.el.querySelector("button").addEventListener("click", () => this.acao());
    return this.el;
  }
  onRemove() { this.el.remove(); }
}

/* ---------- criação do mapa ---------- */

// Cria o mapa dentro da moldura, com os controles nos cantos do contrato (DESIGN §2):
// prévia e legenda em cima; zoom, Enquadrar e tela cheia (da moldura inteira) embaixo à direita;
// escala e créditos recolhidos embaixo à esquerda. Devolve null se a malha não carregar.
export async function criarMapa(moldura, { maxZoom = 14, creditos = "", rotuloEnquadrar = "Enquadrar o Paraná", enquadrar } = {}) {
  const el = moldura.querySelector("[data-mapa]");
  const estado = estados(moldura);
  estado.carregando();
  let estilo, malha;
  try {
    [estilo, malha] = await Promise.all([
      estiloFundo(),
      fetch(el.dataset.malha).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
    ]);
  } catch {
    estado.erro();
    return null;
  }
  const mapa = new maplibregl.Map({
    container: el, style: estilo, bounds: LIMITES_PR, fitBoundsOptions: { padding: 24 },
    maxBounds: [[-62, -33], [-40, -16]], minZoom: 4.5, maxZoom,
    dragRotate: false, pitchWithRotate: false, touchPitch: false, cooperativeGestures: true,
    attributionControl: false, locale: PT,
  });
  mapa.touchZoomRotate.disableRotation();
  mapa.keyboard.disableRotation();

  const previa = moldura.querySelector("[data-mapa-previa]");
  const legenda = moldura.querySelector("[data-mapa-legenda]");
  if (previa) mapa.addControl(new Elemento(previa), "top-left");
  if (legenda) {
    mapa.addControl(new Elemento(legenda), "top-right");
    // Começa aberta só se o mapa (não a janela) couber a prévia e a legenda abertas lado a lado com
    // uma faixa livre entre elas; senão começa recolhida. Com o recorte vazio, recolhida também:
    // o aviso no centro é o que importa.
    const det = legenda.querySelector("details");
    if (det) det.open = el.clientWidth >= LARGURA_LEGENDA_ABERTA * rem() && !moldura.hasAttribute("data-vazio");
  }
  // Nos cantos de baixo, o controle adicionado depois fica por cima: zoom, Enquadrar, tela cheia.
  mapa.addControl(new maplibregl.FullscreenControl({ container: moldura }), "bottom-right");
  const acaoEnquadrar = enquadrar || (() => mapa.fitBounds(LIMITES_PR, { padding: 24, duration: MOVIMENTO }));
  mapa.addControl(new Enquadrar(rotuloEnquadrar, acaoEnquadrar), "bottom-right");
  mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
  mapa.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
  mapa.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: creditos }), "bottom-left");
  // Créditos começam recolhidos no botão "i": abertos, cobrem a parte de baixo do mapa no celular.
  mapa.once("idle", () => el.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));

  // Tela cheia e modo apresentação: a rolagem aproxima direto (na página, pede Ctrl/⌘).
  const ajustarGestos = () => {
    const livre = document.fullscreenElement || document.documentElement.classList.contains("fiscal-apresentacao");
    livre ? mapa.cooperativeGestures.disable() : mapa.cooperativeGestures.enable();
  };
  document.addEventListener("fullscreenchange", ajustarGestos);
  document.addEventListener("fiscal:apresentacao", ajustarGestos);
  new ResizeObserver(() => mapa.resize()).observe(el);

  // "style.load" e não "load": os dados entram assim que o estilo existe, sem esperar os tiles.
  // Estilo de fora que o MapLibre recusa não dispara "style.load": troca pelo fundo liso.
  await new Promise((pronto) => {
    const recusado = () => { mapa.off("error", recusado); mapa.setStyle(estiloOffline(), { diff: false }); };
    mapa.on("error", recusado);
    mapa.once("style.load", () => { mapa.off("error", recusado); pronto(); });
  });
  ajustarGestos();
  // O fundo liso (sem internet) não tem fontes: rótulos de texto ficam de fora.
  return { mapa, malha, temFontes: Boolean(mapa.getStyle().glyphs), estado };
}

/* ---------- seleção e foco (anel duplo, DESIGN §3) ---------- */

// Camadas próprias por cima das marcas: foco (passar o mouse ou o teclado) com anel leve, e
// seleção com anel duplo, branco por dentro e --color-mapa-selecao por fora. Os anéis ficam
// sempre desenhados e só aparecem pelo feature-state, sem refazer filtro. A fonte precisa de id
// numérico em cada feição (id da feição ou promoteId).
// Círculos (apontamentos, Itaipu): raio(extra) devolve a expressão do raio da marca mais extra px.
// Polígonos (municípios do mapa de obras): geometria "poligono" desenha o contorno, com a linha
// escura larga por baixo e a branca estreita por cima; antes = camada sob a qual entram (rótulos).
export function selecao(mapa, { fonte, raio, geometria = "circulo", antes } = {}) {
  const ligado = (estado) => ["case", ["boolean", ["feature-state", estado], false], 1, 0];
  const anel = (id, extra, largura, corAnel, estado) => mapa.addLayer({
    id: `${fonte}-${id}`, type: "circle", source: fonte,
    paint: {
      "circle-radius": raio(extra), "circle-color": "rgba(0, 0, 0, 0)",
      "circle-stroke-width": largura, "circle-stroke-color": corAnel, "circle-stroke-opacity": ligado(estado),
    },
  }, antes);
  const contorno = (id, largura, corLinha, estado) => mapa.addLayer({
    id: `${fonte}-${id}`, type: "line", source: fonte,
    layout: { "line-join": "round" },
    paint: { "line-width": largura, "line-color": corLinha, "line-opacity": ligado(estado) },
  }, antes);
  if (geometria === "poligono") {
    contorno("foco", 1.75, cor("--color-mapa-foco"), "foco");
    contorno("selecao-fora", 5, cor("--color-mapa-selecao"), "selecionado");
    contorno("selecao-dentro", 2, cor("--color-mapa-separador", "#ffffff"), "selecionado");
  } else {
    anel("foco", 0, 1.5, cor("--color-mapa-foco"), "foco");
    anel("selecao-dentro", 0, 2.5, cor("--color-mapa-separador", "#ffffff"), "selecionado");
    anel("selecao-fora", 2.5, 2.5, cor("--color-mapa-selecao"), "selecionado");
  }
  let foco = null, marcado = null;
  const trocar = (atual, novo, estado) => {
    if (atual !== null) mapa.setFeatureState({ source: fonte, id: atual }, { [estado]: false });
    if (novo !== null) mapa.setFeatureState({ source: fonte, id: novo }, { [estado]: true });
    return novo;
  };
  return {
    focar: (id) => { foco = trocar(foco, id ?? null, "foco"); },
    marcar: (id) => { marcado = trocar(marcado, id ?? null, "selecionado"); },
  };
}

/* ---------- anúncio, URL e links ---------- */

// Uma frase curta em #mapa-anuncio (aria-live). O painel não é região viva (bug 23).
export function anunciar(texto) {
  const el = document.getElementById("mapa-anuncio");
  if (!el) return;
  el.textContent = "";
  requestAnimationFrame(() => { el.textContent = texto; });
}

function aplicar(url, valores) {
  for (const [k, v] of Object.entries(valores)) {
    if (v === null || v === undefined || v === "") url.searchParams.delete(k);
    else url.searchParams.set(k, String(v));
  }
  return url;
}

// A seleção substitui a URL (D4c): o Voltar desfaz filtro, não clique em município.
export function atualizarUrl(valores) {
  history.replaceState(history.state, "", aplicar(new URL(location.href), valores));
}

// Todo link marcado com data-mapa-recorte (Ver em lista do cabeçalho e do véu de erro, filtros)
// leva o recorte da tela: os filtros já estão no href; aqui entram ou saem os valores dados.
// Formulário GET marcado (ano, busca) leva os mesmos valores em campos escondidos.
// seletor: outro conjunto de links (o mapa de obras, onde município também é filtro, escolhe quais).
export function sincronizarLinks(valores, { seletor = "a[data-mapa-recorte]" } = {}) {
  document.querySelectorAll(seletor).forEach((a) => {
    a.href = aplicar(new URL(a.href, location.href), valores).href;
  });
  document.querySelectorAll("form[data-mapa-recorte]").forEach((form) => {
    for (const [k, v] of Object.entries(valores)) {
      let campo = form.querySelector(`input[type="hidden"][name="${k}"]`);
      if (v === null || v === undefined || v === "") { campo?.remove(); continue; }
      if (!campo) {
        campo = Object.assign(document.createElement("input"), { type: "hidden", name: k });
        form.prepend(campo);
      }
      campo.value = String(v);
    }
  });
}

/* ---------- folha inferior no celular (D6b) ---------- */

// Abaixo de 1280 px, o painel com a seleção sobe sobre o mapa, dentro da moldura, a meia altura.
// A alça alterna meia → cheia → recolhida → meia (clique ou arraste); o × fecha (= Esc).
export function folha(moldura) {
  const alca = moldura.querySelector("[data-mapa-alca]");
  const rotulo = alca?.querySelector("[data-mapa-alca-rotulo]");
  const PROXIMO = { meia: "cheia", cheia: "recolhida", recolhida: "meia" };
  const definir = (estado) => {
    moldura.dataset.folha = estado;
    if (!alca) return;
    alca.setAttribute("aria-expanded", String(estado !== "recolhida"));
    if (rotulo) rotulo.textContent = estado === "cheia" ? "Recolher o painel" : "Expandir o painel";
  };
  alca?.addEventListener("click", () => definir(PROXIMO[moldura.dataset.folha] || "meia"));
  // Arrastar a alça: para cima expande, para baixo recolhe.
  let inicio = null;
  alca?.addEventListener("pointerdown", (e) => { inicio = e.clientY; });
  alca?.addEventListener("pointerup", (e) => {
    if (inicio === null) return;
    const d = e.clientY - inicio;
    inicio = null;
    if (Math.abs(d) < 24) return;  // toque curto: fica com o clique
    e.preventDefault();
    const atual = moldura.dataset.folha;
    definir(d < 0 ? (atual === "recolhida" ? "meia" : "cheia") : (atual === "cheia" ? "meia" : "recolhida"));
    alca.dataset.arrastou = "1";
  });
  alca?.addEventListener("click", (e) => {
    if (alca.dataset.arrastou) { delete alca.dataset.arrastou; e.stopImmediatePropagation(); }
  }, true);
  return {
    abrir: () => definir("meia"),
    fechar: () => { delete moldura.dataset.folha; },
    estreito: () => ESTREITO.matches || (document.fullscreenElement === moldura && window.innerWidth < 1280),
  };
}

/* ---------- painel: estado padrão e selecionado (DESIGN §4) ---------- */

// Abre o município no painel com o HTML pronto do servidor, troca a URL (sem empilhar, D4c) e os
// links do recorte, sobe a folha no celular e anuncia uma frase curta. Cliques rápidos: só a
// última resposta vale. A caixa "Município" do estado padrão ([data-mapa-busca]) faz o mesmo.
// Cada mapa dá: urlPainel(cod) e urlLista(cod), nomeDe(cod), anuncio(cod, nome), anuncioGeral (texto
// ou função, se o recorte muda sem recarregar) e, se quiser, marcar(id) para o anel, aoAbrir(cod)
// para manter o ponto à vista e aoTrocar(cod | null) para a URL e os links (o padrão põe e tira
// ?municipio=; o mapa de obras, onde município é filtro, usa outro parâmetro). A caixa e o ranking
// podem ser trocados pelo htmx: os ouvintes ficam na moldura.
const trocarPadrao = (cod) => {
  atualizarUrl({ municipio: cod });
  sincronizarLinks({ municipio: cod });
};

export function painelDoMapa(moldura, { aberto = null, urlPainel, urlLista, nomeDe, anuncio, anuncioGeral, marcar = () => {}, aoAbrir = () => {}, aoTrocar = trocarPadrao }) {
  const painel = moldura.querySelector("[data-mapa-selecao]");
  const padrao = moldura.querySelector("[data-mapa-padrao]");
  const rolagem = moldura.querySelector("[data-mapa-rolagem]");
  const caixa = () => moldura.querySelector("[data-mapa-busca] select[name=municipio]");
  const folhaMovel = folha(moldura);
  let pedido = 0, atual = aberto === null ? null : String(aberto), aoEscolher = () => {};

  const mostrar = (sim) => {
    padrao.hidden = sim;
    painel.hidden = !sim;
    moldura.toggleAttribute("data-selecionado", sim);
    sim ? folhaMovel.abrir() : folhaMovel.fechar();
  };

  async function selecionar(id, { origem } = {}) {
    const cod = String(id);
    const nome = nomeDe(cod) || caixa()?.querySelector(`option[value="${cod}"]`)?.textContent.trim() || "o município";
    const meu = ++pedido;
    // Quem abriu pelo painel (ranking, caixa de município) perderia o foco junto com o estado padrão.
    // Idem quem estava no próprio painel, que agora se refaz (ex.: "Ver só este município" no de
    // obras; bug 15): o foco iria ao body.
    const focoNoPadrao = padrao.contains(document.activeElement) || (origem && padrao.contains(origem))
      || painel.contains(document.activeElement);
    atual = cod;
    marcar(Number(cod));
    painel.setAttribute("aria-busy", "true");
    painel.innerHTML = `<p class="py-2 text-sm text-ink-600">Carregando ${escapar(nome)}…</p>`;
    mostrar(true);
    rolagem.scrollTop = 0;
    if (focoNoPadrao) painel.focus({ preventScroll: true });
    aoAbrir(cod);
    aoTrocar(cod);
    try {
      const r = await fetch(urlPainel(cod), { headers: { "X-Requested-With": "fetch" } });
      if (!r.ok) throw new Error(r.status);
      const html = await r.text();
      if (meu !== pedido) return;
      painel.innerHTML = html;
      anunciar(anuncio(cod, nome));
    } catch {
      if (meu !== pedido) return;
      painel.innerHTML = `<p class="py-2 text-sm text-ink-700">Não foi possível carregar ${escapar(nome)}. <a class="font-medium underline underline-offset-2" href="${escapar(urlLista(cod))}">Ver na lista</a></p>`;
      anunciar(`Não foi possível carregar ${nome}.`);
    }
    painel.removeAttribute("aria-busy");
  }

  function limpar() {
    pedido++;
    atual = null;
    marcar(null);
    mostrar(false);
    painel.innerHTML = "";
    aoTrocar(null);
    anunciar(typeof anuncioGeral === "function" ? anuncioGeral() : anuncioGeral);
    const campo = caixa();
    if (campo && campo.value) {
      campo.value = "";
      campo.dispatchEvent(new Event("change", { bubbles: true }));  // a caixa do kit acompanha
    }
  }

  const escolher = (busca) => {
    const campo = busca.querySelector("select[name=municipio]");
    if (!campo || !campo.value || campo.value === atual) return;
    const botao = busca.querySelector('[x-ref="botao"]') || campo;
    aoEscolher(botao);
    selecionar(campo.value, { origem: botao });
  };
  moldura.addEventListener("change", (e) => {
    const busca = e.target.closest?.("[data-mapa-busca]");
    if (busca && e.target.matches("select[name=municipio]")) escolher(busca);
  });
  moldura.addEventListener("submit", (e) => {
    const busca = e.target.closest?.("[data-mapa-busca]");
    if (busca) { e.preventDefault(); escolher(busca); }
  });

  return {
    selecionar, limpar, atual: () => atual, estreito: folhaMovel.estreito,
    // A interação registra aqui quem abriu pela caixa, para o Esc devolver o foco a ela.
    aoEscolherNaBusca: (fn) => { aoEscolher = fn; },
  };
}

/* ---------- interação (DESIGN §3) ---------- */

// Marca sob o ponto, com tolerância para o dedo e o mouse: se nenhuma marca está exatamente no
// ponto, vale a mais próxima numa caixa de `tolerancia` px em volta (distância à borda do
// círculo, quando dá para medir; senão, ao ponto da feição). Onde já havia marca no ponto, nada
// muda: a de cima ganha, como antes, e nenhum município perde área clicável.
export function marcaSob(mapa, ponto, camadas, tolerancia = 8) {
  const p = Array.isArray(ponto) ? { x: ponto[0], y: ponto[1] } : ponto;
  const exata = mapa.queryRenderedFeatures([p.x, p.y], { layers: camadas })[0];
  if (exata || !tolerancia) return exata;
  const perto = mapa.queryRenderedFeatures([[p.x - tolerancia, p.y - tolerancia], [p.x + tolerancia, p.y + tolerancia]], { layers: camadas });
  let melhor = null, menor = Infinity;
  for (const f of perto) {
    let d = tolerancia;
    if (f.geometry.type === "Point") {
      const c = mapa.project(f.geometry.coordinates);
      const raio = f.layer.paint?.["circle-radius"];
      d = Math.hypot(c.x - p.x, c.y - p.y) - (typeof raio === "number" ? raio : 0);
    }
    if (d < menor) { menor = d; melhor = f; }
  }
  return melhor || undefined;
}

// Passar o mouse → prévia no cartão do canto superior esquerdo e anel de foco. Clique →
// selecionar. Toque: 1º mostra a prévia com um botão; 2º toque, ou o botão, seleciona. Teclado:
// foco num item do painel ([data-mapa-item]) mostra a prévia; Enter seleciona. Esc limpa a
// seleção e devolve o foco a quem abriu. [data-mapa-limpar] equivale a Esc.
// camadas: as camadas clicáveis (ou camada, uma só); a de cima ganha.
// interceptar(e, "mover" | "clique"): o mapa que tem outras marcas por cima (pontos e grupos do mapa
// de obras) cuida delas e devolve true; aí a interação do município fica de fora nesse evento.
export function interacao(mapa, { moldura, camada, camadas = [camada], previa, selecionar, limpar, marcas, selecionado, interceptar = () => false }) {
  const cartao = moldura.querySelector("[data-mapa-previa]");
  const sob = (ponto) => marcaSob(mapa, ponto, camadas);
  let emFoco = null, comoFoco = null;
  let origem = null, interceptado = false;

  const mostrar = (id, como) => {
    marcas.focar(id);
    emFoco = id;
    comoFoco = como;
    const html = id === null ? null : previa(id, como);
    if (cartao) {
      cartao.hidden = !html;
      if (html) cartao.innerHTML = html;
    }
    moldura.querySelectorAll("[data-mapa-item]").forEach((li) => {
      li.toggleAttribute("data-em-foco", id !== null && li.dataset.mapaItem === String(id));
    });
  };

  const abrir = (id, el) => {
    origem = el || null;
    selecionar(id, { origem });
    // No toque, a prévia já cumpriu o papel; com mouse ou teclado, passa a dizer "aberto no painel".
    if (TOQUE) mostrar(null);
    else if (emFoco !== null) mostrar(emFoco, comoFoco);
  };

  mapa.on("mousemove", (e) => {
    // No toque o navegador simula um mousemove antes do clique; aqui só o clique conta.
    if (TOQUE) return;
    if (interceptar(e, "mover")) {
      // Quem interceptou escreve a prévia; aqui só sai o foco do município.
      if (emFoco !== null) { marcas.focar(null); emFoco = null; }
      interceptado = true;
      return;
    }
    const f = sob(e.point);
    mapa.getCanvas().style.cursor = f ? "pointer" : "";
    const id = f ? f.id : null;
    if (id !== emFoco || interceptado) mostrar(id, "mouse");
    interceptado = false;
  });
  mapa.getCanvas().addEventListener("mouseleave", () => { if (!TOQUE) mostrar(null); });

  mapa.on("click", (e) => {
    if (interceptar(e, "clique")) return;
    const f = sob(e.point);
    if (!f) { if (TOQUE) mostrar(null); return; }
    if (TOQUE && f.id !== emFoco) {  // 1º toque: só a prévia
      mostrar(f.id, "toque");
      return desviarDoCartao(e.point);
    }
    abrir(f.id, mapa.getCanvas());
  });

  // No celular a prévia ocupa boa parte do mapa e, com o botão, segura o toque: se cobre o ponto
  // tocado, o 2º toque cairia nela. Desloca o mapa o mínimo para o ponto sair de baixo dela.
  // O limite do mapa (Paraná) pode frear o deslocamento: então tenta o outro eixo.
  const desviarDoCartao = (ponto, eixos = ["x", "y"]) => {
    if (!cartao || cartao.hidden || !eixos.length) return;
    const lngLat = mapa.unproject(ponto);
    const c = cartao.getBoundingClientRect(), m = mapa.getContainer().getBoundingClientRect();
    const x = m.left + ponto.x, y = m.top + ponto.y, folga = 16;
    if (x < c.left - folga || x > c.right + folga || y < c.top - folga || y > c.bottom + folga) return;
    const d = { x: c.right + folga - x, y: c.bottom + folga - y };
    const cabe = { x: x + d.x < m.right - folga, y: y + d.y < m.bottom - folga };
    const possiveis = eixos.filter((k) => cabe[k]).sort((a, b) => d[a] - d[b]);
    if (!possiveis.length) return;
    const eixo = possiveis[0];
    mapa.panBy(eixo === "x" ? [-d.x, 0] : [0, -d.y], { duration: MOVIMENTO });
    mapa.once("moveend", () => desviarDoCartao(mapa.project(lngLat), eixos.filter((k) => k !== eixo)));
  };

  cartao?.addEventListener("click", (e) => {
    if (e.target.closest("[data-mapa-acao]") && emFoco !== null) abrir(emFoco, mapa.getCanvas());
  });

  // Itens do painel (ranking): foco ou mouse mostram a prévia; clique ou Enter selecionam.
  const item = (e) => e.target.closest?.("[data-mapa-item]");
  moldura.addEventListener("focusin", (e) => { const li = item(e); if (li) mostrar(Number(li.dataset.mapaItem), "teclado"); });
  moldura.addEventListener("mouseover", (e) => { const li = item(e); if (li && !TOQUE) mostrar(Number(li.dataset.mapaItem), "mouse"); });
  const sair = (e) => { if (item(e) && !(e.relatedTarget && e.relatedTarget.closest?.("[data-mapa-item]"))) mostrar(null); };
  moldura.addEventListener("focusout", sair);
  moldura.addEventListener("mouseout", sair);
  moldura.addEventListener("click", (e) => {
    const li = item(e);
    if (li && e.target.closest("a")) {
      e.preventDefault();
      abrir(Number(li.dataset.mapaItem), e.target.closest("a"));
      return;
    }
    if (e.target.closest("[data-mapa-limpar]")) {
      e.preventDefault();
      fechar();
    }
  });

  const fechar = () => {
    if (selecionado() === null) return;
    const voltar = origem;
    origem = null;
    limpar();
    mostrar(null);
    // Devolve o foco a quem abriu (o item do ranking ou o mapa); se ele sumiu, ao mapa.
    const alvo = voltar && voltar.isConnected && voltar.offsetParent !== null ? voltar : mapa.getCanvas();
    alvo.focus({ preventScroll: true });
  };
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    if (emFoco !== null && selecionado() === null) { mostrar(null); return; }
    fechar();
  });

  return { mostrar, fechar, lembrarOrigem: (el) => { origem = el; } };
}

/* ---------- modo apresentação (D3) ---------- */

// Botão [data-fiscal-apresentacao] do cabeçalho (<c-mapa.apresentacao>): esconde o menu
// lateral e põe o logotipo na barra (CSS .fiscal-apresentacao). Avisa o mapa para soltar os
// gestos cooperativos.
export function apresentacao() {
  const botao = document.querySelector("[data-fiscal-apresentacao]");
  if (!botao || botao.dataset.ligado) return;
  botao.dataset.ligado = "1";
  botao.hidden = false;
  botao.addEventListener("click", () => {
    const ativo = document.documentElement.classList.toggle("fiscal-apresentacao");
    botao.setAttribute("aria-pressed", String(ativo));
    const rotulo = botao.querySelector("[data-fiscal-apresentacao-rotulo]");
    if (rotulo) rotulo.textContent = ativo ? "Sair da apresentação" : "Modo apresentação";
    document.dispatchEvent(new Event("fiscal:apresentacao"));
  });
}
