import { esc, splitTags } from '../utils/html';
import type { TecnicaItem } from '../types';

/** Icono de Font Awesome según la categoría de la capacidad técnica. */
const ICON: Record<string, string> = {
  Resumen: 'chart-simple', 'Base de datos': 'database', Interfaz: 'window-maximize', Integración: 'plug',
  Seguridad: 'shield-halved', Flujo: 'diagram-project', Lógica: 'code', Datos: 'table', Redes: 'network-wired',
};

/** Tarjeta de una capacidad técnica. `admin` agrega los botones de editar y eliminar. */
export function techCardHtml(t: TecnicaItem, admin = false): string {
  const chips = splitTags(t.tecnologias).map((x) => `<span>${esc(x)}</span>`).join('');
  const buttons = admin
    ? `<div class="actions"><button class="btn btn-outline btn-sm" data-tedit="${t.id}" aria-label="Editar"><i class="fa-solid fa-pen"></i></button><button class="btn btn-danger btn-sm" data-tdel="${t.id}" aria-label="Eliminar"><i class="fa-solid fa-trash"></i></button></div>`
    : '';
  return `<article class="tech-card" data-tech="${t.id}">
    <div class="tech-ico"><i class="fa-solid fa-${ICON[t.categoria ?? ''] ?? 'gear'}"></i></div>
    <span class="kicker">${esc(t.categoria)}</span><h3>${esc(t.titulo)}</h3><p>${esc(t.descripcion)}</p>
    ${chips ? `<div class="tags">${chips}</div>` : ''}${buttons}</article>`;
}
