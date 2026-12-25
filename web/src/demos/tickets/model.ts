/**
 * Lógica de la demo "Sistema de tickets" (sin DOM).
 * Dos roles sobre los mismos datos: quien reporta (solicitante) y el ingeniero de soporte (IT).
 */

export type EstadoTk = 'nuevo' | 'atencion' | 'finalizado' | 'cerrado' | 'cancelado';
export type Rol = 'solicitante' | 'it';
export type Accion = 'ver' | 'cancelar' | 'conforme' | 'no-conforme' | 'atender' | 'seguimiento' | 'finalizar' | 'reasignar';

export const CATEGORIAS = ['Hardware', 'Software', 'Accesos', 'Redes', 'Otro'] as const;
export type Categoria = (typeof CATEGORIAS)[number];
export const TIPOS_ATENCION = ['Remota', 'Presencial', 'Telefónica'];
export const TIPOS_CIERRE = ['Solucionado', 'Sin solución', 'Duplicado'];
export const INGENIEROS = ['Pablo Sosa', 'Rocío Lemus', 'Víctor Girón'];
export const YO_SOLICITANTE = 'Laura Pineda';
export const YO_IT = 'Pablo Sosa';
/** Tickets que alguien puede tener sin confirmar antes de que el sistema le impida abrir otro. */
export const LIMITE_SIN_CONFIRMAR = 3;

export interface Seguimiento { id: number; fecha: number; autor: string; tipo: 'publico' | 'tecnico'; mensaje: string; minutos: number }
export interface Ticket {
  id: number;
  asunto: string;
  descripcion: string;
  categoria: Categoria;
  solicitante: string;
  asignado: string;
  estado: EstadoTk;
  creado: number;
  atendido?: number;
  finalizado?: number;
  tipoAtencion?: string;
  tipoCierre?: string;
  solucion?: string;
  estrellas?: number;
  adjuntos: string[];
  seguimientos: Seguimiento[];
  /** Ticket del que viene (cuando alguien no queda conforme y abre uno relacionado). */
  origen?: number;
}

export interface Resultado { ok: boolean; errores: string[]; tickets: Ticket[]; ticket?: Ticket }

const ok = (tickets: Ticket[], ticket?: Ticket): Resultado => ({ ok: true, errores: [], tickets, ticket });
const falla = (tickets: Ticket[], ...errores: string[]): Resultado => ({ ok: false, errores, tickets });
const cambiar = (tickets: Ticket[], id: number, fn: (t: Ticket) => Ticket): Ticket[] => tickets.map((t) => (t.id === id ? fn(t) : t));
const buscar = (tickets: Ticket[], id: number) => tickets.find((t) => t.id === id);

/* ---------- pestañas y visibilidad ---------- */

export const PESTANAS: Record<Rol, { id: string; label: string }[]> = {
  solicitante: [{ id: 'sin-confirmar', label: 'Sin confirmar' }, { id: 'gestion', label: 'En gestión' }, { id: 'cerrados', label: 'Cerrados' }],
  it: [{ id: 'por-atender', label: 'Por atender' }, { id: 'atencion', label: 'En atención' }, { id: 'finalizados', label: 'Finalizados' }],
};

const ESTADOS_PESTANA: Record<string, EstadoTk[]> = {
  'sin-confirmar': ['finalizado'],
  gestion: ['nuevo', 'atencion'],
  cerrados: ['cerrado', 'cancelado'],
  'por-atender': ['nuevo'],
  atencion: ['atencion'],
  finalizados: ['finalizado', 'cerrado'],
};

/** Cada solicitante ve lo suyo; cada ingeniero ve lo asignado a él (el supervisor ve todo). */
export const visible = (t: Ticket, rol: Rol, usuario: string, supervisor: boolean): boolean =>
  rol === 'solicitante' ? t.solicitante === usuario : supervisor || t.asignado === usuario;

export function filtrarPestana(tickets: Ticket[], rol: Rol, pestana: string, usuario: string, supervisor: boolean): Ticket[] {
  const estados = ESTADOS_PESTANA[pestana] ?? [];
  const r = tickets.filter((t) => estados.includes(t.estado) && visible(t, rol, usuario, supervisor));
  // La cola de soporte se atiende por orden de llegada; lo demás, lo más reciente primero.
  return r.sort((a, b) => (pestana === 'por-atender' ? a.creado - b.creado : b.creado - a.creado));
}

export const contar = (tickets: Ticket[], rol: Rol, pestana: string, usuario: string, supervisor: boolean): number =>
  filtrarPestana(tickets, rol, pestana, usuario, supervisor).length;

export const sinConfirmar = (tickets: Ticket[], usuario: string): number =>
  tickets.filter((t) => t.solicitante === usuario && t.estado === 'finalizado').length;

/** Opciones del menú de tres puntos según el rol y el estado. */
export function accionesDe(t: Ticket, rol: Rol): Accion[] {
  if (rol === 'solicitante') {
    if (t.estado === 'nuevo') return ['ver', 'cancelar'];
    if (t.estado === 'finalizado') return ['ver', 'conforme', 'no-conforme'];
    return ['ver'];
  }
  if (t.estado === 'nuevo') return ['ver', 'atender', 'reasignar'];
  if (t.estado === 'atencion') return ['ver', 'seguimiento', 'finalizar', 'reasignar'];
  return ['ver'];
}

export const ACCION_LABEL: Record<Accion, string> = {
  ver: 'Ver detalle', cancelar: 'Cancelar ticket', conforme: 'Estoy conforme', 'no-conforme': 'No estoy conforme',
  atender: 'Atender', seguimiento: 'Agregar seguimiento', finalizar: 'Finalizar', reasignar: 'Reasignar',
};

/* ---------- operaciones ---------- */

export interface DatosNuevo { asunto: string; descripcion: string; categoria: Categoria; adjuntos: string[]; origen?: number }

export function crear(tickets: Ticket[], d: DatosNuevo, usuario: string, ahora: number, id: number, asignado: string): Resultado {
  const errores: string[] = [];
  if (d.asunto.trim().length < 5) errores.push('El asunto debe tener al menos 5 caracteres.');
  if (d.descripcion.trim().length < 10) errores.push('Describe el problema con al menos 10 caracteres.');
  if (!CATEGORIAS.includes(d.categoria)) errores.push('Elige una categoría.');
  // Regla del servidor: no se abre otro ticket si se acumulan demasiados sin confirmar (no aplica a una no conformidad).
  if (!d.origen && sinConfirmar(tickets, usuario) >= LIMITE_SIN_CONFIRMAR) {
    errores.push(`Tienes ${LIMITE_SIN_CONFIRMAR} tickets sin confirmar. Confírmalos antes de abrir uno nuevo.`);
  }
  if (errores.length) return falla(tickets, ...errores);
  const t: Ticket = {
    id, asunto: d.asunto.trim(), descripcion: d.descripcion.trim(), categoria: d.categoria, solicitante: usuario, asignado,
    estado: 'nuevo', creado: ahora, adjuntos: d.adjuntos.slice(0, 5), seguimientos: [], origen: d.origen,
  };
  return ok([...tickets, t], t);
}

export function atender(tickets: Ticket[], id: number, tipo: string, ahora: number): Resultado {
  const t = buscar(tickets, id);
  if (!t || t.estado !== 'nuevo') return falla(tickets, 'Sólo se puede atender un ticket por atender.');
  if (!TIPOS_ATENCION.includes(tipo)) return falla(tickets, 'Elige el tipo de atención.');
  const n = cambiar(tickets, id, (x) => ({ ...x, estado: 'atencion', atendido: ahora, tipoAtencion: tipo }));
  return ok(n, buscar(n, id));
}

export interface DatosSeguimiento { tipo: 'publico' | 'tecnico'; mensaje: string; minutos: number }

export function seguimiento(tickets: Ticket[], id: number, d: DatosSeguimiento, autor: string, ahora: number, sid: number): Resultado {
  const t = buscar(tickets, id);
  if (!t || t.estado !== 'atencion') return falla(tickets, 'Sólo se agregan seguimientos a tickets en atención.');
  if (d.mensaje.trim().length < 5) return falla(tickets, 'Escribe el seguimiento (mínimo 5 caracteres).');
  if (!(d.minutos >= 0) || d.minutos > 1440) return falla(tickets, 'El tiempo debe estar entre 0 y 1440 minutos.');
  const s: Seguimiento = { id: sid, fecha: ahora, autor, tipo: d.tipo, mensaje: d.mensaje.trim(), minutos: Math.round(d.minutos) };
  const n = cambiar(tickets, id, (x) => ({ ...x, seguimientos: [...x.seguimientos, s] }));
  return ok(n, buscar(n, id));
}

export function finalizar(tickets: Ticket[], id: number, d: { tipoCierre: string; solucion: string }, ahora: number): Resultado {
  const t = buscar(tickets, id);
  if (!t || t.estado !== 'atencion') return falla(tickets, 'Sólo se finaliza un ticket en atención.');
  if (!TIPOS_CIERRE.includes(d.tipoCierre)) return falla(tickets, 'Elige el tipo de cierre.');
  if (d.solucion.trim().length < 10) return falla(tickets, 'Describe la solución (mínimo 10 caracteres).');
  const n = cambiar(tickets, id, (x) => ({ ...x, estado: 'finalizado', finalizado: ahora, tipoCierre: d.tipoCierre, solucion: d.solucion.trim() }));
  return ok(n, buscar(n, id));
}

/** "Estoy conforme": sólo el dueño del ticket y con calificación de 1 a 5 estrellas. */
export function confirmar(tickets: Ticket[], id: number, estrellas: number, usuario: string): Resultado {
  const t = buscar(tickets, id);
  if (!t || t.estado !== 'finalizado') return falla(tickets, 'Este ticket no está esperando confirmación.');
  if (t.solicitante !== usuario) return falla(tickets, 'Sólo quien reportó el ticket puede confirmarlo.');
  if (!Number.isInteger(estrellas) || estrellas < 1 || estrellas > 5) return falla(tickets, 'Califica la atención de 1 a 5 estrellas.');
  const n = cambiar(tickets, id, (x) => ({ ...x, estado: 'cerrado', estrellas }));
  return ok(n, buscar(n, id));
}

/** "No estoy conforme": se cierra el ticket y se abre uno nuevo relacionado con el original. */
export function noConforme(tickets: Ticket[], id: number, motivo: string, usuario: string, ahora: number, nuevoId: number, asignado: string): Resultado {
  const t = buscar(tickets, id);
  if (!t || t.estado !== 'finalizado') return falla(tickets, 'Este ticket no está esperando confirmación.');
  if (t.solicitante !== usuario) return falla(tickets, 'Sólo quien reportó el ticket puede objetarlo.');
  if (motivo.trim().length < 10) return falla(tickets, 'Cuéntanos qué faltó resolver (mínimo 10 caracteres).');
  const cerrado = cambiar(tickets, id, (x) => ({ ...x, estado: 'cerrado' }));
  return crear(cerrado, { asunto: `No conforme con #${id}: ${t.asunto}`, descripcion: motivo, categoria: t.categoria, adjuntos: [], origen: id }, usuario, ahora, nuevoId, asignado);
}

export function cancelar(tickets: Ticket[], id: number, usuario: string): Resultado {
  const t = buscar(tickets, id);
  if (!t || t.estado !== 'nuevo') return falla(tickets, 'Sólo se cancela un ticket que aún no se atiende.');
  if (t.solicitante !== usuario) return falla(tickets, 'Sólo quien reportó el ticket puede cancelarlo.');
  const n = cambiar(tickets, id, (x) => ({ ...x, estado: 'cancelado' }));
  return ok(n, buscar(n, id));
}

export function reasignar(tickets: Ticket[], id: number, a: string): Resultado {
  const t = buscar(tickets, id);
  if (!t || (t.estado !== 'nuevo' && t.estado !== 'atencion')) return falla(tickets, 'Sólo se reasigna un ticket abierto.');
  if (!INGENIEROS.includes(a)) return falla(tickets, 'Elige un ingeniero.');
  if (a === t.asignado) return falla(tickets, 'El ticket ya está asignado a esa persona.');
  const n = cambiar(tickets, id, (x) => ({ ...x, asignado: a }));
  return ok(n, buscar(n, id));
}

/* ---------- tiempos ---------- */

/** "hace 45 s", "hace 12 min", "hace 2 h 5 min", "hace 3 d". */
export function hace(desde: number, ahora: number): string {
  const s = Math.max(0, Math.floor((ahora - desde) / 1000));
  if (s < 60) return `hace ${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h${m % 60 ? ` ${m % 60} min` : ''}`;
  return `hace ${Math.floor(h / 24)} d`;
}

export function duracion(minutos: number): string {
  const m = Math.round(minutos);
  if (m < 1) return '< 1 min';
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** Tiempo medio, en minutos, entre abrir y finalizar un ticket. */
export function promedioSolucion(tickets: Ticket[]): number | null {
  const hechos = tickets.filter((t) => t.finalizado);
  if (!hechos.length) return null;
  return hechos.reduce((s, t) => s + (t.finalizado! - t.creado) / 60000, 0) / hechos.length;
}

export const siguienteId = (tickets: Ticket[]): number => tickets.reduce((m, t) => Math.max(m, t.id), 2040) + 1;
