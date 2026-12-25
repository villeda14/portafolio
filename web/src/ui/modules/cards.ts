import { assetUrl, projectUrl } from '../../api';
import { esc, isVideo, splitTags } from '../../utils/html';
import { adminButtons } from './admin-buttons';
import type { Proyecto } from '../../types';

function mediaHtml(p: Proyecto): string {
  if (p.imagen && isVideo(p.imagen)) {
    const poster = assetUrl(esc(p.imagen.replace(/\.(mp4|webm)$/i, '-poster.jpg')));
    return `<video src="${assetUrl(esc(p.imagen))}" poster="${poster}" muted loop playsinline preload="metadata" data-hover-play></video>`;
  }
  if (p.imagen) return `<img src="${assetUrl(esc(p.imagen))}" alt="${esc(p.titulo)}" loading="lazy">`;
  return `<i class="fa-solid ${p.archivo ? 'fa-network-wired' : 'fa-folder-open'} ph"></i>`;
}

/** Botones de un proyecto: explorar topología, descargar y enlace. */
export function actionButtons(p: Proyecto): string[] {
  const actions: string[] = [];
  if (p.demo) actions.push(`<button class="btn btn-primary btn-sm" data-demo="${p.id}"><i class="fa-solid fa-flask"></i> Probar demo</button>`);
  if (p.topologia) actions.push(`<button class="btn btn-primary btn-sm" data-topo="${p.id}"><i class="fa-solid fa-diagram-project"></i> Explorar topología</button>`);
  if (p.archivo) actions.push(`<a class="btn ${p.topologia ? 'btn-outline' : 'btn-primary'} btn-sm" href="${assetUrl(esc(p.archivo))}" download="${esc(p.archivo_nombre ?? 'archivo')}"><i class="fa-solid fa-download"></i> Descargar</a>`);
  if (p.enlace) {
    const local = p.enlace.startsWith('/uploads');
    const href = local ? assetUrl(esc(p.enlace)) : esc(p.enlace);
    actions.push(`<a class="btn btn-outline btn-sm" href="${href}" target="_blank" rel="noopener"><i class="fa-solid ${local ? 'fa-file-pdf' : 'fa-arrow-up-right-from-square'}"></i> ${local ? 'Informe' : 'Ver'}</a>`);
  }
  return actions;
}

export function cardHtml(p: Proyecto): string {
  const tags = splitTags(p.tecnologias).slice(0, 4).map((t) => `<span>${esc(t)}</span>`).join('');
  const admin = adminButtons(p);
  return `<article class="card">
    <a class="media" href="${projectUrl(p.id)}" aria-label="Ver detalle de ${esc(p.titulo)}">${mediaHtml(p)}${p.archivo ? '<span class="leds"><i></i><i></i><i></i></span>' : ''}</a>
    <div class="body"><span class="kicker">${esc(p.categoria)}</span><h3>${esc(p.titulo)}</h3><p>${esc(p.descripcion)}</p>
    <div class="tags">${tags}</div>
    <div class="actions"><a class="btn btn-outline btn-sm" href="${projectUrl(p.id)}">Ver detalle</a>${p.demo ? `<button class="btn btn-primary btn-sm" data-demo="${p.id}"><i class="fa-solid fa-flask"></i> Demo</button>` : ''}${p.topologia ? `<button class="btn btn-primary btn-sm" data-topo="${p.id}"><i class="fa-solid fa-diagram-project"></i> Topología</button>` : ''}${admin}</div></div></article>`;
}
