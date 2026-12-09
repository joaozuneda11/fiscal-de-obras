// Prancha: os três mapas lado a lado, por largura e estado, a partir das capturas de verificar.mjs.
// Uso: node prancha.mjs --antes <pasta> [--depois <pasta>] --saida <pasta> [--altura-max 2600]
// Cada <pasta> é a saída de verificar.mjs (lê <pasta>/capturas/<mapa>--<estado>--<largura>.png).
// Com --depois, cada prancha tem duas linhas (antes em cima, depois embaixo).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LARGURAS, MAPAS_PRANCHA, ESTADOS_PRANCHA, nomeArquivo } from './paginas.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']);
  return acc;
}, []));
if (!args.antes) { console.error('uso: node prancha.mjs --antes <pasta> [--depois <pasta>] --saida <pasta>'); process.exit(1); }
const linhas = [['antes', path.resolve(args.antes)]];
if (args.depois) linhas.push(['depois', path.resolve(args.depois)]);
const SAIDA = path.resolve(args.saida || (args.depois ? './pranchas-comparativas' : path.join(args.antes, 'pranchas')));
const ALTURA_MAX = Number(args['altura-max'] || 2600);
fs.mkdirSync(SAIDA, { recursive: true });

const TITULOS = { 'mapa-obras': 'Obras federais (/)', 'mapa-apontamentos': 'Apontamentos (/apontamentos/)', 'mapa-itaipu': 'Itaipu (/itaipu/mapa/)' };
function tamanhoPng(arq) {
  const b = fs.readFileSync(arq).subarray(0, 24);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function achar(pasta, nome) {
  for (const p of [path.join(pasta, 'capturas', nome), path.join(pasta, nome)]) if (fs.existsSync(p)) return p;
  return null;
}

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
const page = await ctx.newPage();
const feitas = [];
for (const largura of LARGURAS) for (const estado of ESTADOS_PRANCHA) {
  const alturaMax = largura < 768 ? Math.max(ALTURA_MAX, 4000) : ALTURA_MAX;
  let html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#e2e8f0;font:16px system-ui,sans-serif;color:#0f172a}
    h1{font-size:22px;margin:0 0 16px} .linha{display:flex;gap:24px;align-items:flex-start;margin-bottom:32px}
    .rot{writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;font-size:20px;text-transform:uppercase;letter-spacing:.1em}
    figure{margin:0;background:#fff;border:1px solid #94a3b8} figcaption{padding:8px 12px;font-weight:600;border-bottom:1px solid #94a3b8}
    figcaption small{font-weight:400;color:#475569;display:block}
    .corte{overflow:hidden;position:relative} .corte img{display:block}
    .falta{padding:40px;color:#b91c1c}
  </style><h1>Prancha · ${largura} px · estado: ${estado}</h1>`;
  let alguma = false;
  for (const [rot, pasta] of linhas) {
    html += `<div class="linha"><div class="rot">${rot}</div>`;
    for (const mapa of MAPAS_PRANCHA) {
      const arq = achar(pasta, nomeArquivo(mapa, estado, largura));
      if (!arq) { html += `<figure style="width:${largura}px"><figcaption>${TITULOS[mapa]}</figcaption><div class="falta">captura ausente: ${nomeArquivo(mapa, estado, largura)}</div></figure>`; continue; }
      alguma = true;
      const t = tamanhoPng(arq);
      const h = Math.min(t.h, alturaMax);
      const nota = t.h > alturaMax ? `página de ${t.w}×${t.h} px, cortada em ${alturaMax} px` : `página de ${t.w}×${t.h} px`;
      html += `<figure style="width:${t.w}px"><figcaption>${TITULOS[mapa]}<small>${nota}</small></figcaption><div class="corte" style="height:${h}px"><img src="${pathToFileURL(arq).href}" width="${t.w}" height="${t.h}"></div></figure>`;
    }
    html += '</div>';
  }
  if (!alguma) { console.log(`sem capturas para ${largura} ${estado}; pulei`); continue; }
  const htmlArq = path.join(SAIDA, `.prancha-${largura}-${estado}.html`);
  fs.writeFileSync(htmlArq, html);
  await page.goto(pathToFileURL(htmlArq).href);
  await page.waitForLoadState('load');
  const destino = path.join(SAIDA, `prancha-${largura}-${estado}.png`);
  await page.screenshot({ path: destino, fullPage: true });
  fs.unlinkSync(htmlArq);
  feitas.push(destino);
  console.log('prancha:', destino);
}
await browser.close();
console.log(`ok: ${feitas.length} pranchas em ${SAIDA}`);
