/**
 * Lógica de la demo "Planilla administrativa" (sin interfaz, sin DOM).
 * Recreación, con datos y reglas ficticias, del comportamiento de la aplicación real:
 * cálculo del periodo, proyección de días, validaciones previas y autorización por centro de costo.
 */
import { round2 } from '../shared';

export type Estado =
  | 'EN PROCESO' | 'CALCULADA' | 'SOLICITAR AUTORIZACION' | 'RECHAZADA' | 'AUTORIZADA' | 'TRASLADADA X FINANCIERO' | 'PAGADA';

export interface Empleado {
  id: number;
  nombre: string;
  puesto: string;
  /** Centro de costo al que se carga el sueldo. */
  cc: string;
  salarioMensual: number;
  /** Bonificación incentivo mensual (se suma a la del decreto). */
  incentivo: number;
  /** Días del periodo sin goce de sueldo. */
  ausencias: number;
  horasExtras: number;
  /** Hay horas extras sin aprobar: bloquea la solicitud de VoBo. */
  horasPendientes: boolean;
  otrosDevengados: number;
  otrosDescuentos: number;
}

/** Constantes que en el sistema real viven en tablas de parámetros (aquí, de ejemplo). */
export interface Constantes {
  diasPeriodo: number;
  igssPct: number;
  factorHorasExtras: number;
  horasTurno: number;
  bonifDecreto: number;
  /** ISR simplificado: porcentaje por tramos sobre la renta anual proyectada. */
  isrLimite: number;
  isrTramo1: number;
  isrTramo2: number;
  deduccionAnual: number;
}

export const CONSTANTES: Constantes = {
  diasPeriodo: 30, igssPct: 4.83, factorHorasExtras: 1.5, horasTurno: 8, bonifDecreto: 250,
  isrLimite: 300000, isrTramo1: 5, isrTramo2: 7, deduccionAnual: 48000,
};

/** Dónde estamos dentro del periodo y si se proyectan los días que faltan ("Proyectar y calcular"). */
export interface Escenario { diaActual: number; proyectar: boolean }

export interface Linea {
  empleadoId: number;
  diasPagados: number;
  sueldo: number;
  bonificaciones: number;
  horasExtras: number;
  otrosDevengados: number;
  devengado: number;
  igss: number;
  isr: number;
  otrosDescuentos: number;
  liquido: number;
}

/* ---------- cálculo ---------- */

/** Días del periodo que cuentan: todos si se proyecta; si no, hasta el día actual. */
export const diasTranscurridos = (c: Constantes, s: Escenario): number =>
  s.proyectar ? c.diasPeriodo : Math.min(Math.max(Math.trunc(s.diaActual) || 0, 0), c.diasPeriodo);

/** ISR de un mes completo con una regla simplificada de ejemplo (renta anual proyectada, dos tramos). */
export function isrMensual(baseMensual: number, igssMensual: number, c: Constantes): number {
  const anual = Math.max(0, baseMensual * 12 - igssMensual * 12 - c.deduccionAnual);
  const impuesto = anual <= c.isrLimite
    ? (anual * c.isrTramo1) / 100
    : (c.isrLimite * c.isrTramo1) / 100 + ((anual - c.isrLimite) * c.isrTramo2) / 100;
  return impuesto / 12;
}

export function calcularEmpleado(e: Empleado, c: Constantes, s: Escenario): Linea {
  const trans = diasTranscurridos(c, s);
  const ausencias = Math.min(Math.max(Math.trunc(e.ausencias) || 0, 0), trans);
  const diasPagados = trans - ausencias;
  const diario = e.salarioMensual / c.diasPeriodo;

  const sueldo = round2(diario * diasPagados);
  const horasExtras = round2((diario / c.horasTurno) * c.factorHorasExtras * Math.max(e.horasExtras || 0, 0));
  const bonificaciones = round2(((c.bonifDecreto + e.incentivo) / c.diasPeriodo) * diasPagados);
  const otrosDevengados = round2(Math.max(e.otrosDevengados || 0, 0));
  const devengado = round2(sueldo + horasExtras + bonificaciones + otrosDevengados);

  // El IGSS (como en el sistema real) se calcula sobre sueldo y horas extras, no sobre bonificaciones.
  const baseIgss = sueldo + horasExtras;
  const igss = round2((baseIgss * c.igssPct) / 100);

  // El ISR se estima sobre el mes completo proyectado y se prorratea a los días del periodo.
  const escala = trans > 0 ? c.diasPeriodo / trans : 0;
  const isr = round2(isrMensual(baseIgss * escala, igss * escala, c) * (trans / c.diasPeriodo));

  const otrosDescuentos = round2(Math.max(e.otrosDescuentos || 0, 0));
  const liquido = round2(devengado - igss - isr - otrosDescuentos);

  return { empleadoId: e.id, diasPagados, sueldo, bonificaciones, horasExtras, otrosDevengados, devengado, igss, isr, otrosDescuentos, liquido };
}

export const calcularPlanilla = (emps: Empleado[], c: Constantes, s: Escenario): Linea[] =>
  emps.map((e) => calcularEmpleado(e, c, s));

export interface Resumen {
  sueldo: number; bonificaciones: number; horasExtras: number; otrosDevengados: number; devengado: number;
  igss: number; isr: number; otrosDescuentos: number; liquido: number;
}

export function resumir(lineas: Linea[]): Resumen {
  const r: Resumen = { sueldo: 0, bonificaciones: 0, horasExtras: 0, otrosDevengados: 0, devengado: 0, igss: 0, isr: 0, otrosDescuentos: 0, liquido: 0 };
  for (const l of lineas) {
    r.sueldo += l.sueldo; r.bonificaciones += l.bonificaciones; r.horasExtras += l.horasExtras;
    r.otrosDevengados += l.otrosDevengados; r.devengado += l.devengado; r.igss += l.igss; r.isr += l.isr;
    r.otrosDescuentos += l.otrosDescuentos; r.liquido += l.liquido;
  }
  for (const k of Object.keys(r) as (keyof Resumen)[]) r[k] = round2(r[k]);
  return r;
}

/** Porcentaje de un rubro sobre el total devengado (la columna "%" del resumen de la planilla). */
export const porcentaje = (monto: number, devengado: number): number => (devengado > 0 ? (monto / devengado) * 100 : 0);

/** Líquido por centro de costo (para la gráfica). */
export function liquidoPorCC(emps: Empleado[], lineas: Linea[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of lineas) {
    const cc = emps.find((e) => e.id === l.empleadoId)?.cc ?? '?';
    out[cc] = round2((out[cc] ?? 0) + l.liquido);
  }
  return out;
}

/** Huella de los datos que intervienen en el cálculo: si cambia, la planilla calculada queda desactualizada. */
export function firma(emps: Empleado[], c: Constantes, s: Escenario): string {
  return JSON.stringify([c, diasTranscurridos(c, s), emps.map((e) => [e.id, e.cc, e.salarioMensual, e.incentivo, e.ausencias, e.horasExtras, e.otrosDevengados, e.otrosDescuentos])]);
}

/* ---------- flujo de la planilla ---------- */

export interface CentroCosto { cc: string; nombre: string; autorizador: string; activo: boolean }
export interface Autorizacion {
  cc: string;
  autorizador: string;
  estado: 'pendiente' | 'autorizado';
  fecha?: string;
}
export interface Evento { fecha: string; accion: string; estado: Estado; comentario?: string }

export interface Planilla {
  estado: Estado;
  /** Resultado guardado por el último "Calcular" (es lo que usa el resto del flujo). */
  calculada: Linea[] | null;
  firma: string | null;
  autorizaciones: Autorizacion[];
  historial: Evento[];
}

export interface Resultado { ok: boolean; errores: string[]; planilla: Planilla }

export const planillaNueva = (): Planilla => ({
  estado: 'EN PROCESO', calculada: null, firma: null, autorizaciones: [], historial: [],
});

/** Camino feliz de la planilla (la rechazada vuelve a calcularse). */
export const ESTADOS_FLUJO: Estado[] = ['EN PROCESO', 'CALCULADA', 'SOLICITAR AUTORIZACION', 'AUTORIZADA', 'TRASLADADA X FINANCIERO', 'PAGADA'];

/** Con cambios pendientes de calcular: la planilla calculada ya no coincide con los datos actuales. */
export const desactualizada = (p: Planilla, firmaActual: string): boolean =>
  p.estado === 'CALCULADA' && p.firma !== firmaActual;

/** Mientras no se pida el visto bueno se pueden editar los datos y volver a calcular. */
export const puedeCalcular = (p: Planilla): boolean =>
  p.estado === 'EN PROCESO' || p.estado === 'CALCULADA' || p.estado === 'RECHAZADA';
export const puedeSolicitarVoBo = (p: Planilla): boolean => p.estado === 'CALCULADA';

const con = (p: Planilla, cambios: Partial<Planilla>, accion: string, ahora: string, comentario?: string): Planilla => {
  const estado = cambios.estado ?? p.estado;
  return { ...p, ...cambios, historial: [...p.historial, { fecha: ahora, accion, estado, comentario }] };
};

const falla = (p: Planilla, ...errores: string[]): Resultado => ({ ok: false, errores, planilla: p });

export function calcular(p: Planilla, emps: Empleado[], c: Constantes, s: Escenario, ahora: string): Resultado {
  if (!puedeCalcular(p)) return falla(p, `No se puede calcular una planilla en estado ${p.estado}.`);
  const lineas = calcularPlanilla(emps, c, s);
  const accion = s.proyectar ? 'Proyectar y calcular' : 'Calcular';
  return {
    ok: true, errores: [],
    planilla: con(p, { estado: 'CALCULADA', calculada: lineas, firma: firma(emps, c, s), autorizaciones: [] }, accion, ahora),
  };
}

/** Validaciones previas a pedir el visto bueno (las mismas ideas que la pantalla real). */
export function validarVoBo(p: Planilla, emps: Empleado[], ccs: CentroCosto[], c: Constantes, s: Escenario): string[] {
  if (p.estado !== 'CALCULADA' || !p.calculada) return ['Primero calcula la planilla.'];
  const errores: string[] = [];
  if (desactualizada(p, firma(emps, c, s))) errores.push('Hay cambios sin calcular: vuelve a calcular la planilla.');

  const pendientes = emps.filter((e) => e.horasPendientes).length;
  if (pendientes > 0) errores.push(`Existen horas extras pendientes de autorizar o aprobar (${pendientes}).`);

  for (const l of p.calculada) {
    if (l.liquido < 0) {
      const e = emps.find((x) => x.id === l.empleadoId);
      errores.push(`No se puede solicitar: el empleado ${e?.nombre ?? l.empleadoId} tiene un líquido negativo.`);
    }
  }
  for (const cc of [...new Set(emps.map((e) => e.cc))].sort()) {
    const centro = ccs.find((x) => x.cc === cc);
    if (!centro || !centro.activo) errores.push(`La planilla NO tiene un autorizador válido para el centro de costo ${cc}: pide que lo asocien a uno.`);
  }
  return errores;
}

export function solicitarVoBo(p: Planilla, emps: Empleado[], ccs: CentroCosto[], c: Constantes, s: Escenario, ahora: string): Resultado {
  if (!puedeSolicitarVoBo(p)) return falla(p, p.estado === 'EN PROCESO' || p.estado === 'RECHAZADA' ? 'Primero calcula la planilla.' : `No se puede solicitar VoBo en estado ${p.estado}.`);
  const errores = validarVoBo(p, emps, ccs, c, s);
  if (errores.length) return falla(p, ...errores);
  const autorizaciones: Autorizacion[] = [...new Set(emps.map((e) => e.cc))].sort().map((cc) => ({
    cc, autorizador: ccs.find((x) => x.cc === cc)!.autorizador, estado: 'pendiente',
  }));
  return { ok: true, errores: [], planilla: con(p, { estado: 'SOLICITAR AUTORIZACION', autorizaciones }, 'Solicitar VoBo', ahora) };
}

export function autorizar(p: Planilla, cc: string, ahora: string): Resultado {
  if (p.estado !== 'SOLICITAR AUTORIZACION') return falla(p, 'La planilla no está esperando autorización.');
  const a = p.autorizaciones.find((x) => x.cc === cc);
  if (!a || a.estado !== 'pendiente') return falla(p, 'Ese centro de costo ya fue autorizado.');
  const autorizaciones = p.autorizaciones.map((x) => (x.cc === cc ? { ...x, estado: 'autorizado' as const, fecha: ahora } : x));
  const completa = autorizaciones.every((x) => x.estado === 'autorizado');
  return {
    ok: true, errores: [],
    planilla: con(p, { autorizaciones, estado: completa ? 'AUTORIZADA' : p.estado }, `Autorizó ${cc} (${a.autorizador})`, ahora),
  };
}

export function rechazar(p: Planilla, cc: string, comentario: string, ahora: string): Resultado {
  if (p.estado !== 'SOLICITAR AUTORIZACION') return falla(p, 'La planilla no está esperando autorización.');
  if (!comentario.trim()) return falla(p, 'El comentario es obligatorio al rechazar.');
  return {
    ok: true, errores: [],
    planilla: con(p, { estado: 'RECHAZADA', calculada: null, firma: null, autorizaciones: [] }, `Rechazó ${cc}`, ahora, comentario.trim()),
  };
}

export function trasladar(p: Planilla, ahora: string): Resultado {
  if (p.estado !== 'AUTORIZADA') return falla(p, 'Sólo se traslada una planilla autorizada.');
  return { ok: true, errores: [], planilla: con(p, { estado: 'TRASLADADA X FINANCIERO' }, 'Trasladar a Financiero', ahora) };
}

export function pagar(p: Planilla, ahora: string): Resultado {
  if (p.estado !== 'TRASLADADA X FINANCIERO') return falla(p, 'Sólo se paga una planilla trasladada a Financiero.');
  return { ok: true, errores: [], planilla: con(p, { estado: 'PAGADA' }, 'Pagar', ahora) };
}
