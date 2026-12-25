/**
 * Lógica de negocio de la demo "Orden de Cambio" (sin interfaz, sin DOM).
 * Es una recreación con datos ficticios del comportamiento de la aplicación real.
 */

export type Moneda = 'GTQ' | 'USD';
export type Estado = 'borrador' | 'pendiente' | 'visto_bueno' | 'autorizado' | 'rechazado' | 'cancelado';
export type ImpactoDias = 'ninguno' | 'aumenta' | 'reduce';

/** Línea de la orden: una actividad del presupuesto (existente o nueva). */
export interface Linea {
  id: string;
  /** Código del renglón (grupo) al que pertenece, p. ej. "1". */
  renglon: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  costoUnitario: number;
  indirectoPct: number;
  /** Valores autorizados antes de esta orden (sólo actividades existentes). */
  autorizado?: { cantidad: number; precioUnitario: number };
}

export interface Evento { fecha: string; accion: string; estado: Estado; comentario?: string }

export interface Orden {
  contratoId: string;
  titulo: string;
  descripcion: string;
  responsable: string;
  impacto: ImpactoDias;
  dias: number;
  lineas: Linea[];
  estado: Estado;
  historial: Evento[];
}

/* ---------- precios ---------- */

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const costoTotal = (l: Pick<Linea, 'cantidad' | 'costoUnitario'>) => l.cantidad * l.costoUnitario;
export const montoIndirecto = (l: Pick<Linea, 'cantidad' | 'costoUnitario' | 'indirectoPct'>) => costoTotal(l) * (l.indirectoPct / 100);
export const precioTotal = (l: Pick<Linea, 'cantidad' | 'costoUnitario' | 'indirectoPct'>) => costoTotal(l) + montoIndirecto(l);
export const precioUnitario = (l: Pick<Linea, 'cantidad' | 'costoUnitario' | 'indirectoPct'>) =>
  l.cantidad > 0 ? precioTotal(l) / l.cantidad : 0;

/** Campo que el usuario acaba de editar en el formulario de actividad. */
export type Origen = 'CANTIDAD' | 'COSTO_U' | 'COSTO_T' | 'IND_P' | 'IND_M' | 'PRECIO_U' | 'PRECIO_T';

export interface Calculo {
  cantidad: number;
  costoU: number;
  costoT: number;
  indPct: number;
  indMonto: number;
  precioU: number;
  precioT: number;
}

/**
 * Calculadora bidireccional: al cambiar un campo se recalculan los demás.
 * Costo y precio se relacionan por el porcentaje de indirectos; se puede
 * partir del costo (hacia adelante) o del precio (hacia atrás).
 */
export function recalcular(origen: Origen, v: Calculo): Calculo {
  const r = { ...v };
  if (r.cantidad <= 0) r.cantidad = 1;
  switch (origen) {
    case 'CANTIDAD':
    case 'COSTO_U':
      r.costoT = r.costoU * r.cantidad;
      r.indMonto = r.costoT * (r.indPct / 100);
      r.precioT = r.costoT + r.indMonto;
      r.precioU = r.precioT / r.cantidad;
      break;
    case 'COSTO_T':
      r.costoU = r.costoT / r.cantidad;
      r.indMonto = r.costoT * (r.indPct / 100);
      r.precioT = r.costoT + r.indMonto;
      r.precioU = r.precioT / r.cantidad;
      break;
    case 'IND_P':
      if (r.costoT === 0 && r.costoU > 0) r.costoT = r.costoU * r.cantidad;
      r.indMonto = r.costoT * (r.indPct / 100);
      r.precioT = r.costoT + r.indMonto;
      r.precioU = r.precioT / r.cantidad;
      break;
    case 'IND_M':
      r.indPct = r.costoT > 0 ? (r.indMonto / r.costoT) * 100 : 0;
      r.precioT = r.costoT + r.indMonto;
      r.precioU = r.precioT / r.cantidad;
      break;
    case 'PRECIO_U':
      r.precioT = r.precioU * r.cantidad;
      r.costoT = r.precioT / (1 + r.indPct / 100);
      r.costoU = r.costoT / r.cantidad;
      r.indMonto = r.precioT - r.costoT;
      break;
    case 'PRECIO_T':
      r.precioU = r.precioT / r.cantidad;
      r.costoT = r.precioT / (1 + r.indPct / 100);
      r.costoU = r.costoT / r.cantidad;
      r.indMonto = r.precioT - r.costoT;
      break;
  }
  return {
    cantidad: r.cantidad, costoU: round2(r.costoU), costoT: round2(r.costoT), indPct: round2(r.indPct),
    indMonto: round2(r.indMonto), precioU: round2(r.precioU), precioT: round2(r.precioT),
  };
}

export const calculoDeLinea = (l: Linea): Calculo => ({
  cantidad: l.cantidad, costoU: l.costoUnitario, costoT: costoTotal(l), indPct: l.indirectoPct,
  indMonto: montoIndirecto(l), precioU: precioUnitario(l), precioT: precioTotal(l),
});

/* ---------- montos de la orden ---------- */

/** Diferencial de una línea = valor propuesto − valor autorizado. */
export const diferencial = (l: Linea): number =>
  l.cantidad * precioUnitario(l) - (l.autorizado ? l.autorizado.cantidad * l.autorizado.precioUnitario : 0);

export const montoOrden = (lineas: Linea[]): number => round2(lineas.reduce((s, l) => s + diferencial(l), 0));

export interface Contrato {
  id: string;
  nombre: string;
  proyecto: string;
  moneda: Moneda;
  montoOriginal: number;
  /** Suma de las órdenes de cambio ya autorizadas. */
  montoPrevias: number;
}

export const nuevoMontoContractual = (c: Contrato, orden: Linea[]): number =>
  round2(c.montoOriginal + c.montoPrevias + montoOrden(orden));

/* ---------- flujo de aprobación ---------- */

export type Accion = 'iniciar' | 'avanzar' | 'aceptar' | 'rechazar' | 'cancelar';

export const TRANSICIONES: Record<Estado, Partial<Record<Accion, Estado>>> = {
  borrador: { iniciar: 'pendiente', cancelar: 'cancelado' },
  pendiente: { avanzar: 'visto_bueno', rechazar: 'rechazado', cancelar: 'cancelado' },
  visto_bueno: { aceptar: 'autorizado', rechazar: 'rechazado' },
  autorizado: {},
  rechazado: {},
  cancelado: {},
};

export const ESTADO_LABEL: Record<Estado, string> = {
  borrador: 'Borrador', pendiente: 'Pendiente', visto_bueno: 'Visto bueno',
  autorizado: 'Autorizado', rechazado: 'Rechazado', cancelado: 'Cancelado',
};

/** Una orden es editable sólo mientras es borrador (después pasa a modo consulta). */
export const esEditable = (e: Estado) => e === 'borrador';

export function accionesDisponibles(e: Estado): Accion[] {
  return Object.keys(TRANSICIONES[e]) as Accion[];
}

/** Validaciones previas a enviar la orden (equivalen a las del formulario real). */
export function validarEnvio(o: Orden): string[] {
  const errores: string[] = [];
  if (!o.titulo.trim()) errores.push('El título es obligatorio.');
  if (!o.descripcion.trim()) errores.push('Describe el cambio.');
  if (!o.responsable.trim()) errores.push('Indica el responsable autorizador.');
  if (o.impacto !== 'ninguno' && !(o.dias > 0)) errores.push('Indica la cantidad de días del impacto en tiempo.');
  if (!o.lineas.length) errores.push('Agrega al menos una actividad a la orden.');
  for (const l of o.lineas) {
    if (!(l.cantidad > 0)) errores.push(`"${l.codigo}": la cantidad debe ser mayor que cero.`);
    if (!(l.costoUnitario >= 0)) errores.push(`"${l.codigo}": el costo no puede ser negativo.`);
  }
  return errores;
}

export function transicionar(o: Orden, accion: Accion, comentario: string, ahora = new Date()): { orden: Orden; errores: string[] } {
  const destino = TRANSICIONES[o.estado][accion];
  if (!destino) return { orden: o, errores: [`La acción "${accion}" no está permitida en estado ${ESTADO_LABEL[o.estado]}.`] };
  if (accion === 'iniciar') {
    const errores = validarEnvio(o);
    if (errores.length) return { orden: o, errores };
  }
  if (accion === 'rechazar' && !comentario.trim()) return { orden: o, errores: ['Para rechazar debes escribir un comentario.'] };
  const evento: Evento = { fecha: ahora.toISOString(), accion, estado: destino, comentario: comentario.trim() || undefined };
  return { orden: { ...o, estado: destino, historial: [...o.historial, evento] }, errores: [] };
}

/**
 * Al autorizar la orden: sus líneas se vuelven la nueva base autorizada y el
 * monto de la orden pasa a las "órdenes previas" del contrato.
 */
export function aplicarAutorizacion(c: Contrato, o: Orden): Contrato {
  return { ...c, montoPrevias: round2(c.montoPrevias + montoOrden(o.lineas)) };
}

/** Siguiente código libre dentro de un renglón: "2" + existentes 2.1, 2.2 → "2.3". */
export function siguienteCodigo(renglon: string, existentes: string[]): string {
  const n = existentes
    .filter((c) => c.startsWith(`${renglon}.`))
    .map((c) => Number(c.slice(renglon.length + 1).split('.')[0]))
    .filter(Number.isFinite);
  return `${renglon}.${(n.length ? Math.max(...n) : 0) + 1}`;
}
