/** Utilidades comunes a las demos interactivas (sin dependencias del DOM salvo el almacenamiento). */

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** Formato de moneda del sistema real: "Q1,234.56" (sin el código GTQ). */
export const q = (n: number): string =>
  `${n < 0 ? '-' : ''}Q${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const pct = (n: number, d = 2): string => `${n.toFixed(d)}%`;

/** Lee un JSON guardado; si no hay almacenamiento o está dañado devuelve null. */
export function cargar<T>(clave: string): T | null {
  try {
    const raw = localStorage.getItem(clave);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function guardar(clave: string, valor: unknown): void {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento: la demo funciona igual */ }
}

export function borrar(clave: string): void {
  try { localStorage.removeItem(clave); } catch { /* ignorar */ }
}

export const hora = (d = new Date()): string =>
  d.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Pone el cursor al final de un campo de texto (tras volver a pintar la demo mientras se escribe). */
export function cursorAlFinal(el: HTMLInputElement | null): void {
  if (!el) return;
  el.focus();
  try { const n = el.value.length; el.setSelectionRange(n, n); } catch { /* algunos tipos no lo admiten */ }
}
