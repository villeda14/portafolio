import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  accionesDisponibles, aplicarAutorizacion, diferencial, montoOrden, nuevoMontoContractual, recalcular,
  siguienteCodigo, transicionar, validarEnvio, type Calculo, type Contrato, type Linea, type Orden,
} from '../src/demos/orden-cambio/model';

const base: Calculo = { cantidad: 10, costoU: 100, costoT: 1000, indPct: 10, indMonto: 100, precioU: 110, precioT: 1100 };

test('la calculadora parte del costo unitario hacia adelante', () => {
  const r = recalcular('COSTO_U', { ...base, costoU: 200 });
  assert.equal(r.costoT, 2000);
  assert.equal(r.indMonto, 200);
  assert.equal(r.precioT, 2200);
  assert.equal(r.precioU, 220);
});

test('la calculadora parte del precio hacia atrás', () => {
  const r = recalcular('PRECIO_U', { ...base, precioU: 220 });
  assert.equal(r.precioT, 2200);
  assert.equal(r.costoT, 2000);
  assert.equal(r.costoU, 200);
  assert.equal(r.indMonto, 200);
});

test('al cambiar el monto de indirectos se recalcula el porcentaje', () => {
  const r = recalcular('IND_M', { ...base, indMonto: 250 });
  assert.equal(r.indPct, 25);
  assert.equal(r.precioT, 1250);
});

test('la cantidad cero se corrige a 1 (como en la app real)', () => {
  assert.equal(recalcular('CANTIDAD', { ...base, cantidad: 0 }).cantidad, 1);
});

const linea = (over: Partial<Linea> = {}): Linea => ({
  id: 'a', renglon: '1', codigo: '1.1', descripcion: 'x', unidad: 'm2', cantidad: 10, costoUnitario: 100, indirectoPct: 10, ...over,
});

test('el diferencial es propuesto menos autorizado; las líneas nuevas cuentan completas', () => {
  const existente = linea({ cantidad: 12, autorizado: { cantidad: 10, precioUnitario: 110 } });
  assert.equal(diferencial(existente), 12 * 110 - 10 * 110);
  assert.equal(diferencial(linea()), 1100);
  assert.equal(montoOrden([existente, linea()]), 220 + 1100);
});

const contrato: Contrato = { id: 'c', nombre: 'n', proyecto: 'p', moneda: 'GTQ', montoOriginal: 1000, montoPrevias: 200 };

test('nuevo monto contractual = original + previas + esta orden', () => {
  assert.equal(nuevoMontoContractual(contrato, [linea()]), 1000 + 200 + 1100);
});

const orden = (over: Partial<Orden> = {}): Orden => ({
  contratoId: 'c', titulo: 'T', descripcion: 'D', responsable: 'R', impacto: 'ninguno', dias: 0, lineas: [linea()], estado: 'borrador', historial: [], ...over,
});

test('no se puede iniciar una orden incompleta', () => {
  const { errores } = transicionar(orden({ titulo: '', lineas: [] }), 'iniciar', '');
  assert.ok(errores.length >= 2);
  assert.ok(validarEnvio(orden({ impacto: 'aumenta', dias: 0 })).some((e) => /días/.test(e)));
});

test('el flujo completo: borrador → pendiente → visto bueno → autorizado', () => {
  let o = orden();
  for (const a of ['iniciar', 'avanzar', 'aceptar'] as const) {
    const r = transicionar(o, a, '');
    assert.deepEqual(r.errores, []);
    o = r.orden;
  }
  assert.equal(o.estado, 'autorizado');
  assert.equal(o.historial.length, 3);
  assert.deepEqual(accionesDisponibles(o.estado), []);
});

test('rechazar exige comentario y no se puede saltar pasos', () => {
  const p = transicionar(orden(), 'iniciar', '').orden;
  assert.ok(transicionar(p, 'rechazar', '').errores.length);
  assert.equal(transicionar(p, 'rechazar', 'falta sustento').orden.estado, 'rechazado');
  assert.ok(transicionar(p, 'aceptar', '').errores.length);
});

test('al autorizar, el monto pasa a las órdenes previas del contrato', () => {
  assert.equal(aplicarAutorizacion(contrato, orden()).montoPrevias, 200 + 1100);
});

test('siguiente código libre dentro de un renglón', () => {
  assert.equal(siguienteCodigo('2', ['2.1', '2.2', '3.1']), '2.3');
  assert.equal(siguienteCodigo('4', []), '4.1');
});
