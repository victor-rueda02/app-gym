/* Mover un ejercicio de día y cambiarle el nombre desde Hoy (decisiones 131-132): Store
   (js/store.js: moverEjercicio, renombrar) y cómo los aplica el plan (js/plan.js, sesionDelDia).
       node tests/mover-renombrar.test.mjs */
import assert from 'node:assert/strict';
import { cargar } from './cargar.mjs';

// localStorage en memoria; sin IndexedDB (el espejo es best-effort).
const previo = `
  const __ls = {};
  var localStorage = { getItem: (k) => (k in __ls ? __ls[k] : null), setItem: (k, v) => { __ls[k] = String(v); }, removeItem: (k) => { delete __ls[k]; } };
  var indexedDB = { open() { const r = {}; setTimeout(() => r.onerror && r.onerror()); return r; } };`;
const { PLAN, Store } = cargar(['PLAN', 'Store'], { extra: ['js/store.js'], previo });
await Store.init();

let fallos = 0;
const test = (name, fn) => {
  try { fn(); console.log(`  OK  ${name}`); } catch (e) { fallos++; console.log(` FALLO ${name}\n        ${e.message}`); }
};

const sesion = (f) => { const d = Store.all().days[f] || {}; return PLAN.sesionDelDia(f, d.entries, d.added, d.removed); };
const ids = (f) => sesion(f).exercises.map((x) => x.id);
const limpiar = () => Store.importAll({ v: 5, days: {} });

// S4: martes 10/11 push; jueves 12/11 pull.
const MAR = '2026-11-10';
const JUE = '2026-11-12';
const SAB = '2026-11-14';
const deMartes = () => sesion(MAR).exercises.find((x) => x.pres[3].kind === 'rir' && !ids(JUE).includes(x.id));

test('mover un ejercicio del plan al jueves: sus series van con él; se deshace desde el jueves', () => {
  limpiar();
  const x = deMartes();
  Store.saveSets(MAR, x.id, [{ kg: '60', reps: '8', rir: '1' }]);
  Store.setAjuste(MAR, x.id, 'Asiento', '4');
  const antesJueves = ids(JUE);
  Store.moverEjercicio({ id: x.id, de: MAR, a: JUE });
  assert.ok(!ids(MAR).includes(x.id), 'sigue el martes');
  const j = sesion(JUE);
  const y = j.exercises.find((e) => e.id === x.id);
  assert.ok(y, 'no está el jueves');
  assert.equal(y.movidoDe, MAR);
  assert.deepEqual(j.exercises.slice(0, antesJueves.length).map((e) => e.id), antesJueves);   // detrás de lo del jueves
  assert.equal(PLAN.presFor(y, PLAN.VOL_WEEKS[3]).label, x.pres[3].label);   // la prescripción de la semana
  assert.equal(Store.sets(JUE, x.id)[0].kg, '60');
  assert.deepEqual(Store.sets(MAR, x.id), []);
  assert.equal(Store.all().days[JUE].ajustes[x.id].Asiento, '4');
  // Del jueves al sábado: sigue siendo un solo cambio (martes -> sábado).
  Store.moverEjercicio({ id: x.id, de: JUE, a: SAB });
  assert.deepEqual(Store.ejMovidos(), [{ id: x.id, de: MAR, a: SAB }]);
  assert.equal(Store.sets(SAB, x.id).length, 1);
  // De vuelta al martes: sin cambios.
  Store.moverEjercicio({ id: x.id, de: SAB, a: MAR });
  assert.deepEqual(Store.ejMovidos(), []);
  assert.ok(ids(MAR).includes(x.id));
  assert.equal(Store.sets(MAR, x.id)[0].kg, '60');
});

test('mover un ejercicio añadido: pasa de un día al otro con sus series', () => {
  limpiar();
  const id = Store.crearExtra('Curl araña', 'Bíceps');
  Store.anadir(MAR, { id, sets: '2', reps: '12', rir: '2' });
  Store.saveSets(MAR, id, [{ kg: '10', reps: '12' }]);
  Store.moverEjercicio({ id, de: MAR, a: JUE, anadido: true });
  assert.ok(!ids(MAR).includes(id));
  assert.ok(sesion(JUE).exercises.find((e) => e.id === id).added);
  assert.equal(Store.sets(JUE, id).length, 1);
  assert.deepEqual(Store.ejMovidos(), []);
});

test('cambiar el nombre: desde ese día es un ejercicio nuevo; lo de antes se queda', () => {
  limpiar();
  const x = deMartes();
  const SEM_ANTES = '2026-11-03';   // martes de S3
  Store.saveSets(SEM_ANTES, x.id, [{ kg: '50', reps: '10' }]);
  Store.saveSets(MAR, x.id, [{ kg: '55', reps: '10' }]);
  const id = Store.renombrar({ raiz: x.id, actual: x.id, nombre: 'Press con mancuernas', target: x.target, desde: MAR });
  assert.equal(id, 'extra-press-con-mancuernas');
  assert.deepEqual(Store.extras()[id], { name: 'Press con mancuernas', target: x.target, de: x.id });
  const y = sesion(MAR).exercises.find((e) => e.raiz === x.id);
  assert.deepEqual([y.id, y.name, y.nombreAntes], [id, 'Press con mancuernas', x.name]);
  assert.equal(y.pres, x.pres);   // misma prescripción
  assert.equal(Store.sets(MAR, id)[0].kg, '55');   // lo de ese día pasa al nuevo
  assert.equal(Store.sets(SEM_ANTES, x.id)[0].kg, '50');   // lo de antes, no
  assert.ok(ids(SEM_ANTES).includes(x.id));
  // Los días siguientes en que sale, también el nuevo.
  const luego = ['2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-24', '2026-11-26', '2026-12-01', '2026-12-09']
    .filter((f) => (PLAN.sessionFor(f).options[0] || { exercises: [] }).exercises.some((e) => e.id === x.id));
  assert.ok(luego.length, 'no sale más veces');
  for (const f of luego) assert.ok(ids(f).includes(id) && !ids(f).includes(x.id), f);
  assert.equal(PLAN.ejercicioPropio(id, Store.extras()[id]).pres, x.pres);
  // Mover el renombrado y volver al nombre de antes.
  Store.moverEjercicio({ raiz: x.id, id, de: MAR, a: JUE });
  assert.equal(sesion(JUE).exercises.find((e) => e.id === id).movidoDe, MAR);
  assert.ok(!ids(MAR).includes(id) && !ids(MAR).includes(x.id));
  Store.moverEjercicio({ raiz: x.id, id, de: JUE, a: MAR });
  assert.deepEqual(Store.ejMovidos(), []);
  const back = Store.renombrar({ raiz: x.id, actual: id, nombre: x.name, desde: MAR, idExistente: x.id });
  assert.equal(back, x.id);
  assert.deepEqual(Store.renombres(), {});
  assert.ok(ids(MAR).includes(x.id));
  assert.equal(Store.sets(MAR, x.id)[0].kg, '55');
});

test('renombrar más tarde: lo movido sigue movido y sale con el nombre nuevo', () => {
  limpiar();
  const x = deMartes();
  Store.moverEjercicio({ id: x.id, de: MAR, a: JUE });
  Store.saveSets(JUE, x.id, [{ kg: '40', reps: '10' }]);
  // Renombrado desde el miércoles: el martes era el de antes; el jueves ya es el nuevo.
  const id = Store.renombrar({ raiz: x.id, actual: x.id, nombre: 'Otro press', target: x.target, desde: '2026-11-11' });
  assert.deepEqual(Store.ejMovidos(), [{ id: x.id, de: MAR, a: JUE }]);
  assert.ok(!ids(MAR).includes(id) && !ids(MAR).includes(x.id));
  const y = sesion(JUE).exercises.filter((e) => e.raiz === x.id || e.id === x.id);
  assert.deepEqual(y.map((e) => [e.id, e.name, e.movidoDe]), [[id, 'Otro press', MAR]]);
  assert.equal(Store.sets(JUE, id)[0].kg, '40');
  // Devolverlo al martes desde el jueves (id del día y raíz).
  Store.moverEjercicio({ raiz: x.id, id, de: JUE, a: MAR });
  assert.deepEqual(Store.ejMovidos(), []);
});

limpiar();
console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo OK');
process.exit(fallos ? 1 : 0);
