import { state } from '../state';
import { initChrome } from '../ui/chrome';
import { techCardHtml } from '../ui/tech-card';
import { byId } from '../utils/dom';
import { esc, splitTags } from '../utils/html';
import type { Proyecto, TecnicaItem } from '../types';

let query = '';
let activeTech = '';

const norm = (t: string) => t.toLowerCase();

/** Tecnologías ordenadas por cuántas capacidades las mencionan (se conserva la escritura original). */
function topTechnologies(): { key: string; label: string; n: number }[] {
  const count = new Map<string, { label: string; n: number }>();
  for (const t of state.tecnica) {
    const seen = new Set<string>();
    for (const label of splitTags(t.tecnologias)) {
      const key = norm(label);
      if (seen.has(key)) continue;
      seen.add(key);
      const cur = count.get(key);
      count.set(key, { label: cur?.label ?? label, n: (cur?.n ?? 0) + 1 });
    }
  }
  return [...count.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}

const matches = (t: TecnicaItem) =>
  (!activeTech || splitTags(t.tecnologias).map(norm).includes(activeTech)) &&
  (!query || [t.titulo, t.descripcion, t.categoria, t.tecnologias].join(' ').toLowerCase().includes(query));

function render(): void {
  const projects = state.items.filter((p) => state.tecnica.some((t) => t.proyecto_id === p.id));
  const techs = topTechnologies();
  const page = byId('page');

  const sections = projects.map((p: Proyecto) => {
    const items = state.tecnica.filter((t) => t.proyecto_id === p.id && matches(t));
    if (!items.length) return '';
    return `<section class="proj-sec"><div class="tech-proj"><div><span class="kicker">${esc(p.categoria)}</span><h2><a href="proyecto.html?id=${p.id}">${esc(p.titulo)}</a></h2></div>
      <a class="btn btn-outline btn-sm" href="proyecto.html?id=${p.id}">Ver proyecto <i class="fa-solid fa-arrow-right"></i></a></div>
      <div class="tech-grid">${items.map((t) => techCardHtml(t)).join('')}</div></section>`;
  }).join('');

  const chips = [['', 'Todas'] as [string, string], ...techs.slice(0, 14).map((t) => [t.key, `${t.label} · ${t.n}`] as [string, string])];
  page.innerHTML = `<div class="container proj">
    <header class="proj-head"><span class="kicker">Detalle técnico</span><h1>Área técnica</h1>
      <p class="lead">Lo que construí por dentro en cada proyecto: base de datos, interfaz, integraciones, seguridad y redes. Cada proyecto tiene además su propia página con su resumen y lo que me llevo de él.</p></header>
    <div class="tech-stats"><div><b>${projects.length}</b><span>Proyectos documentados</span></div><div><b>${state.tecnica.length}</b><span>Capacidades</span></div><div><b>${techs.length}</b><span>Tecnologías</span></div></div>
    <div class="all-search tech-search"><i class="fa-solid fa-magnifying-glass"></i><input id="t-q" type="search" placeholder="Buscar capacidad o tecnología" aria-label="Buscar" value="${esc(query)}"></div>
    <div class="filters">${chips.map(([t, label]) => `<button data-tech="${esc(t)}" class="${t === activeTech ? 'on' : ''}">${esc(label)}</button>`).join('')}</div>
    ${sections || '<div class="empty"><i class="fa-solid fa-magnifying-glass"></i>Sin resultados.</div>'}
  </div>`;
  page.querySelectorAll('.tech-card').forEach((el) => el.classList.add('in'));

  const input = byId<HTMLInputElement>('t-q');
  input.addEventListener('input', () => {
    query = input.value.trim().toLowerCase();
    const pos = input.selectionStart ?? query.length;
    render();
    const next = byId<HTMLInputElement>('t-q');
    next.focus();
    next.setSelectionRange(pos, pos);
  });
  page.querySelectorAll<HTMLButtonElement>('.filters button').forEach((b) => b.addEventListener('click', () => { activeTech = b.dataset.tech ?? ''; render(); }));
}

await initChrome({ admin: false });
document.title = 'Área técnica | Josué Daniel Villeda';
render();
