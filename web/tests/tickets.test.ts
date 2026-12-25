import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ticketsIniciales } from '../src/demos/tickets/data';
import {
  LIMITE_SIN_CONFIRMAR, YO_IT, YO_SOLICITANTE, accionesDe, atender, cancelar, confirmar, contar, crear, duracion, filtrarPestana,
  finalizar, hace, noConforme, promedioSolucion, reasignar, seguimiento, siguienteId, sinConfirmar,
  type DatosNuevo, type Ticket,
} from '../src/demos/tickets/model';

const AHORA = Date.now();
const nuevo = (extra: Partial<DatosNuevo> = {}): DatosNuevo => ({ asunto: 'No abre el sistema', descripcion: 'Aparece una pantalla en blanco al entrar.', categoria: 'Software', adjuntos: [], ...extra });
const sembrar = (): Ticket[] => ticketsIniciales();

test('cada rol ve las pestañas y los tickets que le corresponden', () => {
  const t = sembrar();
  assert.deepEqual(filtrarPestana(t, 'solicitante', 'sin-confirmar', YO_SOLICITANTE, false).map((x) => x.id), [2041]);
  assert.deepEqual(filtrarPestana(t, 'solicitante', 'gestion', YO_SOLICITANTE, false).map((x) => x.id).sort(), [2042, 2043]);
  assert.deepEqual(filtrarPestana(t, 'solicitante', 'cerrados', YO_SOLICITANTE, false).map((x) => x.id), [2047]);
  // soporte: sólo lo asignado a Pablo; la cola va por orden de llegada (el más viejo primero)
  assert.deepEqual(filtrarPestana(t, 'it', 'por-atender', YO_IT, false).map((x) => x.id), [2048, 2044]);
  assert.deepEqual(filtrarPestana(t, 'it', 'atencion', YO_IT, false).map((x) => x.id).sort(), [2042, 2045]);
  // el supervisor ve todo
  assert.equal(contar(t, 'it', 'por-atender', YO_IT, true), 3);
});

test('las opciones de los tres puntos cambian con el rol y el estado', () => {
  const [finalizado, atencion, nuevoT] = [sembrar()[0], sembrar()[1], sembrar()[2]];
  assert.deepEqual(accionesDe(finalizado, 'solicitante'), ['ver', 'conforme', 'no-conforme']);
  assert.deepEqual(accionesDe(nuevoT, 'solicitante'), ['ver', 'cancelar']);
  assert.deepEqual(accionesDe(atencion, 'solicitante'), ['ver']);
  assert.deepEqual(accionesDe(nuevoT, 'it'), ['ver', 'atender', 'reasignar']);
  assert.deepEqual(accionesDe(atencion, 'it'), ['ver', 'seguimiento', 'finalizar', 'reasignar']);
  assert.deepEqual(accionesDe(finalizado, 'it'), ['ver']);
});

test('crear valida asunto, descripción y categoría', () => {
  const t = sembrar();
  const r = crear(t, nuevo({ asunto: 'abc', descripcion: 'corto' }), YO_SOLICITANTE, AHORA, 2049, YO_IT);
  assert.equal(r.ok, false);
  assert.equal(r.errores.length, 2);
  const buena = crear(t, nuevo(), YO_SOLICITANTE, AHORA, 2049, YO_IT);
  assert.ok(buena.ok);
  assert.equal(buena.ticket?.estado, 'nuevo');
  assert.equal(buena.tickets.length, t.length + 1);
});

test('el servidor impide abrir otro ticket con demasiados sin confirmar', () => {
  let t = sembrar();
  assert.equal(sinConfirmar(t, YO_SOLICITANTE), 1);
  // llevar a LIMITE tickets sin confirmar
  for (let i = 0; i < LIMITE_SIN_CONFIRMAR - 1; i++) {
    const c = crear(t, nuevo(), YO_SOLICITANTE, AHORA, siguienteId(t), YO_IT);
    t = atender(c.tickets, c.ticket!.id, 'Remota', AHORA).tickets;
    t = finalizar(t, c.ticket!.id, { tipoCierre: 'Solucionado', solucion: 'Se resolvió el problema reportado.' }, AHORA).tickets;
  }
  assert.equal(sinConfirmar(t, YO_SOLICITANTE), LIMITE_SIN_CONFIRMAR);
  const r = crear(t, nuevo(), YO_SOLICITANTE, AHORA, siguienteId(t), YO_IT);
  assert.equal(r.ok, false);
  assert.match(r.errores[0], /sin confirmar/);
  // confirmar uno libera el cupo
  const libre = confirmar(t, 2041, 5, YO_SOLICITANTE).tickets;
  assert.ok(crear(libre, nuevo(), YO_SOLICITANTE, AHORA, siguienteId(libre), YO_IT).ok);
});

test('atender exige un tipo válido y un ticket por atender', () => {
  const t = sembrar();
  assert.equal(atender(t, 2044, 'Por señales de humo', AHORA).ok, false);
  assert.equal(atender(t, 2045, 'Remota', AHORA).ok, false, '2045 ya está en atención');
  const r = atender(t, 2044, 'Remota', AHORA);
  assert.ok(r.ok);
  assert.equal(r.ticket?.estado, 'atencion');
  assert.equal(r.ticket?.atendido, AHORA);
});

test('los seguimientos se validan y sólo existen en tickets en atención', () => {
  const t = sembrar();
  assert.equal(seguimiento(t, 2044, { tipo: 'publico', mensaje: 'Revisando el equipo', minutos: 5 }, YO_IT, AHORA, 9).ok, false);
  assert.equal(seguimiento(t, 2045, { tipo: 'publico', mensaje: 'hi', minutos: 5 }, YO_IT, AHORA, 9).ok, false);
  assert.equal(seguimiento(t, 2045, { tipo: 'publico', mensaje: 'Revisando el reporte', minutos: -1 }, YO_IT, AHORA, 9).ok, false);
  const r = seguimiento(t, 2045, { tipo: 'tecnico', mensaje: 'Falta un índice en la consulta', minutos: 20 }, YO_IT, AHORA, 9);
  assert.ok(r.ok);
  assert.equal(r.ticket?.seguimientos.at(-1)?.tipo, 'tecnico');
});

test('finalizar pide tipo de cierre y una solución real', () => {
  const t = sembrar();
  assert.equal(finalizar(t, 2045, { tipoCierre: 'Solucionado', solucion: 'ok' }, AHORA).ok, false);
  assert.equal(finalizar(t, 2045, { tipoCierre: 'Magia', solucion: 'Se corrigió la consulta lenta.' }, AHORA).ok, false);
  assert.equal(finalizar(t, 2044, { tipoCierre: 'Solucionado', solucion: 'Se corrigió la consulta lenta.' }, AHORA).ok, false);
  const r = finalizar(t, 2045, { tipoCierre: 'Solucionado', solucion: 'Se corrigió la consulta lenta.' }, AHORA);
  assert.ok(r.ok);
  assert.equal(r.ticket?.estado, 'finalizado');
});

test('"Estoy conforme" sólo para el dueño y con estrellas entre 1 y 5', () => {
  const t = sembrar();
  assert.equal(confirmar(t, 2041, 5, 'Otra Persona').ok, false);
  assert.equal(confirmar(t, 2041, 0, YO_SOLICITANTE).ok, false);
  assert.equal(confirmar(t, 2041, 6, YO_SOLICITANTE).ok, false);
  assert.equal(confirmar(t, 2041, 3.5, YO_SOLICITANTE).ok, false);
  assert.equal(confirmar(t, 2042, 5, YO_SOLICITANTE).ok, false, 'aún no finalizado');
  const r = confirmar(t, 2041, 4, YO_SOLICITANTE);
  assert.ok(r.ok);
  assert.deepEqual([r.ticket?.estado, r.ticket?.estrellas], ['cerrado', 4]);
});

test('"No estoy conforme" cierra el original y abre uno nuevo relacionado', () => {
  const t = sembrar();
  assert.equal(noConforme(t, 2041, 'no', YO_SOLICITANTE, AHORA, 2049, YO_IT).ok, false);
  const r = noConforme(t, 2041, 'La impresora volvió a fallar después de una hora.', YO_SOLICITANTE, AHORA, 2049, YO_IT);
  assert.ok(r.ok);
  assert.equal(r.tickets.find((x) => x.id === 2041)?.estado, 'cerrado');
  assert.equal(r.ticket?.origen, 2041);
  assert.equal(r.ticket?.estado, 'nuevo');
  assert.match(r.ticket!.asunto, /#2041/);
});

test('una no conformidad se puede abrir aunque haya tickets sin confirmar', () => {
  let t = sembrar();
  for (let i = 0; i < LIMITE_SIN_CONFIRMAR - 1; i++) {
    const c = crear(t, nuevo(), YO_SOLICITANTE, AHORA, siguienteId(t), YO_IT);
    t = finalizar(atender(c.tickets, c.ticket!.id, 'Remota', AHORA).tickets, c.ticket!.id, { tipoCierre: 'Solucionado', solucion: 'Se resolvió el problema reportado.' }, AHORA).tickets;
  }
  assert.ok(noConforme(t, 2041, 'La impresora volvió a fallar después de una hora.', YO_SOLICITANTE, AHORA, siguienteId(t), YO_IT).ok);
});

test('cancelar: sólo el dueño y sólo antes de atender', () => {
  const t = sembrar();
  assert.equal(cancelar(t, 2043, 'Otra Persona').ok, false);
  assert.equal(cancelar(t, 2042, YO_SOLICITANTE).ok, false);
  assert.equal(cancelar(t, 2043, YO_SOLICITANTE).ticket?.estado, 'cancelado');
});

test('reasignar cambia de ingeniero y rechaza lo inválido', () => {
  const t = sembrar();
  assert.equal(reasignar(t, 2044, 'Pablo Sosa').ok, false);
  assert.equal(reasignar(t, 2044, 'Nadie').ok, false);
  assert.equal(reasignar(t, 2046, 'Víctor Girón').ok, false, 'un ticket cerrado no se reasigna');
  assert.equal(reasignar(t, 2044, 'Víctor Girón').ticket?.asignado, 'Víctor Girón');
});

test('formato de tiempos y promedio de solución', () => {
  assert.equal(hace(AHORA - 45000, AHORA), 'hace 45 s');
  assert.equal(hace(AHORA - 12 * 60000, AHORA), 'hace 12 min');
  assert.equal(hace(AHORA - (125 * 60000), AHORA), 'hace 2 h 5 min');
  assert.equal(hace(AHORA - 3 * 86400000, AHORA), 'hace 3 d');
  assert.equal(duracion(0.2), '< 1 min');
  assert.equal(duracion(90), '1 h 30 min');
  const p = promedioSolucion(sembrar());
  assert.ok(p !== null && p > 0);
  assert.equal(promedioSolucion([]), null);
});
