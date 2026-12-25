/**
 * Lógica de la demo "Cuadrícula con vistas guardadas" (sin DOM).
 * Una vista = columnas visibles y su orden + ordenamiento + filtros + tamaño de página.
 */

export type Estado = 'Pendiente' | 'Aprobada' | 'Rechazada' | 'Pagada';

export interface Fila {
  id: number;
  fecha: string;
  proveedor: string;
  descripcion: string;
  depto: string;
  monto: number;
  estado: Estado;
  responsable: string;
}
export type ColKey = keyof Fila;

export interface Columna { key: ColKey; label: string; tipo: 'numero' | 'fecha' | 'texto' | 'estado' }

export const COLUMNAS: Columna[] = [
  { key: 'id', label: 'No.', tipo: 'numero' },
  { key: 'fecha', label: 'Fecha', tipo: 'fecha' },
  { key: 'proveedor', label: 'Proveedor', tipo: 'texto' },
  { key: 'descripcion', label: 'Descripción', tipo: 'texto' },
  { key: 'depto', label: 'Departamento', tipo: 'texto' },
  { key: 'monto', label: 'Monto', tipo: 'numero' },
  { key: 'estado', label: 'Estado', tipo: 'estado' },
  { key: 'responsable', label: 'Responsable', tipo: 'texto' },
];
export const TODAS: ColKey[] = COLUMNAS.map((c) => c.key);
export const def = (k: ColKey): Columna => COLUMNAS.find((c) => c.key === k)!;

export interface Orden { col: ColKey; dir: 'asc' | 'desc' }
export interface Vista {
  id: string;
  nombre: string;
  columnas: ColKey[];
  orden: Orden | null;
  busqueda: string;
  estado: '' | Estado;
  tam: number;
  /** Vistas que vienen con la pantalla: no se pueden eliminar. */
  sistema?: boolean;
}

export const TAMANOS = [5, 10, 25];

export const vistasIniciales = (): Vista[] => [
  { id: 'base', nombre: 'Predeterminada', columnas: [...TODAS], orden: { col: 'id', dir: 'desc' }, busqueda: '', estado: '', tam: 10, sistema: true },
  { id: 'pend', nombre: 'Pendientes por aprobar', columnas: ['id', 'proveedor', 'monto', 'estado', 'responsable'], orden: { col: 'monto', dir: 'desc' }, busqueda: '', estado: 'Pendiente', tam: 10, sistema: true },
  { id: 'pagos', nombre: 'Pagos recientes', columnas: ['id', 'fecha', 'proveedor', 'monto', 'estado'], orden: { col: 'fecha', dir: 'desc' }, busqueda: '', estado: 'Pagada', tam: 5, sistema: true },
];

/* ---------- datos de la tabla ---------- */

/** Minúsculas y sin acentos, para buscar "tecnologia" y encontrar "Tecnología". */
export const normaliza = (t: unknown): string => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const valorTexto = (f: Fila, k: ColKey): string => (k === 'monto' ? f.monto.toFixed(2) : String(f[k]));

export function filtrar(filas: Fila[], v: Pick<Vista, 'busqueda' | 'estado' | 'columnas'>): Fila[] {
  const t = normaliza(v.busqueda.trim());
  return filas.filter((f) => (!v.estado || f.estado === v.estado) && (!t || v.columnas.some((k) => normaliza(valorTexto(f, k)).includes(t))));
}

export function ordenar(filas: Fila[], orden: Orden | null): Fila[] {
  if (!orden) return [...filas];
  const { col, dir } = orden;
  const m = dir === 'asc' ? 1 : -1;
  const tipo = def(col).tipo;
  return filas
    .map((f, i) => ({ f, i }))
    .sort((a, b) => {
      const x = a.f[col], y = b.f[col];
      const c = tipo === 'numero' ? (x as number) - (y as number) : String(x).localeCompare(String(y), 'es', { sensitivity: 'base' });
      return c !== 0 ? c * m : a.i - b.i;
    })
    .map((p) => p.f);
}

export function paginar<T>(items: T[], pagina: number, tam: number): { items: T[]; pagina: number; paginas: number } {
  const paginas = Math.max(1, Math.ceil(items.length / tam));
  const p = Math.min(Math.max(1, pagina), paginas);
  return { items: items.slice((p - 1) * tam, p * tam), pagina: p, paginas };
}

export const consultar = (filas: Fila[], v: Vista) => ordenar(filtrar(filas, v), v.orden);

/** Clic en el encabezado: asc → desc → sin orden. */
export function alternarOrden(actual: Orden | null, col: ColKey): Orden | null {
  if (!actual || actual.col !== col) return { col, dir: 'asc' };
  return actual.dir === 'asc' ? { col, dir: 'desc' } : null;
}

/* ---------- columnas ---------- */

export function alternarColumna(cols: ColKey[], k: ColKey): ColKey[] {
  if (cols.includes(k)) return cols.length > 1 ? cols.filter((c) => c !== k) : cols;
  // al volver a mostrarla se respeta el orden natural de la tabla
  return TODAS.filter((c) => c === k || cols.includes(c));
}

export function moverColumna(cols: ColKey[], k: ColKey, delta: -1 | 1): ColKey[] {
  const i = cols.indexOf(k), j = i + delta;
  if (i < 0 || j < 0 || j >= cols.length) return cols;
  const r = [...cols];
  [r[i], r[j]] = [r[j], r[i]];
  return r;
}

/* ---------- opciones por fila (los "3 puntos") ---------- */

export type Opcion = 'ver' | 'aprobar' | 'rechazar' | 'pagar';
export const OPCION_LABEL: Record<Opcion, string> = { ver: 'Ver detalle', aprobar: 'Aprobar', rechazar: 'Rechazar', pagar: 'Registrar pago' };

/** Qué opciones muestra el menú según el estado de la fila (en la app real, la columna mostrar_opciones y el rol). */
export function opcionesDeFila(f: Fila): Opcion[] {
  switch (f.estado) {
    case 'Pendiente': return ['ver', 'aprobar', 'rechazar'];
    case 'Aprobada': return ['ver', 'pagar'];
    default: return ['ver'];
  }
}

const DESTINO: Partial<Record<Opcion, Estado>> = { aprobar: 'Aprobada', rechazar: 'Rechazada', pagar: 'Pagada' };

/** Aplica una opción y devuelve la fila nueva; null si esa opción no corresponde al estado. */
export function aplicarOpcion(f: Fila, op: Opcion): Fila | null {
  const nuevo = DESTINO[op];
  if (!nuevo || !opcionesDeFila(f).includes(op)) return null;
  return { ...f, estado: nuevo };
}

/** Botón de acción masiva: sólo se habilita si todas las filas elegidas admiten la opción. */
export const puedeMasivo = (filas: Fila[], op: Opcion): boolean => filas.length > 0 && filas.every((f) => opcionesDeFila(f).includes(op));

/* ---------- exportación ---------- */

const csvCelda = (t: string): string => (/[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);

export function aCSV(filas: Fila[], columnas: ColKey[]): string {
  const cab = columnas.map((k) => csvCelda(def(k).label)).join(',');
  const cuerpo = filas.map((f) => columnas.map((k) => csvCelda(valorTexto(f, k))).join(','));
  return [cab, ...cuerpo].join('\r\n');
}

/* ---------- vistas guardadas ---------- */

export interface ResultadoVista { ok: boolean; error?: string; vistas: Vista[]; id?: string }

export function guardarComo(vistas: Vista[], nombre: string, actual: Vista, id: string): ResultadoVista {
  const n = nombre.trim();
  if (!n) return { ok: false, error: 'Escribe un nombre para la vista.', vistas };
  if (n.length > 40) return { ok: false, error: 'El nombre es muy largo (máximo 40 caracteres).', vistas };
  if (vistas.some((v) => normaliza(v.nombre) === normaliza(n))) return { ok: false, error: 'Ya existe una vista con ese nombre.', vistas };
  const nueva: Vista = { ...actual, id, nombre: n, columnas: [...actual.columnas], orden: actual.orden ? { ...actual.orden } : null, sistema: false };
  return { ok: true, vistas: [...vistas, nueva], id };
}

/** Actualiza la configuración de una vista existente (no cambia su nombre). */
export function actualizarVista(vistas: Vista[], id: string, actual: Vista): Vista[] {
  return vistas.map((v) => (v.id === id ? { ...actual, id: v.id, nombre: v.nombre, sistema: v.sistema, columnas: [...actual.columnas], orden: actual.orden ? { ...actual.orden } : null } : v));
}

export function eliminarVista(vistas: Vista[], id: string): ResultadoVista {
  const v = vistas.find((x) => x.id === id);
  if (!v) return { ok: false, error: 'La vista no existe.', vistas };
  if (v.sistema) return { ok: false, error: 'Las vistas que vienen con la pantalla no se pueden eliminar.', vistas };
  return { ok: true, vistas: vistas.filter((x) => x.id !== id) };
}

/** ¿La configuración en pantalla ya no coincide con la vista guardada? */
export function vistaModificada(guardada: Vista, actual: Vista): boolean {
  const campos = (v: Vista) => JSON.stringify([v.columnas, v.orden, v.busqueda, v.estado, v.tam]);
  return campos(guardada) !== campos(actual);
}

/** Ejemplo ilustrativo de la respuesta JSON que consume la cuadrícula. */
export function ejemploJSON(filas: Fila[], pagina: number, total: number): string {
  const muestra = filas.slice(0, 2).map((f) => ({ id: f.id, proveedor: f.proveedor, monto: f.monto, estado: f.estado, mostrar_opciones: opcionesDeFila(f).length > 1 ? 'S' : 'N' }));
  return JSON.stringify({ total, pagina, filas: muestra }, null, 2);
}
