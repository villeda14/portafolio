import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generarFilas } from '../src/demos/grid-vistas/data';
import {
  TODAS, actualizarVista, alternarColumna, alternarOrden, aCSV, aplicarOpcion, consultar, eliminarVista, filtrar, guardarComo,
  moverColumna, normaliza, opcionesDeFila, ordenar, paginar, puedeMasivo, vistaModificada, vistasIniciales,
  type Fila,
} from '../src/demos/grid-vistas/model';

const filas = generarFilas();
const f = (extra: Partial<Fila>): Fila => ({ id: 1, fecha: '2026-11-01', proveedor: 'Alfa', descripcion: 'x', depto: 'Compras', monto: 10, estado: 'Pendiente', responsable: 'Ana', ...extra });

test('los datos ficticios son estables y completos', () => {
  assert.equal(filas.length, 48);
  assert.deepEqual(generarFilas().map((x) => x.id), filas.map((x) => x.id));
  assert.equal(JSON.stringify(generarFilas()), JSON.stringify(filas));
  assert.ok(new Set(filas.map((x) => x.estado)).size === 4, 'aparecen los 4 estados');
});

test('la búsqueda ignora acentos y mayúsculas y sólo mira columnas visibles', () => {
  assert.equal(normaliza('Tecnología'), 'tecnologia');
  const r = filtrar([f({ depto: 'Tecnología' }), f({ id: 2, depto: 'Compras' })], { busqueda: 'TECNOLOGIA', estado: '', columnas: TODAS });
  assert.equal(r.length, 1);
  const oculta = filtrar([f({ depto: 'Tecnología' })], { busqueda: 'tecnologia', estado: '', columnas: ['id', 'monto'] });
  assert.equal(oculta.length, 0);
});

test('el filtro por estado se combina con la búsqueda', () => {
  const r = filtrar(filas, { busqueda: '', estado: 'Pagada', columnas: TODAS });
  assert.ok(r.length > 0 && r.every((x) => x.estado === 'Pagada'));
  const aun = filtrar(filas, { busqueda: 'zzzz-no-existe', estado: 'Pagada', columnas: TODAS });
  assert.equal(aun.length, 0);
});

test('ordenar numéricos como números (no como texto) y es estable', () => {
  const r = ordenar([f({ id: 1, monto: 9 }), f({ id: 2, monto: 100 }), f({ id: 3, monto: 9 })], { col: 'monto', dir: 'asc' });
  assert.deepEqual(r.map((x) => x.id), [1, 3, 2]);
  const d = ordenar(r, { col: 'monto', dir: 'desc' });
  assert.deepEqual(d.map((x) => x.id), [2, 1, 3]);
  assert.deepEqual(ordenar(r, null).map((x) => x.id), [1, 3, 2]);
});

test('ordenar texto con acentos en orden español y fechas ISO', () => {
  const r = ordenar([f({ id: 1, proveedor: 'Zeta' }), f({ id: 2, proveedor: 'Álamo' }), f({ id: 3, proveedor: 'Beta' })], { col: 'proveedor', dir: 'asc' });
  assert.deepEqual(r.map((x) => x.proveedor), ['Álamo', 'Beta', 'Zeta']);
  const fe = ordenar([f({ id: 1, fecha: '2026-10-02' }), f({ id: 2, fecha: '2026-09-30' })], { col: 'fecha', dir: 'asc' });
  assert.deepEqual(fe.map((x) => x.id), [2, 1]);
});

test('clic en el encabezado: asc → desc → sin orden', () => {
  let o = alternarOrden(null, 'monto');
  assert.deepEqual(o, { col: 'monto', dir: 'asc' });
  o = alternarOrden(o, 'monto');
  assert.deepEqual(o, { col: 'monto', dir: 'desc' });
  assert.equal(alternarOrden(o, 'monto'), null);
  assert.deepEqual(alternarOrden(o, 'fecha'), { col: 'fecha', dir: 'asc' });
});

test('paginar limita la página al rango válido', () => {
  const xs = Array.from({ length: 23 }, (_, i) => i);
  assert.deepEqual(paginar(xs, 1, 10).items, xs.slice(0, 10));
  assert.equal(paginar(xs, 99, 10).pagina, 3);
  assert.equal(paginar(xs, 3, 10).items.length, 3);
  assert.equal(paginar(xs, -5, 10).pagina, 1);
  assert.equal(paginar([], 1, 10).paginas, 1);
});

test('ocultar columnas deja siempre al menos una y respeta el orden natural al volver', () => {
  assert.deepEqual(alternarColumna(['id'], 'id'), ['id']);
  let c = alternarColumna(TODAS, 'fecha');
  assert.ok(!c.includes('fecha'));
  c = alternarColumna(c, 'fecha');
  assert.deepEqual(c, TODAS);
  assert.deepEqual(moverColumna(['id', 'monto', 'estado'], 'estado', -1), ['id', 'estado', 'monto']);
  assert.deepEqual(moverColumna(['id', 'monto'], 'id', -1), ['id', 'monto'], 'no sale del borde');
});

test('las opciones de los tres puntos dependen del estado de la fila', () => {
  assert.deepEqual(opcionesDeFila(f({ estado: 'Pendiente' })), ['ver', 'aprobar', 'rechazar']);
  assert.deepEqual(opcionesDeFila(f({ estado: 'Aprobada' })), ['ver', 'pagar']);
  assert.deepEqual(opcionesDeFila(f({ estado: 'Pagada' })), ['ver']);
  assert.deepEqual(opcionesDeFila(f({ estado: 'Rechazada' })), ['ver']);
});

test('aplicar una opción cambia el estado sólo si corresponde', () => {
  assert.equal(aplicarOpcion(f({ estado: 'Pendiente' }), 'aprobar')?.estado, 'Aprobada');
  assert.equal(aplicarOpcion(f({ estado: 'Aprobada' }), 'pagar')?.estado, 'Pagada');
  assert.equal(aplicarOpcion(f({ estado: 'Pagada' }), 'aprobar'), null);
  assert.equal(aplicarOpcion(f({ estado: 'Pendiente' }), 'ver'), null);
});

test('la acción masiva exige que todas las seleccionadas la admitan', () => {
  const pend = [f({ id: 1 }), f({ id: 2 })];
  assert.equal(puedeMasivo(pend, 'aprobar'), true);
  assert.equal(puedeMasivo([...pend, f({ id: 3, estado: 'Pagada' })], 'aprobar'), false);
  assert.equal(puedeMasivo([], 'aprobar'), false);
});

test('el CSV escapa comas, comillas y saltos de línea, y respeta las columnas visibles', () => {
  const csv = aCSV([f({ proveedor: 'Alfa, S.A.', descripcion: 'Dijo "hola"\nmundo', monto: 1234.5 })], ['id', 'proveedor', 'descripcion', 'monto']);
  const [cab, ...resto] = csv.split('\r\n');
  assert.equal(cab, 'No.,Proveedor,Descripción,Monto');
  assert.equal(resto.join('\r\n'), '1,"Alfa, S.A.","Dijo ""hola""\nmundo",1234.50');
});

test('vistas: guardar como valida nombre vacío, repetido y largo', () => {
  const vs = vistasIniciales();
  const base = vs[0];
  assert.equal(guardarComo(vs, '   ', base, 'x').ok, false);
  assert.equal(guardarComo(vs, 'predeterminada', base, 'x').ok, false);
  assert.equal(guardarComo(vs, 'a'.repeat(41), base, 'x').ok, false);
  const ok = guardarComo(vs, 'Mi vista', { ...base, estado: 'Pagada' }, 'v1');
  assert.ok(ok.ok);
  assert.equal(ok.vistas.length, vs.length + 1);
  assert.equal(ok.vistas.at(-1)?.estado, 'Pagada');
  assert.equal(ok.vistas.at(-1)?.sistema, false);
});

test('vistas: las del sistema no se eliminan; las propias sí; actualizar conserva el nombre', () => {
  let vs = vistasIniciales();
  assert.equal(eliminarVista(vs, 'base').ok, false);
  vs = guardarComo(vs, 'Mi vista', vs[0], 'v1').vistas;
  vs = actualizarVista(vs, 'v1', { ...vs[0], busqueda: 'alfa', nombre: 'otro' });
  const v1 = vs.find((v) => v.id === 'v1')!;
  assert.equal(v1.nombre, 'Mi vista');
  assert.equal(v1.busqueda, 'alfa');
  assert.equal(eliminarVista(vs, 'v1').vistas.length, vs.length - 1);
  assert.equal(eliminarVista(vs, 'no-existe').ok, false);
});

test('se detecta cuando la pantalla ya no coincide con la vista guardada', () => {
  const [base] = vistasIniciales();
  assert.equal(vistaModificada(base, { ...base }), false);
  assert.equal(vistaModificada(base, { ...base, columnas: ['id'] }), true);
  assert.equal(vistaModificada(base, { ...base, orden: null }), true);
});

test('las vistas de ejemplo devuelven lo que prometen', () => {
  const [, pend, pagos] = vistasIniciales();
  const a = consultar(filas, pend);
  assert.ok(a.length > 0 && a.every((x) => x.estado === 'Pendiente'));
  assert.ok(a.every((x, i) => i === 0 || a[i - 1].monto >= x.monto), 'ordenada por monto descendente');
  const b = consultar(filas, pagos);
  assert.ok(b.every((x) => x.estado === 'Pagada'));
  assert.ok(b.every((x, i) => i === 0 || b[i - 1].fecha >= x.fecha), 'ordenada por fecha descendente');
});
