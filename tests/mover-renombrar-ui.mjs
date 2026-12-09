/* Mover un ejercicio de día y cambiarle el nombre desde Hoy (pulsación larga), en iPhone 13
   emulado: martes 10/11 (S4) -> jueves 12/11 con sus series, traerlo de vuelta, renombrarlo
   (ejercicio nuevo desde ese día) y comprobar la exportación y Progreso. Decisiones 131-133 (también «Seleccionar varios»).
   Capturas en tools/out/mover-*.png.
       node tests/mover-renombrar-ui.mjs                                                  */
import { chromium, devices } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'tools', 'out');
fs.mkdirSync(out, { recursive: true });
const fflate = new Function(`${fs.readFileSync(path.join(root, 'vendor/fflate.js'), 'utf8')};return fflate;`)();

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]);
  if (f === '/') f = '/index.html';
  const full = path.join(root, f);
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404).end('no'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  res.end(fs.readFileSync(full));
});
const PORT = 8141;
await new Promise((r) => server.listen(PORT, r));

let fallos = 0;
let total = 0;
const check = (nombre, ok, detalle = '') => {
  total++;
  if (!ok) fallos++;
  if (!ok || process.env.VERBOSE) console.log(`${ok ? '  OK  ' : ' FALLO'} ${nombre}${detalle ? ` — ${detalle}` : ''}`);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block', acceptDownloads: true });
const page = await ctx.newPage();
const errores = [];
page.on('pageerror', (e) => errores.push(`pageerror: ${e}`));
page.on('console', (m) => { if (m.type() === 'error') errores.push(`console.error: ${m.text()}`); });
page.on('dialog', (d) => d.accept());
await page.clock.setFixedTime(new Date('2026-11-10T10:00:00'));   // martes de S4
await page.addInitScript(() => { delete window.showSaveFilePicker; });
await page.goto(`http://localhost:${PORT}/index.html`);
await page.waitForSelector('#hero-name');

const MAR = '2026-11-10';
const JUE = '2026-11-12';
const reg = () => page.evaluate(() => JSON.parse(localStorage.getItem('gym.log.v1')));
const nombres = () => page.$$eval('main .ex:not(.rod-item) .nm', (l) => l.map((e) => e.textContent.trim()));
const ancho = () => page.evaluate(() => document.documentElement.scrollWidth);
const irA = async (fecha) => { await page.fill('#datepick', fecha); await page.dispatchEvent('#datepick', 'change'); await page.waitForTimeout(80); };
const pulsar = async (texto) => {
  const fila = page.locator('main .ex', { hasText: texto }).first();
  const caja = await fila.boundingBox();
  const o = { clientX: caja.x + 20, clientY: caja.y + 20, pointerType: 'touch', isPrimary: true };
  await fila.dispatchEvent('pointerdown', o);
  await page.waitForTimeout(650);
  await fila.dispatchEvent('pointerup', o);
  await page.waitForTimeout(80);
};

// Un ejercicio con RIR del martes que el jueves no tenga.
const ej = await page.evaluate(([m, j]) => {
  const s = (f) => PLAN.sesionDelDia(f, {});
  const jueves = s(j).exercises.map((x) => x.id);
  const x = s(m).exercises.find((e) => e.pres[3].kind === 'rir' && !jueves.includes(e.id));
  return { id: x.id, name: x.name };
}, [MAR, JUE]);

/* --- Apuntar una serie el martes --- */
await page.locator('main .ex', { hasText: ej.name }).first().click();
await page.waitForSelector('.set-row:not(.head)');
await page.locator('.set-row:not(.head)').first().locator('[data-f="kg"]').fill('60');
await page.locator('.set-row:not(.head)').first().locator('[data-f="reps"]').fill('8');
await page.locator('.set-row:not(.head)').first().locator('[data-f="rir"]').fill('1');
await page.locator('.btn', { hasText: 'Hecho' }).click();
await page.waitForTimeout(60);

/* --- Mover al jueves --- */
await pulsar(ej.name);
check('El menú ofrece mover y cambiar el nombre', await page.locator('[data-menu="mover"]').count() === 1
  && await page.locator('[data-menu="renombrar"]').count() === 1);
await page.screenshot({ path: path.join(out, 'mover-menu.png') });
await page.click('[data-menu="mover"]');
await page.waitForSelector('#sheet:not([hidden]) [data-mover-ej]');
check('La hoja ofrece los otros 6 días de la semana', await page.locator('[data-mover-ej]').count() === 6);
await page.screenshot({ path: path.join(out, 'mover-dias.png') });
await page.click('[data-mover-ej="J"]');
await page.waitForTimeout(80);
check('El martes ya no lo tiene y ofrece traerlo', !(await nombres()).includes(ej.name)
  && await page.locator('.cambios [data-traer]').count() === 1);
check('Guardado en ejMovidos con sus series en el jueves', JSON.stringify((await reg()).ejMovidos) === JSON.stringify([{ id: ej.id, de: MAR, a: JUE }])
  && (await reg()).days[JUE].entries[ej.id][0].kg === '60' && !(await reg()).days[MAR].entries[ej.id], JSON.stringify((await reg()).ejMovidos));

await irA(JUE);
const fila = page.locator('main .ex', { hasText: ej.name }).first();
check('El jueves lo tiene, «Del martes», con la serie hecha', (await fila.count()) === 1
  && (await fila.textContent()).includes('Del martes') && (await fila.textContent()).includes('1/'), await fila.textContent());
await page.screenshot({ path: path.join(out, 'mover-jueves.png'), fullPage: true });
await pulsar(ej.name);
check('En el jueves, el menú ofrece devolverlo al martes', await page.locator('[data-menu="devolver"]').count() === 1);
await page.click('[data-menu="devolver"]');
await page.waitForTimeout(80);
check('Devuelto: el jueves no lo tiene', !(await nombres()).includes(ej.name) && !(await reg()).ejMovidos);
await irA(MAR);
check('El martes lo vuelve a tener con su serie', (await nombres()).includes(ej.name) && (await reg()).days[MAR].entries[ej.id].length === 1);

/* --- Cambiar el nombre desde el martes --- */
await pulsar(ej.name);
await page.click('[data-menu="renombrar"]');
await page.waitForSelector('#rn-nombre');
await page.fill('#rn-nombre', 'Press con mancuernas prueba');
await page.screenshot({ path: path.join(out, 'mover-renombrar.png') });
await page.click('#rn-ok');
await page.waitForTimeout(80);
const nuevo = 'extra-press-con-mancuernas-prueba';
const r = await reg();
check('Sale con el nombre nuevo y la serie pasa al nuevo', (await nombres()).includes('Press con mancuernas prueba')
  && !(await nombres()).includes(ej.name) && r.days[MAR].entries[nuevo].length === 1 && !r.days[MAR].entries[ej.id]);
check('Guardado como ejercicio nuevo, con sus parámetros', r.extras[nuevo] && r.extras[nuevo].de === ej.id
  && r.renombres[ej.id][0].id === nuevo && !!r.ejercicios[nuevo], JSON.stringify(r.renombres));
await irA('2026-11-03');
check('La semana anterior sigue con el nombre de antes', (await nombres()).includes(ej.name));

/* --- Exportación y Progreso --- */
await page.click('[data-tab="data"]');
await page.waitForSelector('.btn');
const [descarga] = await Promise.all([page.waitForEvent('download'), page.locator('.btn', { hasText: /Exportar/ }).first().click()]);
const zip = fflate.unzipSync(new Uint8Array(fs.readFileSync(await descarga.path())));
const wb = new TextDecoder().decode(zip['xl/workbook.xml']);
const rels = new TextDecoder().decode(zip['xl/_rels/workbook.xml.rels']);
const rid = (wb.match(/<sheet [^>]*name="Registro"[^>]*r:id="([^"]+)"/) || [])[1];
const destino = (rels.match(new RegExp(`Id="${rid}"[^>]*Target="([^"]+)"`)) || rels.match(new RegExp(`Target="([^"]+)"[^>]*Id="${rid}"`)) || [])[1];
const hoja = destino ? new TextDecoder().decode(zip[`xl/${destino.replace(/^\/?xl\//, '')}`]) : '';
const ss = zip['xl/sharedStrings.xml'] ? new TextDecoder().decode(zip['xl/sharedStrings.xml']) : '';
check('La hoja Registro lleva el nombre nuevo', (hoja + ss).includes('Press con mancuernas prueba'), destino);

/* --- Seleccionar varios: mover dos al sábado y quitarlos allí (decisión 133) --- */
await page.click('[data-tab="today"]');
await page.waitForSelector('#hero-name');
await irA(MAR);
await page.click('.cambios [data-seleccionar]');
await page.waitForSelector('.sel-bar');
const filasSel = page.locator('main .ex.seleccionable');
check('Seleccionar varios: barra abajo y ejercicios marcables', await filasSel.count() >= 3
  && (await page.textContent('.sel-bar .sel-n')).includes('Toca') && await page.isDisabled('[data-sel="mover"]'));
await page.click('[data-sel="todos"]');
check('«Todos» marca todos y luego «Ninguno» los desmarca', await page.locator('main .ex.sel').count() === await filasSel.count()
  && (await page.textContent('[data-sel="todos"]')) === 'Ninguno');
await page.click('[data-sel="todos"]');
const dos = [(await filasSel.nth(0).locator('.nm').textContent()).trim(), (await filasSel.nth(1).locator('.nm').textContent()).trim()];
await filasSel.nth(0).click();
await filasSel.nth(1).click();
check('Tocar marca sin abrir el ejercicio', await page.locator('main .ex.sel').count() === 2
  && (await page.textContent('.sel-bar .sel-n')) === '2 seleccionados' && !(await page.isDisabled('[data-sel="mover"]')));
await page.screenshot({ path: path.join(out, 'mover-seleccion.png') });
await page.click('[data-sel="mover"]');
await page.waitForSelector('#sheet:not([hidden]) [data-mover-ej]');
check('La hoja de mover dice cuántos', (await page.textContent('#sheet-title')) === 'Mover 2 ejercicios');
await page.click('[data-mover-ej="S"]');
await page.waitForTimeout(80);
const trasMover = await nombres();
check('El martes ya no los tiene', dos.every((n) => !trasMover.includes(n)) && await page.locator('.sel-bar').count() === 0, trasMover.join(', '));
check('Dos cambios en ejMovidos, al sábado', ((await reg()).ejMovidos || []).filter((m) => m.de === MAR && m.a === '2026-11-14').length === 2,
  JSON.stringify((await reg()).ejMovidos));
await irA('2026-11-14');
const sabado = await page.$$eval('main .ex:not(.rod-item)', (l) => l.map((e) => e.textContent.replace(/\s+/g, ' ')));
check('El sábado los tiene, «Del martes»', dos.every((n) => sabado.some((t) => t.includes(n) && t.includes('Del martes'))), sabado.join(' | '));
await pulsar(dos[0]);
await page.click('[data-menu="varios"]');
await page.waitForSelector('.sel-bar');
await page.locator('main .ex.seleccionable', { hasText: dos[1] }).first().click();
check('Desde el menú, empieza con ese ya marcado', await page.locator('main .ex.sel').count() === 2);
await page.click('[data-sel="quitar"]');
await page.waitForTimeout(80);
const trasQuitar = await nombres();
check('Quitar: el sábado ya no los tiene', dos.every((n) => !trasQuitar.includes(n)), trasQuitar.join(', '));
check('Quedan en «removed» del sábado (se pueden volver a poner)', ((await reg()).days['2026-11-14'].removed || []).length === 2
  && await page.locator('.cambios .btn', { hasText: 'Volver a poner' }).count() === 2);

await page.click('[data-tab="progress"]');
await page.waitForTimeout(200);
const enCatalogo = await page.evaluate((id) => !!document.querySelector(`[data-id="${id}"], option[value="${id}"]`) || document.body.textContent.includes('Press con mancuernas prueba'), nuevo);
check('Progreso abre sin errores', (await page.textContent('main')).length > 50);
if (process.env.VERBOSE) console.log('  (en Progreso, visible:', enCatalogo, ')');
check('Ancho de iPhone sin desbordar', await ancho() === 390, String(await ancho()));
check('Sin errores de JavaScript', errores.length === 0, errores.join(' | '));

await browser.close();
server.close();
console.log(fallos ? `\n${fallos} fallo(s) de ${total}` : `OK: ${total} comprobaciones`);
process.exit(fallos ? 1 : 0);
