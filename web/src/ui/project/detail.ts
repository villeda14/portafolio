import { assetUrl } from '../../api';
import { state, tecnicaOf } from '../../state';
import { esc, isVideo, splitTags } from '../../utils/html';
import { actionButtons } from '../modules/cards';
import { techCardHtml } from '../tech-card';
import type { Proyecto } from '../../types';

function mediaHtml(p: Proyecto): string {
  if (!p.imagen) return '';
  const src = assetUrl(esc(p.imagen));
  const poster = assetUrl(esc(p.imagen.replace(/\.(mp4|webm)$/i, '-poster.jpg')));
  return `<div class="proj-media">${isVideo(p.imagen)
    ? `<video src="${src}" poster="${poster}" controls muted loop playsinline></video>`
    : `<img src="${src}" alt="${esc(p.titulo)}">`}</div>`;
}

const paragraphs = (t: string) => t.split(/\n{2,}/).map((x) => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('');

/** Página de detalle de un proyecto: descripción, área técnica y "lo que me llevo". */
export function projectPageHtml(p: Proyecto): string {
  const modulo = state.modulos.find((m) => m.slug === p.seccion);
  const tecnica = tecnicaOf(p.id);
  const admin = state.modoApi;
  const tags = splitTags(p.tecnologias).map((t) => `<span>${esc(t)}</span>`).join('');
  const buttons = [
    ...actionButtons(p),
    ...(admin ? [`<button class="btn btn-outline btn-sm" data-pedit="${p.id}"><i class="fa-solid fa-pen"></i> Editar proyecto</button>`] : []),
  ].join('');

  const tecnicaSec = tecnica.length || admin ? `<section class="proj-sec" id="tecnica">
      <div class="sec-bar"><div class="sec-head"><div class="sec-idx">Área técnica</div><h2>Lo que hay por dentro</h2><p>Las capacidades y tecnologías que usé en este proyecto.</p></div>
      ${admin ? `<button class="btn btn-outline btn-sm" data-tadd="${p.id}"><i class="fa-solid fa-plus"></i> Agregar</button>` : ''}</div>
      ${tecnica.length ? `<div class="tech-grid">${tecnica.map((t) => techCardHtml(t, admin)).join('')}</div>` : '<div class="empty"><i class="fa-solid fa-screwdriver-wrench"></i>Aún no hay capacidades técnicas en este proyecto.</div>'}
    </section>` : '';

  const aprendizajeSec = p.aprendizaje?.trim() || admin ? `<section class="proj-sec" id="aprendizaje">
      <div class="sec-head"><div class="sec-idx">Reflexión</div><h2>Lo que me llevo</h2></div>
      ${p.aprendizaje?.trim() ? `<div class="learn">${paragraphs(p.aprendizaje)}</div>`
        : `<div class="empty"><i class="fa-solid fa-pen-nib"></i>Todavía no has escrito lo que te llevas de este proyecto. Usa “Editar proyecto”.</div>`}
    </section>` : '';

  return `<div class="container proj">
    <a class="back" href="index.html#m-${esc(p.seccion)}"><i class="fa-solid fa-arrow-left"></i> Volver a ${esc(modulo?.nombre ?? 'proyectos')}</a>
    <header class="proj-head"><span class="kicker">${esc(p.categoria)}${p.fecha ? ` · ${esc(p.fecha)}` : ''}</span><h1>${esc(p.titulo)}</h1>
      ${tags ? `<div class="tags">${tags}</div>` : ''}${buttons ? `<div class="actions">${buttons}</div>` : ''}</header>
    ${mediaHtml(p)}
    <section class="proj-sec"><div class="sec-head"><div class="sec-idx">Resumen</div><h2>Sobre el proyecto</h2></div><div class="proj-desc">${paragraphs(p.descripcion)}</div></section>
    ${tecnicaSec}${aprendizajeSec}
  </div>`;
}
