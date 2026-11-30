/* Contenido del plan de volumen tal y como lo pinta la app (iPhone 13 emulado),
   comparado con el volcado del Excel nuevo. Recoge todos los errores de consola.
       node tests/contenido-ui.mjs                                              */
import { chromium, devices } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const H = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'plan-rodilla', 'volcado.json'), 'utf8'))['Volumen (1910-1112)'];
const c = (ref) => (H[ref] ? H[ref].v : undefined);
const COLS = [...'CDEFGHIJ'];

/* --- Esperado, del volcado --- */
const app = (r) => Object.fromEntries(String(c(`L${r}`) || '').split(';').filter(Boolean).map((p) => p.split('=')));
// Filas por su etiqueta en la columna App, no por número (se mueven al insertar o quitar
// filas): hitos, reglas y notas sueltas, y las reglas del bloque (de la etiqueta a la fila vacía).
const FILAS = Array.from({ length: 200 }, (_, i) => i + 1);
const HITOS = FILAS.find((r) => 'hitos' in app(r));
const REGLAS = FILAS.filter((r) => 'regla' in app(r));
const NOTAS = FILAS.filter((r) => 'nota' in app(r));
const REGLAS_BLOQUE = [];
for (let r = FILAS.find((f) => 'reglas-bloque' in app(f)) + 1; c(`A${r}`); r++) REGLAS_BLOQUE.push(r);
// Cabeceras «(L) Lunes · título» con sus filas, y las filas de cardio («sesion=X»).
const CABS = [];
const CARDIO = [];
for (const r of FILAS) {
  const e = app(r);
  const m = /^\(([LMXJVSD])\)\s*([^·]+?)\s*(?:·\s*([\s\S]*))?$/.exec(c(`A${r}`) || '');
  if ('sesion' in e && e.sesion === undefined && m) {
    const cab = { clave: m[1], titulo: (m[3] || '').trim(), dias: e, filas: [] };
    for (let f = r + 2; c(`A${f}`) && c(`B${f}`); f++) cab.filas.push({ nombre: c(`A${f}`).trim(), semanas: COLS.map((k) => c(`${k}${f}`)), dias: app(f) });
    CABS.push(cab);
  } else if (e.sesion) {
    CARDIO.push({ clave: e.sesion, titulo: e.titulo || '', dias: e, ej: { nombre: c(`B${r}`), semanas: COLS.map((k) => c(`${k}${r}`)) } });
  }
}
// Sesiones de la semana n. Cada cabecera va al día de su «Sn=» (columna App) o al de su letra;
// una fila con su propio «Sn=» va ese día tras las filas de la primera cabecera de ese día, y el
// cardio, al final de su día. Título: el de la primera cabecera con filas ese día, salvo un
// «tituloSn=» de esa semana (en la cabecera o en una fila de cardio que se hace). Un día sin
// ejercicios, o con todo en «—» esa semana, no tiene sesión. En S1 el sábado (y el domingo) se
// llama como entonces: «Sábado/Domingo», sin título.
const NOMBRE = { L: 'Lunes', M: 'Martes', X: 'Miércoles', J: 'Jueves', V: 'Viernes', S: 'Sábado', D: 'Domingo' };
const DOW = { L: 1, M: 2, X: 3, J: 4, V: 5, S: 6, D: 0 };
const S1_SABADO = 'Sábado/Domingo';
const sesionesDe = (n) => {
  const dia = (d, l) => d[`S${n}`] || l;
  const out = {};
  const de = (l) => (out[l] = out[l] || { clave: l, titulo: '', ejercicios: [], conFilas: false });
  const movidas = {};
  for (const cab of CABS) {
    for (const f of cab.filas) {
      const d = dia(f.dias, dia(cab.dias, cab.clave));
      if (d !== dia(cab.dias, cab.clave)) (movidas[d] = movidas[d] || []).push(f);
    }
  }
  for (const cab of CABS) {
    const l = dia(cab.dias, cab.clave);
    const x = de(l);
    const propias = cab.filas.filter((f) => dia(f.dias, l) === l);
    if (!x.titulo && (propias.length || l === cab.clave)) x.titulo = cab.titulo;
    if (propias.length && !x.conFilas) {
      x.titulo = cab.titulo;
      x.ejercicios.push(...propias, ...(movidas[l] || []));
      x.conFilas = true;
    } else x.ejercicios.push(...propias);
    if (n === 1 && cab.dias.nombreS1) x.nombreS1 = cab.dias.nombreS1;
  }
  for (const [l, fs] of Object.entries(movidas)) if (!de(l).conFilas) de(l).ejercicios.push(...fs);
  for (const k of CARDIO) {
    const x = de(k.clave);
    if (!x.titulo) x.titulo = k.titulo;
    x.ejercicios.push({ ...k.ej, cardio: true });
  }
  const t = `tituloS${n}`;
  for (const cab of CABS) if (cab.dias[t]) de(dia(cab.dias, cab.clave)).titulo = cab.dias[t];
  for (const k of CARDIO) if (k.dias[t] && k.ej.semanas[n - 1] !== '—') de(k.clave).titulo = k.dias[t];
  const lista = 'LMXJVSD'.split('').map((l) => out[l]).filter((x) => x && x.ejercicios.length
    && !x.ejercicios.every((e) => e.semanas[n - 1] === '—'));
  return moverDias(lista, n)
    .map((x) => (x.nombreS1 ? { ...x, label: x.nombreS1, titulo: x.nombreS1 }
      : { ...x, label: x.titulo ? `${NOMBRE[x.clave]} · ${x.titulo}` : NOMBRE[x.clave] }));
};
// «moverS6=X» en una cabecera: esa semana, lo de ese día se hace el día X, como al moverlo desde
// Hoy: el origen queda «Libre (movido al …)» y el destino suma lo que llega («Lo del lunes»,
// «Espalda + lo del miércoles»), sin repetir un ejercicio que ya tenga.
const tituloCorto = (t) => t.split(/\s+·\s+/)[0].replace(/\s*\(.*\)\s*$/, '').trim();
function moverDias(lista, n) {
  const mover = {};
  for (const cab of CABS) if (cab.dias[`moverS${n}`]) mover[cab.clave] = cab.dias[`moverS${n}`];
  if (!Object.keys(mover).length) return lista;
  const base = Object.fromEntries(lista.map((x) => [x.clave, x]));
  const fija = (e) => !!(e.dias && `fijoS${n}` in e.dias);   // «fijoS7» (sin valor): la fila se queda en su día
  const origenes = Object.keys(mover).filter((de) => base[de] && base[de].ejercicios.length);
  const res = [];
  for (const l of 'LMXJVSD') {
    const propia = base[l] && !origenes.includes(l) ? base[l] : null;
    const llegan = origenes.filter((de) => mover[de] === l);
    if (!llegan.length) {
      if (origenes.includes(l)) res.push({ clave: l, titulo: `Libre (movido al ${NOMBRE[mover[l]].toLowerCase()})`, ejercicios: base[l].ejercicios.filter(fija) });
      else if (base[l]) res.push(base[l]);
      continue;
    }
    const vistos = new Set(propia ? propia.ejercicios.map((e) => e.nombre) : []);
    const extra = llegan.flatMap((de) => base[de].ejercicios.filter((e) => !fija(e))).filter((e) => !vistos.has(e.nombre) && vistos.add(e.nombre));
    const notaDe = llegan.map((de) => NOMBRE[de].toLowerCase()).join(' y del ');
    const con = propia && propia.ejercicios.length ? `${tituloCorto(propia.titulo)} + lo` : 'Lo';
    res.push({ clave: l, titulo: `${con} del ${notaDe}`, ejercicios: [...(propia ? propia.ejercicios : []), ...extra] });
  }
  return res;
}
const inicioSemana = (n) => new Date(Date.UTC(2026, 9, 19 + 7 * (n - 1), 12));
const iso = (d) => d.toISOString().slice(0, 10);
const fechaDe = (n, dow) => iso(new Date(inicioSemana(n).getTime() + ((dow + 6) % 7) * 86400000));
// Sesión de una fecha: un domingo sin sesión repite el sábado (S1); un día sin sesión, descanso.
const sesionDe = (n, dow) => sesionesDe(n).find((x) => DOW[x.clave] === dow)
  || (dow === 0 ? sesionesDe(n).find((x) => x.clave === 'S') : null);

/* --- Servidor --- */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]);
  if (f === '/') f = '/index.html';
  const full = path.join(root, f);
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404).end('no'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  res.end(fs.readFileSync(full));
});
const PORT = 8131;
await new Promise((r) => server.listen(PORT, r));

let fallos = 0;
let total = 0;
const check = (nombre, ok, detalle = '') => {
  total++;
  if (!ok) fallos++;
  if (!ok || process.env.VERBOSE) console.log(`${ok ? '  OK  ' : ' FALLO'} ${nombre}${detalle ? ` — ${detalle}` : ''}`);
};
const igual = (nombre, a, b) => check(nombre, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? '' : `obtenido ${JSON.stringify(a)} · esperado ${JSON.stringify(b)}`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'es-ES' });
const page = await ctx.newPage();
const errores = [];
page.on('pageerror', (e) => errores.push(`pageerror: ${e}`));
page.on('console', (m) => { if (m.type() === 'error') errores.push(`console.error: ${m.text()}`); });
await page.goto(`http://localhost:${PORT}/index.html`);
await page.waitForSelector('#view, main', { timeout: 10000 });

/* ---------- Plan: S1…S8 ---------- */
await page.click('[data-tab="plan"]');
await page.waitForSelector('[data-week]');
await page.click('[data-plan="vol"]');
for (let n = 1; n <= 8; n++) {
  await page.click(`[data-week="${n}"]`);
  await page.waitForFunction((k) => document.querySelector('main .card h2')?.textContent === `Semana ${k} · Volumen`, n);
  // Recorre main: etiquetas de sesión y filas .ex hasta el título de reglas.
  const dom = await page.evaluate(() => {
    const out = []; let cur = null;
    for (const el of document.querySelector('main').children) {
      if (el.classList.contains('section-label')) {
        if (el.textContent === 'Reglas') break;
        cur = { label: el.textContent, ex: [] }; out.push(cur);
      } else if (el.classList.contains('ex') && cur) {
        cur.ex.push({ nombre: el.querySelector('.nm').textContent, pres: el.querySelector('.pres').textContent, skip: el.classList.contains('skip') });
      }
    }
    return out;
  });
  const exp = sesionesDe(n);
  igual(`Plan S${n}: sesiones`, dom.map((d) => d.label), exp.map((s) => s.label));
  exp.forEach((s, i) => {
    const d = dom[i] || { ex: [] };
    igual(`Plan S${n} ${s.label.split(' ')[0]}: nombres`, d.ex.map((e) => e.nombre), s.ejercicios.map((e) => e.nombre));
    igual(`Plan S${n} ${s.label.split(' ')[0]}: prescripciones`, d.ex.map((e) => e.pres), s.ejercicios.map((e) => e.semanas[n - 1]));
    igual(`Plan S${n} ${s.label.split(' ')[0]}: «—» atenuado`, d.ex.map((e) => e.skip), s.ejercicios.map((e) => e.semanas[n - 1] === '—'));
  });
  // Hitos y avisos
  const hito = c(`${COLS[n - 1]}${HITOS}`);
  const tarjeta = await page.evaluate(() => {
    const t = document.querySelector('main .card.hitos');
    return t ? { h2: t.querySelector('h2').textContent, ps: [...t.querySelectorAll('p')].map((p) => p.textContent) } : null;
  });
  if (hito === '—') check(`Plan S${n}: sin tarjeta «Hitos y avisos»`, tarjeta === null);
  else igual(`Plan S${n}: Hitos y avisos`, tarjeta && [tarjeta.h2, ...tarjeta.ps], ['Hitos y avisos', hito, c(`K${HITOS}`)]);
  // Reglas del bloque
  const btn = page.locator('main .btn', { hasText: 'Reglas del bloque' });
  check(`Plan S${n}: botón «Reglas del bloque»`, (await btn.count()) === 1);
  if (n === 1 || n === 8) {
    await btn.click();
    await page.waitForSelector('#sheet .reglas-item', { state: 'visible' });
    const reglas = await page.locator('#sheet .reglas-txt').allTextContents();
    igual(`Plan S${n}: ${REGLAS_BLOQUE.length} reglas`, reglas.length, REGLAS_BLOQUE.length);
    reglas.forEach((t, i) => check(`Plan S${n}: regla ${i + 1} literal (A${REGLAS_BLOQUE[i]})`, t.includes(c(`A${REGLAS_BLOQUE[i]}`)) , t.slice(0, 60)));
    check(`Plan S${n}: título de las reglas`, (await page.textContent('#sheet-title')).trim().length > 0, await page.textContent('#sheet-title'));
    // etiquetas resaltadas
    check(`Plan S${n}: etiquetas resaltadas`, (await page.locator('#sheet .reglas-tag').count()) >= 10);
    await page.click('#sheet-close');
    await page.waitForSelector('#sheet', { state: 'hidden' });
  }
}
// Reglas sueltas (A2 y la de autorregulación) y notas de las semanas 9-10 en el pie del Plan
await page.click('[data-week="2"]');
const pie = await page.textContent('main');
check(`Plan: reglas ${REGLAS.map((r) => `A${r}`).join(' y ')}`, REGLAS.length === 2 && REGLAS.every((r) => pie.includes(c(`A${r}`))));
check(`Plan: notas A${NOTAS[0]}–A${NOTAS.at(-1)}`, NOTAS.length === 4 && NOTAS.every((r) => pie.includes(c(`A${r}`))));

/* ---------- Hoy: todos los días de S1…S8 ---------- */
async function irA(fecha) {
  await page.click('[data-tab="today"]');
  await page.fill('#datepick', fecha);
  await page.waitForFunction((v) => document.getElementById('datepick').value === v, fecha);
  await page.waitForTimeout(40);
}
// Desde S2, Hoy prescribe la rehab y la carrera con el nivel real (Rodilla.prescripcion) y el
// test de fuerza es un enlace («Test ›»); el resto, igual que la celda del calendario.
const progDeHoy = (fecha) => page.evaluate((f) => {
  const { week, options } = PLAN.sessionFor(f);
  return options[0].exercises.filter((e) => !PLAN.presFor(e, week).skip).map((e) => (e.link === 'test' ? 'Test ›'
    : e.prog && Rodilla.prescripcion(e, week, f) ? Rodilla.prescripcion(e, week, f).label : null));
}, fecha);
const leerHoy = () => page.evaluate(() => ({
  nombre: document.getElementById('hero-name').textContent,
  semana: document.querySelector('.hero .week').textContent,
  ex: [...document.querySelectorAll('main .ex:not(.rod-item)')].map((e) => ({ nombre: e.querySelector('.nm').textContent, pres: e.querySelector('.pres').textContent })),
  hitos: (() => { const t = document.querySelector('main .card.hitos'); return t ? [...t.querySelectorAll('p')].map((p) => p.textContent) : null; })(),
}));
for (let n = 1; n <= 8; n++) {
  for (const dow of [1, 2, 3, 4, 5, 6, 0]) {
    const fecha = fechaDe(n, dow);
    await irA(fecha);
    const hoy = await leerHoy();
    const s = sesionDe(n, dow);
    if (!s) {
      igual(`Hoy ${fecha} (S${n}): sin sesión -> descanso`, [hoy.nombre, hoy.ex.length], ['Descanso', 0]);
      continue;
    }
    // El paseo del sábado solo sale si esa semana se elige el domingo como día de la 1.ª carrera.
    const visibles = s.ejercicios.filter((e) => e.semanas[n - 1] !== '—' && !/1\.ª carrera el domingo/.test(e.nombre));
    const tag = `Hoy ${fecha} (S${n}, ${s.label.split(' ')[0]})`;
    igual(`${tag}: semana`, hoy.semana, `Semana ${n} · Volumen`);
    igual(`${tag}: título`, hoy.nombre, s.titulo);
    igual(`${tag}: ejercicios (sin «—»)`, hoy.ex.map((e) => e.nombre), visibles.map((e) => e.nombre));
    const reales = await progDeHoy(fecha);
    igual(`${tag}: prescripciones`, hoy.ex.map((e) => e.pres), visibles.map((e, i) => reales[i] ?? e.semanas[n - 1]));
    if (n === 1) check(`${tag}: S1 sin progresión real`, reales.every((x) => x === null), JSON.stringify(reales));
    check(`${tag}: ningún «—» visible`, !hoy.ex.some((e) => e.pres === '—'));
    const hito = c(`${COLS[n - 1]}${HITOS}`);
    if (n === 1 || hito === '—') check(`${tag}: sin tarjeta de hitos`, hoy.hitos === null, JSON.stringify(hoy.hitos));
    else igual(`${tag}: hitos`, hoy.hitos, [hito, c(`K${HITOS}`)]);
  }
}
// Casos pedidos de forma explícita
await irA('2026-11-08');
let h = await leerHoy();
igual('Hoy 2026-11-08 (domingo S3): solo la carrera', h.ex.map((e) => e.nombre), ['Andar-correr en llano']);
await irA('2026-10-25');
h = await leerHoy();
check('Hoy 2026-10-25 (domingo S1): es la sesión del sábado', h.nombre === S1_SABADO && h.ex.length === 5, `${h.nombre} · ${h.ex.length} ejercicios`);
await irA('2026-11-05');
h = await leerHoy();
check('Hoy 2026-11-05 (jueves S2): sin touchdown', !h.ex.some((e) => e.nombre === 'Touchdown squat'));
await irA('2026-11-07');
h = await leerHoy();
check('Hoy 2026-11-07 (sábado S2): sin abducción, touchdown ni búlgara', !h.ex.some((e) => /^(Abducción|Touchdown|Bulgarian)/.test(e.nombre)), h.ex.map((e) => e.nombre).join(' | '));

check('Sin errores de consola ni pageerror', errores.length === 0, [...new Set(errores)].join(' || '));
await browser.close();
server.close();
console.log(`\n${total - fallos}/${total} comprobaciones OK${errores.length ? ` · ${errores.length} errores de consola` : ''}`);
process.exit(fallos ? 1 : 0);
