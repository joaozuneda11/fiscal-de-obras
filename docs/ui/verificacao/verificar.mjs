// Verificação de UI do fiscal-de-obras: capturas, console, axe, rolagem lateral e caixas dos mapas.
// Uso: node verificar.mjs --base http://127.0.0.1:8011 --saida <pasta> [--paralelo 3] [--so mapa-obras,mapa-itaipu] [--larguras 375,1280] [--html500 arquivo.html]
// Não altera o projeto: a instância do MapLibre é exposta só dentro do Playwright (page.route no módulo vendorizado).
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import { PAGINAS, LARGURAS, LARGURAS_COMPLETAS, nomeArquivo } from './paginas.mjs';

// ---------- argumentos ----------
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']);
  return acc;
}, []));
const BASE = (args.base || 'http://127.0.0.1:8011').replace(/\/$/, '');
const SAIDA = path.resolve(args.saida || './saida');
const PARALELO = Number(args.paralelo || 3);
const SO = args.so ? args.so.split(',') : null;
const LARGURAS_PEDIDAS = args.larguras ? args.larguras.split(',').map(Number) : LARGURAS;
const EXE = process.env.PW_CHROMIUM || undefined;
const IGNORAR_CONSOLE = [/GPU stall due to ReadPixels/];
const TAGS_AXE = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
// Em fragmentos htmx (sem <html>/<title>/<main>), as regras de documento não se aplicam.
const REGRAS_DOCUMENTO = ['html-has-lang', 'document-title', 'landmark-one-main', 'page-has-heading-one', 'region'];
const CURITIBA = [-49.2733, -25.4284];
const ALTURA_MAX_CAPTURA = Number(args['altura-captura'] || 20000);
// Corpo do 500 renderizado pelo servidor (docker exec … server_error), servido na URL do estado simular500.
const HTML500 = args.html500 ? fs.readFileSync(args.html500, 'utf8') : null;

fs.mkdirSync(path.join(SAIDA, 'capturas'), { recursive: true });

// ---------- instrumentação: expõe as instâncias de maplibregl.Map em window.__mapas ----------
const RE_MAPLIBRE = /\/maplibre-gl(?!-worker)[^/]*\.mjs(\?.*)?$/;
async function instrumentar(ctx) {
  await ctx.route(RE_MAPLIBRE, async (route) => {
    const r = await route.fetch();
    let corpo = await r.text();
    const m = corpo.match(/([\w$]+) as Map[,}]/);
    if (m) {
      corpo += `\n;try{const __C=${m[1]};window.__mapas=window.__mapas||[];` +
        `const __reg=(x)=>{if(x&&!x.__vReg){x.__vReg=1;window.__mapas.push(x);}};` +
        `for(const k of ['on','once','fire','addControl','addLayer']){const o=__C.prototype[k];` +
        `if(typeof o==='function'){__C.prototype[k]=function(...a){__reg(this);return o.apply(this,a);};}}}catch(e){}\n`;
    }
    await route.fulfill({ response: r, body: corpo, headers: { ...r.headers(), 'content-type': 'text/javascript' } });
  });
}

// ---------- espera ----------
async function esperarMapa(page) {
  const temMapa = await page.locator('.maplibregl-map, .maplibregl-canvas, .fiscal-mapa').count();
  if (!temMapa) return { temMapa: false };
  const t0 = Date.now();
  const canvas = await page.waitForSelector('.maplibregl-canvas', { timeout: 20000 }).then(() => true).catch(() => false);
  const r = await page.evaluate(() => new Promise((ok) => {
    const fim = Date.now() + 20000;
    const tick = () => {
      const ms = window.__mapas || [];
      if (ms.length && ms.every((m) => { try { return m.loaded() && m.isStyleLoaded() && !m.isMoving(); } catch { return false; } }))
        return ok({ instancia: true, ocioso: true });
      if (Date.now() > fim) return ok({ instancia: ms.length > 0, ocioso: false });
      setTimeout(tick, 200);
    };
    tick();
  })).catch(() => ({ instancia: false, ocioso: false }));
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1000);
  return { temMapa: true, canvas, ...r, esperaMs: Date.now() - t0 };
}

// ---------- medições na página ----------
function medirPagina() {
  const de = document.documentElement;
  const cw = de.clientWidth;
  const largos = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.right <= cw + 1) continue;
    let p = el.parentElement, coberto = false;
    while (p && p !== document.body) {
      const s = getComputedStyle(p);
      if (/(hidden|clip|auto|scroll)/.test(s.overflowX)) { coberto = true; break; }
      p = p.parentElement;
    }
    if (coberto) continue;
    if (largos.some((x) => x.el.contains(el))) continue;
    largos.push({ el, right: Math.round(r.right) });
    if (largos.length >= 8) break;
  }
  const desc = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '');
  return {
    scrollWidth: de.scrollWidth, clientWidth: cw, innerWidth: window.innerWidth,
    rolagemLateral: de.scrollWidth - cw, altura: de.scrollHeight,
    alemDaBorda: largos.map((x) => ({ el: desc(x.el), right: x.right })),
    titulo: document.title, h1: document.querySelector('h1')?.textContent.trim().replace(/\s+/g, ' ').slice(0, 120) || null,
  };
}

function medirMapa(fase) {
  const ms = window.__mapas || [];
  const m = ms[ms.length - 1];
  const cont = (m && m.getContainer && m.getContainer()) || document.querySelector('.maplibregl-map') || document.querySelector('.fiscal-mapa');
  if (!cont) return { semMapa: true };
  const rc = cont.getBoundingClientRect();
  const desc = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '');
  const caixa = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const visivel = r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    return { x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height), visivel };
  };
  // Canto: pelo contêiner de controles do MapLibre; senão, pela geometria em relação à moldura.
  const canto = (el) => {
    if (!el) return 'ausente';
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return 'oculto';
    const c = el.closest('[class*="maplibregl-ctrl-top-"], [class*="maplibregl-ctrl-bottom-"]');
    if (c && cont.contains(c)) {
      const k = [...c.classList].find((x) => /maplibregl-ctrl-(top|bottom)-(left|right)/.test(x));
      if (k) return k.replace('maplibregl-ctrl-', '').replace('top', 'sup').replace('bottom', 'inf').replace('left', 'esq').replace('right', 'dir');
    }
    if (r.top >= rc.bottom - 1) return 'fora-abaixo';
    if (r.bottom <= rc.top + 1) return 'fora-acima';
    if (r.left >= rc.right - 1) return 'fora-direita';
    if (r.right <= rc.left + 1) return 'fora-esquerda';
    const cx = (r.left + r.right) / 2 - rc.left, cy = (r.top + r.bottom) / 2 - rc.top;
    return (cy < rc.height / 2 ? 'sup' : 'inf') + '-' + (cx < rc.width / 2 ? 'esq' : 'dir') + (cont.contains(el) ? '' : ' (fora da moldura, sobreposto)');
  };
  const primeiro = (sels, raiz = document) => { for (const s of sels) { const e = raiz.querySelector(s); if (e) return { e, s }; } return { e: null, s: null }; };
  const item = (el, sel) => ({ seletor: sel, el: el ? desc(el) : null, canto: canto(el), caixa: caixa(el) });

  if (fase === 'dica') {
    const sels = ['.maplibregl-popup', '[role="tooltip"]', '[data-mapa-previa]', '[data-mapa-dica]', '.fiscal-previa', '.fiscal-painel:not(.fiscal-legenda)'];
    const out = [];
    for (const s of sels) for (const e of document.querySelectorAll(s)) {
      const r = e.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push({ ...item(e, s), texto: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 120) });
    }
    return { dica: out };
  }

  let grade = cont.parentElement;
  while (grade && grade !== document.body && getComputedStyle(grade).display !== 'grid') grade = grade.parentElement;
  if (grade === document.body) grade = null;
  let painel = primeiro(['[data-mapa-painel]', '#painel-municipio', '#mapa-lateral']);
  if (painel.e && painel.e.id === 'painel-municipio') painel = { e: painel.e.closest('aside') || painel.e, s: '#painel-municipio (aside)' };
  if (!painel.e && grade) painel = { e: grade.querySelector('aside'), s: 'grade aside' };
  const legenda = primeiro(['[data-mapa-legenda]', '.fiscal-legenda', '[aria-label="Legenda"]', '[aria-label^="Legenda"]', 'details.legenda']);
  const btn = (re) => [...cont.querySelectorAll('button')].find((b) => re.test((b.getAttribute('aria-label') || '') + ' ' + (b.title || '') + ' ' + b.textContent));
  const zIn = cont.querySelector('.maplibregl-ctrl-zoom-in') || btn(/aproximar/i);
  const zOut = cont.querySelector('.maplibregl-ctrl-zoom-out') || btn(/afastar/i);
  const enq = btn(/enquadr/i);
  const tela = cont.querySelector('.maplibregl-ctrl-fullscreen, .maplibregl-ctrl-shrink') || btn(/tela cheia/i);
  const escala = cont.querySelector('.maplibregl-ctrl-scale');
  const cred = cont.querySelector('.maplibregl-ctrl-attrib');
  const cantos = {};
  for (const k of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
    const ct = cont.querySelector('.maplibregl-ctrl-' + k);
    cantos[k] = ct ? [...ct.children].filter((c) => c.getBoundingClientRect().width > 0).map((c) => desc(c)) : [];
  }
  return {
    instancia: !!m,
    zoom: m ? +m.getZoom().toFixed(2) : null,
    maxZoom: m ? m.getMaxZoom() : null,
    moldura: item(cont, 'container do mapa'),
    grade: grade ? { el: desc(grade), caixa: caixa(grade) } : null,
    canvas: item(cont.querySelector('.maplibregl-canvas'), '.maplibregl-canvas'),
    painel: item(painel.e, painel.s),
    painelAoLado: painel.e ? painel.e.getBoundingClientRect().left >= rc.right - 1 : null,
    legenda: item(legenda.e, legenda.s),
    controles: {
      zoomMais: item(zIn, 'zoom-in'), zoomMenos: item(zOut, 'zoom-out'),
      enquadrar: item(enq, 'botão /enquadr/'), telaCheia: item(tela, 'fullscreen'),
      escala: { ...item(escala, '.maplibregl-ctrl-scale'), texto: escala?.textContent || null },
      creditos: { ...item(cred, '.maplibregl-ctrl-attrib'), compacto: cred ? cred.classList.contains('maplibregl-compact') : null, aberto: cred ? (cred.classList.contains('maplibregl-compact-show') || !cred.classList.contains('maplibregl-compact')) : null, classes: cred ? cred.className : null },
    },
    cantos,
  };
}

// ---------- um trabalho = página × estado × largura ----------
async function rodar(browser, job) {
  const { pagina, estado, largura } = job;
  const opcoes = largura < 768
    ? { viewport: { width: largura, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }
    : { viewport: { width: largura, height: largura === 768 ? 1024 : (largura >= 1920 ? 1080 : 900) } };
  const ctx = await browser.newContext({ ...opcoes, locale: 'pt-BR' });
  await instrumentar(ctx);
  const page = await ctx.newPage();
  const log = { consoleErro: [], consoleAviso: [], pageerror: [], http: [], falhas: [], abortadas: [], esperados: [] };
  const esperado = estado.esperado || 200;
  const urlPrincipal = BASE + estado.url;
  if (estado.simular500) {
    if (!HTML500) throw new Error('estado simular500 sem --html500');
    await page.route(urlPrincipal, (r) => r.fulfill({ status: 500, contentType: 'text/html; charset=utf-8', body: HTML500 }));
  }
  page.on('console', (msg) => {
    const t = msg.type(); const texto = msg.text();
    if (IGNORAR_CONSOLE.some((re) => re.test(texto))) return;
    // O próprio documento com o status esperado (404, 500) não é erro da página.
    if (esperado !== 200 && /Failed to load resource/.test(texto) && msg.location()?.url === urlPrincipal) { log.esperados.push(texto.slice(0, 200)); return; }
    if (t === 'error') log.consoleErro.push(texto.slice(0, 400));
    else if (t === 'warning') log.consoleAviso.push(texto.slice(0, 400));
  });
  page.on('pageerror', (e) => log.pageerror.push(String(e?.message || e).slice(0, 400)));
  page.on('response', (r) => {
    if (r.status() < 400) return;
    if (r.url() === urlPrincipal && r.status() === esperado) { log.esperados.push(`${r.status()} ${r.url()}`); return; }
    log.http.push(`${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    const erro = r.failure()?.errorText || '';
    (/ERR_ABORTED/.test(erro) ? log.abortadas : log.falhas).push(`${erro} ${r.url()}`.slice(0, 300));
  });
  const res = { pagina: pagina.id, nomePagina: pagina.nome, estado: estado.id, url: estado.url, largura, nota: estado.nota || null };
  try {
    const resp = await page.goto(BASE + estado.url, { waitUntil: 'load', timeout: 45000 });
    res.status = resp?.status() ?? null;
    res.esperado = esperado;
    if (res.status !== esperado) log.http.push(`status ${res.status}, esperado ${esperado}: ${urlPrincipal}`);
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    res.espera = pagina.mapa ? await esperarMapa(page) : (await page.waitForTimeout(500), null);
    res.layout = await page.evaluate(medirPagina);
    const arq = nomeArquivo(pagina.id, estado.id, largura);
    // Capturas acima de ALTURA_MAX_CAPTURA derrubam o Chromium (fragmentos chegam a 370 mil px): corta e registra.
    const cortar = res.layout.altura > ALTURA_MAX_CAPTURA;
    await page.screenshot({ path: path.join(SAIDA, 'capturas', arq), fullPage: true, timeout: 60000, ...(cortar ? { clip: { x: 0, y: 0, width: res.layout.clientWidth, height: ALTURA_MAX_CAPTURA } } : {}) });
    res.capturaCortada = cortar ? ALTURA_MAX_CAPTURA : false;
    res.captura = 'capturas/' + arq;
    // axe
    let ax = new AxeBuilder({ page }).withTags(TAGS_AXE);
    if (pagina.fragmento) ax = ax.disableRules(REGRAS_DOCUMENTO);
    const a = await ax.analyze();
    const porImpacto = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    const nosPorImpacto = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    for (const v of a.violations) { porImpacto[v.impact] = (porImpacto[v.impact] || 0) + 1; nosPorImpacto[v.impact] = (nosPorImpacto[v.impact] || 0) + v.nodes.length; }
    res.axe = {
      porImpacto, nosPorImpacto, regrasDesligadas: pagina.fragmento ? REGRAS_DOCUMENTO : [],
      violacoes: a.violations.map((v) => ({ id: v.id, impacto: v.impact, nos: v.nodes.length, ajuda: v.help, alvos: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) })),
      incompletas: a.incomplete.length,
    };
    if (pagina.mapa) {
      res.mapa = await page.evaluate(medirMapa, 'controles');
      // Dica: passa o mouse sobre Curitiba (via instância) ou no centro do mapa.
      const alvo = await page.evaluate((lonlat) => {
        const ms = window.__mapas || []; const m = ms[ms.length - 1];
        const cont = (m && m.getContainer()) || document.querySelector('.maplibregl-map');
        if (!cont) return null;
        cont.scrollIntoView({ block: 'center' });
        const r = cont.getBoundingClientRect();
        if (m) { const p = m.project(lonlat); return { x: r.left + p.x, y: r.top + p.y, via: 'Curitiba' }; }
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, via: 'centro' };
      }, CURITIBA);
      if (alvo) {
        await page.waitForTimeout(300);
        const alvo2 = await page.evaluate((lonlat) => {
          const ms = window.__mapas || []; const m = ms[ms.length - 1];
          const cont = (m && m.getContainer()) || document.querySelector('.maplibregl-map');
          const r = cont.getBoundingClientRect();
          if (m) { const p = m.project(lonlat); return { x: r.left + p.x, y: r.top + p.y }; }
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }, CURITIBA);
        await page.mouse.move(alvo2.x - 30, alvo2.y - 30);
        await page.mouse.move(alvo2.x, alvo2.y, { steps: 5 });
        await page.waitForTimeout(700);
        res.mapa.dica = { via: alvo.via, ...(await page.evaluate(medirMapa, 'dica')) };
      }
    }
  } catch (e) {
    res.erroExecucao = String(e?.message || e).slice(0, 500);
  }
  res.log = log;
  await ctx.close().catch(() => {});
  return res;
}

// ---------- fila ----------
const jobs = [];
for (const pagina of PAGINAS) {
  if (SO && !SO.includes(pagina.id)) continue;
  for (const estado of pagina.estados) for (const largura of LARGURAS_PEDIDAS) {
    if (!estado.todas && !LARGURAS_COMPLETAS.includes(largura)) continue;
    jobs.push({ pagina, estado, largura });
  }
}
// O Chromium pode cair (memória, capturas muito altas): relança e repete o trabalho uma vez.
let browser = null, lancando = null;
async function navegador() {
  if (browser && browser.isConnected()) return browser;
  if (!lancando) lancando = chromium.launch({ executablePath: EXE, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
    .then((b) => { browser = b; lancando = null; return b; });
  return lancando;
}
const CAIU = /has been closed|Target closed|browser has disconnected|crash/i;
const resultados = [];
let i = 0;
const t0 = Date.now();
async function trabalhador() {
  while (i < jobs.length) {
    const job = jobs[i++];
    let r;
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      try { r = await rodar(await navegador(), job); } catch (e) { r = { pagina: job.pagina.id, estado: job.estado.id, largura: job.largura, url: job.estado.url, erroExecucao: String(e?.message || e).slice(0, 500), log: { consoleErro: [], consoleAviso: [], pageerror: [], http: [], falhas: [], abortadas: [], esperados: [] } }; }
      if (!(r.erroExecucao && CAIU.test(r.erroExecucao)) || tentativa === 2) break;
      console.log(`  repetindo ${job.pagina.id} ${job.estado.id} ${job.largura} (navegador caiu)`);
      if (browser && !browser.isConnected()) browser = null;
      await new Promise((ok) => setTimeout(ok, 2000));
    }
    resultados.push(r);
    const c = r.log;
    console.log(`[${resultados.length}/${jobs.length}] ${r.pagina} ${r.estado} ${r.largura}: status ${r.status} console ${c.consoleErro.length}/${c.consoleAviso.length} axe s${r.axe?.porImpacto.serious ?? '?'} c${r.axe?.porImpacto.critical ?? '?'} lateral ${r.layout?.rolagemLateral ?? '?'}${r.erroExecucao ? ' ERRO ' + r.erroExecucao : ''}`);
  }
}
await Promise.all(Array.from({ length: PARALELO }, trabalhador));
if (browser) await browser.close().catch(() => {});

const ordem = (r) => [PAGINAS.findIndex((p) => p.id === r.pagina), PAGINAS.find((p) => p.id === r.pagina).estados.findIndex((e) => e.id === r.estado), r.largura];
resultados.sort((a, b) => { const x = ordem(a), y = ordem(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
const meta = { base: BASE, quando: new Date().toISOString(), duracaoS: Math.round((Date.now() - t0) / 1000), tagsAxe: TAGS_AXE, ignorado: IGNORAR_CONSOLE.map(String), larguras: LARGURAS_PEDIDAS, total: resultados.length };
fs.writeFileSync(path.join(SAIDA, 'resultado.json'), JSON.stringify({ meta, resultados }, null, 1));

// ---------- resumo.md ----------
const L = [];
const n = (x) => (x == null ? '—' : x);
L.push(`# Resumo da verificação`, '', `- Base: \`${BASE}\``, `- Quando: ${meta.quando} (${meta.duracaoS} s, ${resultados.length} combinações)`,
  `- axe-core: tags ${TAGS_AXE.join(', ')}; nos fragmentos htmx, regras de documento desligadas (${REGRAS_DOCUMENTO.join(', ')})`,
  `- Console: erros e avisos, sem \`GPU stall due to ReadPixels\`. "Falhas" exclui \`net::ERR_ABORTED\` (pedidos cancelados, ex.: blocos do mapa), contados à parte.`,
  `- 375 px com toque emulado (isMobile, hasTouch), altura 812; 768×1024; 1280×900; 1920×1080.`, '');
const tot = { erro: 0, aviso: 0, pageerror: 0, http: 0, falhas: 0, abortadas: 0, serio: 0, critico: 0, lateral: 0, erroExec: 0 };
for (const r of resultados) {
  r.log.esperados = r.log.esperados || [];
  tot.erro += r.log.consoleErro.length; tot.aviso += r.log.consoleAviso.length; tot.pageerror += r.log.pageerror.length;
  tot.http += r.log.http.length; tot.falhas += r.log.falhas.length; tot.abortadas += r.log.abortadas.length;
  tot.serio += r.axe?.porImpacto.serious || 0; tot.critico += r.axe?.porImpacto.critical || 0;
  if ((r.layout?.rolagemLateral || 0) > 0) tot.lateral++;
  if (r.erroExecucao) tot.erroExec++;
}
L.push('## Totais', '', '| Erros de console | Avisos | pageerror | HTTP ≥ 400 | Falhas de rede | Abortadas | axe sério (regras×combinação) | axe crítico | Combinações com rolagem lateral | Erros da ferramenta |', '|---|---|---|---|---|---|---|---|---|---|',
  `| ${tot.erro} | ${tot.aviso} | ${tot.pageerror} | ${tot.http} | ${tot.falhas} | ${tot.abortadas} | ${tot.serio} | ${tot.critico} | ${tot.lateral} | ${tot.erroExec} |`, '');
L.push('## Página × estado × largura', '', '| Página | Estado | Largura | HTTP | Console erro/aviso | pageerror | HTTP≥400 / falhas | axe crítico | axe sério | axe moderado | Rolagem lateral (px) | Altura (px) | Captura |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of resultados) {
  const ax = r.axe?.porImpacto || {};
  L.push(`| ${r.pagina} | ${r.estado} | ${r.largura} | ${n(r.status)}${r.erroExecucao ? ' ⚠ ' + r.erroExecucao.slice(0, 60) : ''} | ${r.log.consoleErro.length}/${r.log.consoleAviso.length} | ${r.log.pageerror.length} | ${r.log.http.length}/${r.log.falhas.length} | ${n(ax.critical)} | ${n(ax.serious)} | ${n(ax.moderate)} | ${n(r.layout?.rolagemLateral)} | ${n(r.layout?.altura)} | [png](${r.captura || ''})${r.capturaCortada ? ' (cortada em ' + r.capturaCortada + ' px)' : ''} |`);
}
L.push('', '## Violações do axe por página (união dos estados e larguras)', '', '| Página | Regra | Impacto | Combinações | Nós (máx.) | Descrição |', '|---|---|---|---|---|---|');
for (const p of PAGINAS) {
  const m = new Map();
  for (const r of resultados.filter((x) => x.pagina === p.id)) for (const v of r.axe?.violacoes || []) {
    const k = v.id; const o = m.get(k) || { impacto: v.impacto, comb: 0, nos: 0, ajuda: v.ajuda };
    o.comb++; o.nos = Math.max(o.nos, v.nos); m.set(k, o);
  }
  const ordemImp = { critical: 0, serious: 1, moderate: 2, minor: 3 };
  for (const [k, o] of [...m].sort((a, b) => ordemImp[a[1].impacto] - ordemImp[b[1].impacto])) L.push(`| ${p.id} | \`${k}\` | ${o.impacto} | ${o.comb} | ${o.nos} | ${o.ajuda.replace(/\|/g, '/')} |`);
}
const comLateral = resultados.filter((r) => (r.layout?.rolagemLateral || 0) > 0);
L.push('', '## Rolagem lateral', '');
if (!comLateral.length) L.push('Nenhuma combinação com `scrollWidth > clientWidth`.');
else { L.push('| Página | Estado | Largura | Excesso (px) | Elementos além da borda |', '|---|---|---|---|---|'); for (const r of comLateral) L.push(`| ${r.pagina} | ${r.estado} | ${r.largura} | ${r.layout.rolagemLateral} | ${r.layout.alemDaBorda.map((x) => '`' + x.el + '`').join(', ')} |`); }
const com = (r) => r.log.consoleErro.length + r.log.consoleAviso.length + r.log.pageerror.length + r.log.http.length + r.log.falhas.length;
const comLog = resultados.filter((r) => com(r) > 0);
L.push('', '## Mensagens (console, pageerror, HTTP, falhas)', '');
if (!comLog.length) L.push('Nenhuma.');
for (const r of comLog) {
  L.push(`- **${r.pagina} ${r.estado} ${r.largura}**`);
  for (const [k, v] of Object.entries(r.log)) if (k !== 'abortadas' && k !== 'esperados') for (const t of [...new Set(v)].slice(0, 5)) L.push(`  - ${k}: \`${t.replace(/`/g, "'").slice(0, 200)}\`${v.filter((x) => x === t).length > 1 ? ' ×' + v.filter((x) => x === t).length : ''}`);
}
// posições dos controles
const fmt = (it) => !it || it.canto === 'ausente' ? 'ausente' : `${it.canto}${it.caixa ? ` (${it.caixa.x},${it.caixa.y} ${it.caixa.w}×${it.caixa.h})` : ''}`;
L.push('', '## Mapas: posição de moldura, painel, legenda, controles e dica', '', 'Caixas em px da página: (x,y largura×altura). O canto vem do contêiner de controles do MapLibre (`maplibregl-ctrl-*`); fora dele, da geometria em relação à moldura (o contêiner do mapa).', '');
for (const p of PAGINAS.filter((x) => x.mapa)) {
  L.push(`### ${p.nome} (\`${p.id}\`)`, '', '| Estado | Largura | Moldura | Canvas | Painel (ao lado?) | Legenda | Zoom + | Zoom − | Enquadrar | Tela cheia | Escala | Créditos | Dica (após passar o mouse) |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of resultados.filter((x) => x.pagina === p.id && x.mapa && !x.mapa.semMapa)) {
    const mp = r.mapa, c = mp.controles;
    const dica = (mp.dica?.dica || []).map((d) => `${d.seletor}: ${d.canto}${d.caixa ? ` (${d.caixa.w}×${d.caixa.h})` : ''}`).join('; ') || '—';
    const cred = c.creditos.canto === 'ausente' ? 'ausente' : `${fmt(c.creditos)} ${c.creditos.compacto ? 'compacto' : 'não compacto'}${c.creditos.compacto ? (c.creditos.aberto ? ', aberto' : ', recolhido') : ''}`;
    L.push(`| ${r.estado} | ${r.largura} | ${mp.moldura.caixa ? `(${mp.moldura.caixa.x},${mp.moldura.caixa.y} ${mp.moldura.caixa.w}×${mp.moldura.caixa.h})` : 'ausente'} | ${mp.canvas.caixa ? mp.canvas.caixa.w + '×' + mp.canvas.caixa.h : 'ausente'} | ${fmt(mp.painel)} ${mp.painelAoLado ? 'ao lado' : 'abaixo/outro'} | ${fmt(mp.legenda)} | ${fmt(c.zoomMais)} | ${fmt(c.zoomMenos)} | ${fmt(c.enquadrar)} | ${fmt(c.telaCheia)} | ${fmt(c.escala)}${c.escala.texto ? ' "' + c.escala.texto + '"' : ''} | ${cred} | ${dica} |`);
  }
  L.push('');
}
fs.writeFileSync(path.join(SAIDA, 'resumo.md'), L.join('\n') + '\n');
console.log(`ok: ${resultados.length} combinações em ${meta.duracaoS} s → ${SAIDA}`);
