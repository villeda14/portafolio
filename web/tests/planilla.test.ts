import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CENTROS, EMPLEADOS } from '../src/demos/planilla/data';
import {
  CONSTANTES, autorizar, calcular, calcularEmpleado, calcularPlanilla, desactualizada, diasTranscurridos, firma,
  isrMensual, liquidoPorCC, pagar, planillaNueva, porcentaje, rechazar, resumir, solicitarVoBo, trasladar, validarVoBo,
  type Empleado, type Escenario,
} from '../src/demos/planilla/model';

const completo: Escenario = { diaActual: 30, proyectar: false };
const AHORA = '10:00:00';

const ana = (extra: Partial<Empleado> = {}): Empleado => ({
  id: 99, nombre: 'Prueba', puesto: 'x', cc: '4010013', salarioMensual: 9000, incentivo: 250,
  ausencias: 0, horasExtras: 0, horasPendientes: false, otrosDevengados: 0, otrosDescuentos: 0, ...extra,
});

test('con el periodo completo se paga el sueldo y la bonificación enteros', () => {
  const l = calcularEmpleado(ana(), CONSTANTES, completo);
  assert.equal(l.diasPagados, 30);
  assert.equal(l.sueldo, 9000);
  assert.equal(l.bonificaciones, 500); // 250 del decreto + 250 de incentivo
  assert.equal(l.igss, 434.7); // 4.83 % sobre 9000
  assert.equal(l.devengado, 9500);
});

test('las ausencias descuentan días y el IGSS no incluye bonificaciones', () => {
  const l = calcularEmpleado(ana({ ausencias: 3 }), CONSTANTES, completo);
  assert.equal(l.diasPagados, 27);
  assert.equal(l.sueldo, 8100);
  assert.equal(l.igss, round(8100 * 0.0483));
  assert.equal(l.bonificaciones, 450);
});

test('las horas extras se pagan con el factor 1.5 sobre la hora ordinaria', () => {
  const l = calcularEmpleado(ana({ horasExtras: 8 }), CONSTANTES, completo);
  // diario 300 → hora 37.5 → ×1.5 = 56.25 → ×8 = 450
  assert.equal(l.horasExtras, 450);
  assert.equal(l.igss, round((9000 + 450) * 0.0483));
});

test('calcular hasta hoy vs proyectar el periodo completo', () => {
  const hastaHoy = calcularEmpleado(ana(), CONSTANTES, { diaActual: 15, proyectar: false });
  const proyectado = calcularEmpleado(ana(), CONSTANTES, { diaActual: 15, proyectar: true });
  assert.equal(diasTranscurridos(CONSTANTES, { diaActual: 15, proyectar: false }), 15);
  assert.equal(diasTranscurridos(CONSTANTES, { diaActual: 15, proyectar: true }), 30);
  assert.equal(hastaHoy.sueldo, 4500);
  assert.equal(proyectado.sueldo, 9000);
});

test('un día fuera de rango se limita al periodo', () => {
  assert.equal(diasTranscurridos(CONSTANTES, { diaActual: 99, proyectar: false }), 30);
  assert.equal(diasTranscurridos(CONSTANTES, { diaActual: -4, proyectar: false }), 0);
  const l = calcularEmpleado(ana(), CONSTANTES, { diaActual: 0, proyectar: false });
  assert.equal(l.liquido, 0);
});

test('el ISR aplica el tramo del 5 % y luego el del 7 %', () => {
  assert.equal(isrMensual(0, 0, CONSTANTES), 0);
  const bajo = isrMensual(10000, 483, CONSTANTES); // anual ≈ 66 204
  assert.ok(bajo > 0 && bajo < 400);
  const alto = isrMensual(40000, 1932, CONSTANTES); // anual > 300 000
  const esperado = (300000 * 0.05 + (40000 * 12 - 1932 * 12 - 48000 - 300000) * 0.07) / 12;
  assert.equal(round(alto), round(esperado));
});

test('el resumen suma las líneas y los porcentajes son sobre el devengado', () => {
  const lineas = calcularPlanilla(EMPLEADOS(), CONSTANTES, completo);
  const r = resumir(lineas);
  assert.equal(r.devengado, round(r.sueldo + r.bonificaciones + r.horasExtras + r.otrosDevengados));
  assert.equal(r.liquido, round(r.devengado - r.igss - r.isr - r.otrosDescuentos));
  assert.equal(round(porcentaje(r.devengado, r.devengado)), 100);
  assert.equal(porcentaje(10, 0), 0);
  const porCC = liquidoPorCC(EMPLEADOS(), lineas);
  assert.equal(round(Object.values(porCC).reduce((a, b) => a + b, 0)), r.liquido);
  assert.deepEqual(Object.keys(porCC).sort(), CENTROS.map((c) => c.cc).sort());
});

/* ---------- flujo ---------- */

function calculada(emps = EMPLEADOS(), s: Escenario = completo) {
  const r = calcular(planillaNueva(), emps, CONSTANTES, s, AHORA);
  assert.ok(r.ok);
  return r.planilla;
}

test('calcular deja la planilla CALCULADA y se puede volver a calcular', () => {
  const p = calculada();
  assert.equal(p.estado, 'CALCULADA');
  assert.equal(p.calculada?.length, 12);
  const otra = calcular(p, EMPLEADOS(), CONSTANTES, completo, AHORA);
  assert.ok(otra.ok);
  assert.equal(otra.planilla.historial.length, 2);
});

test('si cambian los datos después de calcular, la planilla queda desactualizada', () => {
  const emps = EMPLEADOS();
  const p = calculada(emps);
  assert.equal(desactualizada(p, firma(emps, CONSTANTES, completo)), false);
  emps[0].horasExtras = 5;
  assert.equal(desactualizada(p, firma(emps, CONSTANTES, completo)), true);
  const r = solicitarVoBo(p, emps, CENTROS, CONSTANTES, completo, AHORA);
  assert.equal(r.ok, false);
  assert.match(r.errores[0], /sin calcular/);
});

test('cambiar un parámetro como el IGSS también desactualiza el cálculo', () => {
  const emps = EMPLEADOS();
  const p = calculada(emps);
  assert.equal(desactualizada(p, firma(emps, { ...CONSTANTES, igssPct: 5 }, completo)), true);
});

test('no se puede pedir el visto bueno sin calcular', () => {
  const r = solicitarVoBo(planillaNueva(), EMPLEADOS(), CENTROS, CONSTANTES, completo, AHORA);
  assert.equal(r.ok, false);
  assert.match(r.errores[0], /calcula/i);
});

test('horas extras pendientes bloquean la solicitud', () => {
  const emps = EMPLEADOS();
  emps[1].horasPendientes = true;
  const p = calculada(emps);
  const r = solicitarVoBo(p, emps, CENTROS, CONSTANTES, completo, AHORA);
  assert.equal(r.ok, false);
  assert.match(r.errores.join('|'), /horas extras pendientes/);
});

test('un líquido negativo bloquea la solicitud y nombra al empleado', () => {
  const emps = EMPLEADOS();
  emps[5].otrosDescuentos = 99999;
  const p = calculada(emps);
  const errores = validarVoBo(p, emps, CENTROS, CONSTANTES, completo);
  assert.equal(errores.length, 1);
  assert.match(errores[0], new RegExp(emps[5].nombre));
});

test('un centro de costo sin autorizador activo bloquea la solicitud', () => {
  const emps = EMPLEADOS();
  const ccs = CENTROS.map((c) => ({ ...c }));
  ccs[2].activo = false;
  const p = calculada(emps);
  const r = solicitarVoBo(p, emps, ccs, CONSTANTES, completo, AHORA);
  assert.equal(r.ok, false);
  assert.match(r.errores[0], new RegExp(ccs[2].cc));
});

test('el flujo completo: calcular → VoBo → autorizar cada centro → trasladar → pagar', () => {
  const emps = EMPLEADOS();
  let p = calculada(emps);
  const s = solicitarVoBo(p, emps, CENTROS, CONSTANTES, completo, AHORA);
  assert.ok(s.ok, s.errores.join(' '));
  p = s.planilla;
  assert.equal(p.estado, 'SOLICITAR AUTORIZACION');
  assert.equal(p.autorizaciones.length, CENTROS.length);

  for (const [i, a] of p.autorizaciones.entries()) {
    const r = autorizar(p, a.cc, AHORA);
    assert.ok(r.ok);
    p = r.planilla;
    assert.equal(p.estado, i === CENTROS.length - 1 ? 'AUTORIZADA' : 'SOLICITAR AUTORIZACION');
  }
  assert.equal(pagar(p, AHORA).ok, false, 'no se paga sin trasladar');
  p = trasladar(p, AHORA).planilla;
  assert.equal(p.estado, 'TRASLADADA X FINANCIERO');
  p = pagar(p, AHORA).planilla;
  assert.equal(p.estado, 'PAGADA');
  assert.equal(calcular(p, emps, CONSTANTES, completo, AHORA).ok, false, 'una planilla pagada ya no se recalcula');
  assert.deepEqual(p.historial.map((h) => h.estado).slice(-2), ['TRASLADADA X FINANCIERO', 'PAGADA']);
});

test('no se autoriza dos veces el mismo centro de costo', () => {
  const emps = EMPLEADOS();
  let p = solicitarVoBo(calculada(emps), emps, CENTROS, CONSTANTES, completo, AHORA).planilla;
  const cc = p.autorizaciones[0].cc;
  p = autorizar(p, cc, AHORA).planilla;
  assert.equal(autorizar(p, cc, AHORA).ok, false);
});

test('rechazar exige comentario, borra el cálculo y permite volver a calcular', () => {
  const emps = EMPLEADOS();
  let p = solicitarVoBo(calculada(emps), emps, CENTROS, CONSTANTES, completo, AHORA).planilla;
  assert.equal(rechazar(p, '4010021', '   ', AHORA).ok, false);
  const r = rechazar(p, '4010021', 'Revisar horas extras de Tecnología', AHORA);
  assert.ok(r.ok);
  p = r.planilla;
  assert.equal(p.estado, 'RECHAZADA');
  assert.equal(p.calculada, null);
  assert.equal(p.historial.at(-1)?.comentario, 'Revisar horas extras de Tecnología');
  const otra = calcular(p, emps, CONSTANTES, completo, AHORA);
  assert.ok(otra.ok);
  assert.equal(otra.planilla.estado, 'CALCULADA');
});

function round(n: number): number { return Math.round((n + Number.EPSILON) * 100) / 100; }
