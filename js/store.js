/* Persistencia local. localStorage es la fuente de verdad (síncrono, simple);
   IndexedDB guarda una copia espejo porque iOS puede purgar localStorage de
   sitios poco usados, y una PWA instalada con IDB aguanta bastante más. */

const KEY = 'gym.log.v1';
const DB = 'gym', STORE = 'kv';

let cache = null;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(value) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, KEY);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function idbGet() {
  const db = await openDb();
  const value = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return value;
}

/* Estructura:
   { v, days: { "2026-07-20": { sessionId, notes, entries: { exId: [ {kg,reps,secs,rir,mins,side} ] } } },
     knee: { days, weeks, entry, tests, depth }, sinViernes?: [4, …], peso?: { 'YYYY-MM-DD': kg },
     movidos?: { 'S5': { S: 'D' } }, extras?: { id: { name, target, de? } },
     ejMovidos?: [{ id, de, a }], renombres?: { idRaiz: [{ desde, id, nombre }] } }
   y en cada día, opcional, `added: [{ id, sets, reps, rir, plan? }]` (ver «Cambios desde Hoy»),
   `ajustes` y `removed`; `ejercicios?: { id: config }` (ver «Configuración de ejercicios»). Las
   series pueden llevar `x: { Steps, Discos… }` (columnas de profundidad).
   `side` ('D' | 'I' | '') solo se usa en los unilaterales desde la semana 2 del plan de volumen.
   `knee` es el registro de la pestaña Rodilla (ver KNEE_SECCIONES y setKnee).
   `peso` es el peso corporal de cada día, copiado de la app Báscula (ver «Peso corporal»):
   opcional, ausente = sin pesos, así que no hace falta migración. */
const VERSION = 5;

// Secciones de `knee`, cada una un mapa clave -> { campo: valor }:
//   days  { 'YYYY-MM-DD': { decline, steps, during, back60:'Sí'|'No', click:'Sí'|'No', notes,
//                           session?, rule?, novelty? } }   (session/rule/novelty: solo si se
//                           edita lo precargado; ausente = el del plan, presente aunque sea '' = lo editado)
//   weeks { 'S2'…'S10': { pressLevel?, runLevel?, notes } }   (niveles reales apuntados a
//                           mano: índices de PLAN.PRENSA_NIVELES y de PLAN.CARRERA_NIVELES;
//                           ausentes = la propuesta del semáforo)
//   entry { 'S2'…'S8': { walkPain, walkBack60, tdPain, hopsPain: 'Sí'|'No', notes } }
//                           (un intento de entrada a la carrera por semana)
//   tests { t1…t4: { loadD, repsD, loadI, repsI, painD, seat, notes } }
//   depth { '0'…'4': { angle, press, box, split, touchdown, validated, notes } }
const KNEE_SECCIONES = ['days', 'weeks', 'entry', 'tests', 'depth'];

function ensureKnee(data) {
  if (!data.knee || typeof data.knee !== 'object') data.knee = {};
  for (const sec of KNEE_SECCIONES) {
    if (!data.knee[sec] || typeof data.knee[sec] !== 'object') data.knee[sec] = {};
  }
  return data.knee;
}

function empty() { return ensureKnee({ v: VERSION, days: {} }); }

/* Los identificadores de ejercicio salen del nombre, así que renombrar uno deja
   huérfano lo ya registrado. Cada migración recoloca esas entradas. */
const MIGRATIONS = {
  // v1 -> v2: las tres "Laterales" del bloque A pasan a nombres propios por día.
  // Bloque B mantiene su "Laterales" genérico y no se toca.
  2(data) {
    const porSesion = {
      'A-L': 'laterales-de-pie',
      'A-X': 'laterales-sentado-inclinado',
      'A-V': 'laterales-inclinado-estiramiento',
    };
    const mover = (entries, from, to) => {
      if (!entries[from]) return;
      entries[to] = (entries[to] || []).concat(entries[from]);
      delete entries[from];
    };
    for (const rec of Object.values(data.days)) {
      const destino = porSesion[rec.sessionId];
      if (destino) mover(rec.entries, 'laterales', destino);
      mover(rec.entries, 'laterales-medio-posterior', 'laterales-banco-inclinado-posterior');
    }
  },

  // v2 -> v3: el Excel con cardio renombra o sustituye ejercicios del plan de
  // volumen. Se recolocan por sesión: las sesiones de julio/agosto no se tocan.
  // En el miércoles el orden importa: "Jalón neutro" pasa a "Jalón ancho plano
  // frontal" y solo después "Dominadas medio abiertas" ocupa el nombre "Jalón neutro".
  3(data) {
    const porSesion = {
      'VOL-L': [['gemelos', 'gemelos-prensa']],
      'VOL-M': [
        ['press-inclinado-barra', 'press-inclinado-barra-30-40'],
        ['aperturas-polea', 'contractora-pec-deck'],
        ['abs', 'abs-colgado-retroversion'],
      ],
      'VOL-X': [
        ['jalon-neutro', 'jalon-ancho-plano-frontal'],
        ['dominadas-medio-abiertas', 'jalon-neutro'],
      ],
      'VOL-J': [['gemelos', 'gemelos-prensa']],
      'VOL-V': [
        ['triceps-conc-polea', 'triceps-conc-polea-15'],
        ['curl-frances-manc', 'press-frances-manc-banco-plano'],
        ['press-incl-maquina', 'press-maquina-neutro-ascendente'],
        ['remo-maquina', 'remo-maquina-pecho-apoyado-30'],
        ['pullover', 'aduccion-unil-polea-alta-pull-in'],
      ],
    };
    for (const rec of Object.values(data.days)) {
      for (const [from, to] of porSesion[rec.sessionId] || []) {
        if (!rec.entries[from]) continue;
        rec.entries[to] = (rec.entries[to] || []).concat(rec.entries[from]);
        delete rec.entries[from];
      }
    }
  },

  // v3 -> v4: el Excel del plan rodilla renombra o sustituye ejercicios del plan de
  // volumen (ids escritos a mano: son el slug del nombre en js/plan.js) y añade el
  // registro de rodilla. Por sesión: las de julio/agosto (A-*, B-*) no se tocan.
  4(data) {
    const porSesion = {
      'VOL-L': [
        ['unilateral-abduction', 'abduccion-de-pie-unilateral-maquina'],
        ['prensa-unil', 'prensa-unil-pesado-y-lento-n-1'],
      ],
      'VOL-J': [
        ['unilateral-abduction', 'abduccion-de-pie-unilateral-maquina'],
        ['back-squat', 'sentadilla-al-cajon-o-desde-pines-pesado-y-lento-n-2'],
      ],
      'VOL-S': [
        ['unilateral-abduction', 'abduccion-unilateral'],
        ['movilidad-trapecio-inferior', 'elevacion-lateral-en-prono-t-mancuernas-banco'],
      ],
      'VOL-V': [['bici-z2-z3-prog', 'bici-z2-sin-z3-en-este-bloque']],
    };
    for (const rec of Object.values(data.days)) {
      for (const [from, to] of porSesion[rec.sessionId] || []) {
        if (!rec.entries[from]) continue;
        rec.entries[to] = (rec.entries[to] || []).concat(rec.entries[from]);
        delete rec.entries[from];
      }
    }
    ensureKnee(data);
  },

  // v4 -> v5: el test de fuerza lleva una carga por pierna. La carga única de antes valía
  // para las dos.
  5(data) {
    for (const t of Object.values((data.knee && data.knee.tests) || {})) {
      if (t.load === undefined) continue;
      t.loadD = t.load;
      t.loadI = t.load;
      delete t.load;
    }
  },
};

function migrate(data) {
  for (let v = (data.v || 1) + 1; v <= VERSION; v++) {
    if (MIGRATIONS[v]) MIGRATIONS[v](data);
  }
  data.v = VERSION;
  ensureKnee(data);
  return data;
}

/* Arranca leyendo localStorage y, si está vacío, recupera del espejo IDB. */
async function init() {
  try {
    cache = JSON.parse(localStorage.getItem(KEY)) || null;
  } catch { cache = null; }
  if (!cache) {
    try {
      const backup = await idbGet();
      if (backup) {
        cache = backup;
        localStorage.setItem(KEY, JSON.stringify(cache));
      }
    } catch { /* IDB no disponible: seguimos solo con localStorage */ }
  }
  if (!cache) cache = empty();
  const before = cache.v || 1;
  cache = migrate(cache);
  if (cache.v !== before) persist();
  sincronizarBascula();
  return cache;
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn('localStorage lleno o bloqueado', e);
  }
  idbPut(cache).catch(() => { /* el espejo es best-effort */ });
}

const all = () => cache;

function day(dateStr) {
  if (!cache.days[dateStr]) cache.days[dateStr] = { sessionId: null, notes: '', entries: {} };
  return cache.days[dateStr];
}

function setSession(dateStr, sessionId) {
  day(dateStr).sessionId = sessionId;
  persist();
}

function sets(dateStr, exId) {
  return (cache.days[dateStr] && cache.days[dateStr].entries[exId]) || [];
}

function saveSets(dateStr, exId, list) {
  const d = day(dateStr);
  if (list.length) d.entries[exId] = list;
  else delete d.entries[exId];
  persist();
}

function setNotes(dateStr, text) {
  day(dateStr).notes = text;
  persist();
}

/* Última sesión registrada de un ejercicio antes de `beforeDate`, para tener
   referencia de carga a la hora de progresar. */
function lastPerformance(exId, beforeDate) {
  const dates = Object.keys(cache.days).filter((d) => d < beforeDate).sort().reverse();
  for (const d of dates) {
    const list = cache.days[d].entries[exId];
    if (list && list.length) return { date: d, sets: list };
  }
  return null;
}

/* Registro de rodilla (garantiza las secciones). */
const knee = () => ensureKnee(cache);

/* Escribe un campo del registro de rodilla y persiste. `value === undefined` borra
   el campo (y la clave si se queda sin campos). */
function setKnee(section, key, field, value) {
  if (!KNEE_SECCIONES.includes(section)) throw new Error(`Sección de rodilla desconocida: ${section}`);
  const sec = knee()[section];
  if (value === undefined) {
    if (sec[key]) {
      delete sec[key][field];
      if (!Object.keys(sec[key]).length) delete sec[key];
    }
  } else {
    if (!sec[key]) sec[key] = {};
    sec[key][field] = value;
  }
  persist();
}

/* Semanas sin viernes: `sinViernes` = números de las semanas del plan de volumen en las que no
   se entrena el viernes (interruptor de Plan › semana; ver «Semana sin viernes» en js/plan.js).
   No existe hasta que se activa una semana. */
const semanasSinViernes = () => ((cache && Array.isArray(cache.sinViernes)) ? cache.sinViernes : []);

function setSinViernes(n, on) {
  const resto = semanasSinViernes().filter((x) => x !== n);
  cache.sinViernes = on ? [...resto, n].sort((a, b) => a - b) : resto;
  persist();
}

/* Cambios desde Hoy ---------------------------------------------------------------------
   Campos opcionales (ausentes = sin cambios), así que no hace falta migración:
   - `movidos` { 'S5': { S: 'D' } }: lo de un día de la semana se hace otro día (js/plan.js,
     sesionesDe). Un día que recibe no puede moverse a su vez.
   - `extras` { id: { name, target } }: ejercicios creados en la app (id «extra-…»).
   - `days[fecha].added` [{ id, sets, reps, rir, plan? }]: ejercicios añadidos a ese día. */
const movidos = () => ((cache && cache.movidos && typeof cache.movidos === 'object') ? cache.movidos : {});

/* Mueve lo del día `de` al día `a` en la semana n (a = null deshace). */
function setMovido(n, de, a) {
  const m = { ...movidos() };
  const sem = { ...(m[`S${n}`] || {}) };
  if (a) sem[de] = a; else delete sem[de];
  if (Object.keys(sem).length) m[`S${n}`] = sem; else delete m[`S${n}`];
  if (Object.keys(m).length) cache.movidos = m; else delete cache.movidos;
  persist();
}

const extras = () => ((cache && cache.extras && typeof cache.extras === 'object') ? cache.extras : {});

/* Crea (o reutiliza, si ya existe con ese nombre) un ejercicio propio. Devuelve su id. */
function crearExtra(name, target) {
  const nombre = String(name || '').trim();
  if (!nombre) throw new Error('Falta el nombre');
  const ya = Object.entries(extras()).find(([, e]) => e.name.toLowerCase() === nombre.toLowerCase());
  if (ya) return ya[0];
  const id = `extra-${PLAN.slug(nombre)}`;
  cache.extras = { ...extras(), [id]: { name: nombre, target: target || 'Otro' } };
  persist();
  return id;
}

const anadidos = (dateStr) => ((cache.days[dateStr] && cache.days[dateStr].added) || []);

/* Añade (o sustituye, si ya estaba) un ejercicio a ese día. */
function anadir(dateStr, item) {
  const d = day(dateStr);
  d.added = [...(d.added || []).filter((a) => a.id !== item.id), item];
  persist();
}

/* Quita un ejercicio añadido y sus series de ese día. */
function quitarAnadido(dateStr, exId) {
  const d = day(dateStr);
  d.added = (d.added || []).filter((a) => a.id !== exId);
  if (!d.added.length) delete d.added;
  delete d.entries[exId];
  persist();
}

/* Ejercicios movidos de día y renombrados desde Hoy (decisiones 131-132) ------------------
   Campos opcionales, sin migración:
   - `ejMovidos` [{ id, de, a }]: el ejercicio del plan de la fecha `de` se hace la fecha `a`
     (misma semana); sus series y ajustes van con él. `id` es el del plan (el de antes de
     cualquier renombrado), que no cambia. Los añadidos se mueven sin esto: pasan
     de `added` de un día al del otro.
   - `renombres` { idRaiz: [{ desde, id, nombre }] }: desde esa fecha (incluida), el ejercicio
     `idRaiz` se registra como `id` (uno nuevo en `extras`, con `de: idRaiz`, o uno que ya
     existía con ese nombre). Lo apuntado antes se queda con el nombre y el id de antes. */
const ejMovidos = () => ((cache && Array.isArray(cache.ejMovidos)) ? cache.ejMovidos : []);
const renombres = () => ((cache && cache.renombres && typeof cache.renombres === 'object') ? cache.renombres : {});

/* Pasa las series y los ajustes de `idDe` en la fecha `de` a `idA` en la fecha `a`. */
function pasarSeries(de, idDe, a, idA) {
  const o = cache.days[de];
  if (!o) return;
  if (o.entries && o.entries[idDe]) {
    const lista = o.entries[idDe];
    delete o.entries[idDe];
    if (lista.length) {
      const d = day(a);
      d.entries[idA] = [...(d.entries[idA] || []), ...lista];
    }
  }
  if (o.ajustes && o.ajustes[idDe]) {
    const aj = o.ajustes[idDe];
    delete o.ajustes[idDe];
    if (!Object.keys(o.ajustes).length) delete o.ajustes;
    const d = day(a);
    d.ajustes = { ...(d.ajustes || {}), [idA]: { ...aj, ...((d.ajustes || {})[idA] || {}) } };
  }
}

/* Mueve un ejercicio (y sus series) de la fecha `de` a la fecha `a`. `raiz` = su id en el plan
   (o con el que se añadió), que no cambia al renombrarlo; `id` = con el que se ve y se apunta.
   `anadido`: era un ejercicio añadido ese día (se mueve su entrada de `added`). Mover de vuelta
   a su día deshace el cambio. */
function moverEjercicio({ raiz, id, de, a, anadido }) {
  raiz = raiz || id;
  if (!id || !de || !a || de === a) return;
  pasarSeries(de, id, a, id);
  const destino = day(a);
  if (destino.removed) {   // si ese día se había quitado, vuelve
    destino.removed = destino.removed.filter((x) => x !== id && x !== raiz);
    if (!destino.removed.length) delete destino.removed;
  }
  if (anadido) {
    const o = day(de);
    const item = (o.added || []).find((x) => x.id === raiz);
    o.added = (o.added || []).filter((x) => x.id !== raiz);
    if (!o.added.length) delete o.added;
    if (item) destino.added = [...(destino.added || []).filter((x) => x.id !== raiz), item];
  } else {
    let lista = ejMovidos();
    const previo = lista.find((m) => m.id === raiz && m.a === de);
    if (previo) {
      lista = lista.filter((m) => m !== previo);
      if (previo.de !== a) lista = [...lista, { id: raiz, de: previo.de, a }];
    } else {
      lista = [...lista.filter((m) => !(m.id === raiz && m.de === de)), { id: raiz, de, a }];
    }
    if (lista.length) cache.ejMovidos = lista; else delete cache.ejMovidos;
  }
  persist();
}

/* Renombra desde la fecha `desde` el ejercicio que ese día se ve como `actual` (su raíz es
   `raiz`, el id del plan o del ejercicio creado). `idExistente`: el id de un ejercicio que ya
   existía con ese nombre (se registra como él); si no, se crea uno nuevo. Las series de
   `actual` de esa fecha en adelante pasan al nuevo. Devuelve el id nuevo. */
function renombrar({ raiz, actual, nombre, target, desde, idExistente }) {
  const limpio = String(nombre || '').trim();
  if (!limpio) throw new Error('Falta el nombre');
  let id = idExistente;
  if (!id) {
    id = `extra-${PLAN.slug(limpio)}`;
    for (let i = 2; extras()[id] && extras()[id].name.toLowerCase() !== limpio.toLowerCase(); i++) id = `extra-${PLAN.slug(limpio)}-${i}`;
    if (!extras()[id]) cache.extras = { ...extras(), [id]: { name: limpio, target: target || 'Otro', de: raiz } };
  }
  if (id === actual) return id;
  const r = { ...renombres() };
  const lista = (r[raiz] || []).filter((x) => x.desde !== desde);
  const antes = lista.filter((x) => x.desde < desde);
  // Volver al nombre original sin un renombrado anterior que deshacer: basta con quitar el de ese día.
  if (id !== raiz || antes.length) lista.push({ desde, id, nombre: limpio });
  lista.sort((x, y) => (x.desde < y.desde ? -1 : 1));
  if (lista.length) r[raiz] = lista; else delete r[raiz];
  if (Object.keys(r).length) cache.renombres = r; else delete cache.renombres;
  for (const f of Object.keys(cache.days).filter((x) => x >= desde)) {
    pasarSeries(f, actual, f, id);
    const d = cache.days[f];
    if (d.removed) d.removed = d.removed.map((x) => (x === actual ? id : x));
  }
  persist();
  return id;
}

/* Configuración de ejercicios (Plan › Ejercicios, js/ejercicios.js) ------------------------
   Campos opcionales, sin migración:
   - `ejercicios` { id: config }: lo que el usuario ha ajustado de cada ejercicio;
   - `days[fecha].ajustes` { id: { nombre: valor } }: posición de la máquina y profundidad
     apuntadas ese día (en Hoy salen con el último valor);
   - `days[fecha].removed` [id]: ejercicios del plan quitados ese día desde Hoy. */
const ejercicios = () => ((cache && cache.ejercicios && typeof cache.ejercicios === 'object') ? cache.ejercicios : {});

function setEjercicio(id, config) {
  const e = { ...ejercicios() };
  if (config) e[id] = config; else delete e[id];
  if (Object.keys(e).length) cache.ejercicios = e; else delete cache.ejercicios;
  persist();
}

function setAjuste(dateStr, exId, nombre, valor) {
  const d = day(dateStr);
  const a = { ...(d.ajustes || {}) };
  const ex = { ...(a[exId] || {}) };
  if (valor === '' || valor == null) delete ex[nombre]; else ex[nombre] = String(valor);
  if (Object.keys(ex).length) a[exId] = ex; else delete a[exId];
  if (Object.keys(a).length) d.ajustes = a; else delete d.ajustes;
  persist();
}

const quitados = (dateStr) => ((cache.days[dateStr] && cache.days[dateStr].removed) || []);

/* Quita un ejercicio del plan de ese día (y sus series). */
function quitarDelDia(dateStr, exId) {
  const d = day(dateStr);
  d.removed = [...new Set([...(d.removed || []), exId])];
  delete d.entries[exId];
  persist();
}

function devolverAlDia(dateStr, exId) {
  const d = day(dateStr);
  d.removed = (d.removed || []).filter((x) => x !== exId);
  if (!d.removed.length) delete d.removed;
  persist();
}

/* Peso corporal ------------------------------------------------------------------------
   La app Báscula (victor-rueda02.github.io/bascula/) guarda sus pesajes en el localStorage
   del mismo origen, clave BASCULA_KEY = [{ t: ISO, kg }]. Si esta app se abre en el mismo
   navegador, se leen solos; si no (en iPhone cada app de la pantalla de inicio y Bluefy
   tienen su propio almacenamiento), se importa la copia de seguridad de la báscula.
   Aquí se guarda una copia por día (el primer pesaje) para que no dependa de la otra app. */
const BASCULA_KEY = 'bascula.history.v1';

const pesos = () => ((cache && cache.peso && typeof cache.peso === 'object') ? cache.peso : {});

/* Mezcla { fecha: kg } en el registro (lo nuevo manda). Devuelve cuántos días cambian. */
function mezclarPesos(nuevos) {
  const actual = { ...pesos() };
  let n = 0;
  for (const [f, kg] of Object.entries(nuevos || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || typeof kg !== 'number' || !(kg > 0)) continue;
    if (actual[f] !== kg) { actual[f] = kg; n++; }
  }
  if (n) { cache.peso = actual; persist(); }
  return n;
}

/* Lee la báscula del mismo navegador, si la hay. Devuelve los días nuevos o cambiados. */
function sincronizarBascula() {
  if (typeof ProgresoCalc === 'undefined') return 0;
  let reg = null;
  try { reg = JSON.parse(localStorage.getItem(BASCULA_KEY)); } catch { reg = null; }
  return Array.isArray(reg) ? mezclarPesos(ProgresoCalc.pesosDiarios(reg)) : 0;
}

/* Importa la copia de seguridad de la báscula: el JSON de «Copia de seguridad»
   ({ formato: 'bascula-ilteco', registros: [{ t, kg }] }) o directamente la lista.
   Lanza si el texto no lo es. Devuelve { dias, cambiados }. */
function importarBascula(texto) {
  const d = typeof texto === 'string' ? JSON.parse(texto) : texto;
  const reg = Array.isArray(d) ? d : (d && (d.registros || d.entries));
  if (!Array.isArray(reg)) throw new Error('No es una copia de la báscula');
  const diarios = ProgresoCalc.pesosDiarios(reg);
  const dias = Object.keys(diarios).length;
  if (!dias) throw new Error('La copia no tiene pesajes');
  return { dias, cambiados: mezclarPesos(diarios) };
}

function importAll(data) {
  if (!data || typeof data !== 'object' || !data.days) throw new Error('Formato no válido');
  const previos = pesos();
  cache = migrate(data);   // una copia antigua puede venir de antes de un renombrado
  // Una copia antigua puede no traer los pesos de la báscula: se conservan los de aquí.
  cache.peso = { ...previos, ...((cache.peso && typeof cache.peso === 'object') ? cache.peso : {}) };
  if (!Object.keys(cache.peso).length) delete cache.peso;
  persist();
  sincronizarBascula();
}

const Store = {
  init, all, day, setSession, sets, saveSets, setNotes, lastPerformance, importAll,
  knee, setKnee, semanasSinViernes, setSinViernes,
  pesos, sincronizarBascula, importarBascula,
  movidos, setMovido, extras, crearExtra, anadidos, anadir, quitarAnadido,
  ejercicios, setEjercicio, setAjuste, quitados, quitarDelDia, devolverAlDia,
  ejMovidos, renombres, moverEjercicio, renombrar,
};

// El plan lee de aquí qué semanas van sin viernes y los cambios hechos desde Hoy.
if (typeof PLAN !== 'undefined') {
  PLAN.setFuenteSinViernes(semanasSinViernes);
  PLAN.setFuenteCambios(() => ({ movidos: movidos(), extras: extras(), ejMovidos: ejMovidos(), renombres: renombres() }));
}
