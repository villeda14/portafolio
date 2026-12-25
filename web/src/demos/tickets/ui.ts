import { esc } from '../../utils/html';
import { borrar, cargar, guardar, hora } from '../shared';
import { PROBLEMAS, SOLICITANTES, ticketsIniciales } from './data';
import { DOCS_HTML } from './docs';
import {
  ACCION_LABEL, CATEGORIAS, INGENIEROS, LIMITE_SIN_CONFIRMAR, PESTANAS, TIPOS_ATENCION, TIPOS_CIERRE, YO_IT, YO_SOLICITANTE,
  accionesDe, atender, cancelar, confirmar, contar, crear, duracion, filtrarPestana, finalizar, hace, noConforme, promedioSolucion,
  reasignar, seguimiento, siguienteId, sinConfirmar, visible,
  type Accion, type Categoria, type EstadoTk, type Resultado, type Rol, type Ticket,
} from './model';

const STORAGE = 'demo-tickets-v1';
const ESTADO_LABEL: Record<EstadoTk, string> = { nuevo: 'Por atender', atencion: 'En atención', finalizado: 'Sin confirmar', cerrado: 'Cerrado', cancelado: 'Cancelado' };
const ICONO: Record<Accion, string> = { ver: 'eye', cancelar: 'ban', conforme: 'face-smile', 'no-conforme': 'face-frown', atender: 'headset', seguimiento: 'comment-dots', finalizar: 'flag-checkered', reasignar: 'people-arrows' };

type Modal = null
  | { t: 'nuevo' }
  | { t: 'detalle'; id: number }
  | { t: 'atender' | 'seguimiento' | 'finalizar' | 'reasignar' | 'noconforme' | 'estrellas'; id: number };

interface Saved { tickets: Ticket[]; rol: Rol; pestana: Record<Rol, string>; supervisor: boolean }

const al = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)];
const fechaHora = (ms: number) => new Date(ms).toLocaleString('es-GT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Monta la demo dentro de `root` y devuelve una función para desmontarla. */
export function mountTickets(root: HTMLElement): () => void {
  const ac = new AbortController();
  let tickets = ticketsIniciales();
  let rol: Rol = 'solicitante';
  let pestana: Record<Rol, string> = { solicitante: 'sin-confirmar', it: 'por-atender' };
  let supervisor = false;
  let tab: 'demo' | 'doc' = 'demo';
  let modal: Modal = null;
  let menu: null | { id: number; top: number; left: number } = null;
  let error = '';
  let estrellas = 0;
  let vivo = false;
  let tic = 0;
  let log: string[] = [];

  const s = cargar<Saved>(STORAGE);
  if (s && Array.isArray(s.tickets) && s.pestana) { tickets = s.tickets; rol = s.rol; pestana = s.pestana; supervisor = s.supervisor; }

  const usuario = () => (rol === 'solicitante' ? YO_SOLICITANTE : YO_IT);
  const persistir = () => guardar(STORAGE, { tickets, rol, pestana, supervisor } satisfies Saved);
  const anotar = (t: string) => { log = [`${hora()} · ${t}`, ...log].slice(0, 7); };
  const lista = () => filtrarPestana(tickets, rol, pestana[rol], usuario(), supervisor);
  const por = (id: number) => tickets.find((t) => t.id === id);
  /** Con la simulación apagada los tickets nuevos se asignan a quien usa la demo (rol IT); encendida, a otro ingeniero. */
  const asignarNuevo = () => (vivo ? al(INGENIEROS.filter((i) => i !== YO_IT)) : YO_IT);

  /* ----- piezas de la vista ----- */

  function kpiInner(): string {
    // las cifras siguen lo que esta persona puede ver, igual que las pestañas
    const mios = tickets.filter((t) => visible(t, rol, usuario(), supervisor));
    const n = (e: EstadoTk) => mios.filter((t) => t.estado === e).length;
    const p = promedioSolucion(mios);
    const k = (v: string | number, l: string) => `<div><b>${v}</b><span>${l}</span></div>`;
    return `${k(n('nuevo'), 'Por atender')}${k(n('atencion'), 'En atención')}${k(n('finalizado'), 'Sin confirmar')}${k(n('cerrado'), 'Cerrados')}${k(p === null ? '—' : duracion(p), 'Tiempo medio de solución')}`;
  }

  function tablaInner(): string {
    const ts = lista();
    const ahora = Date.now();
    const verSolic = rol === 'it';
    const filas = ts.map((t) => `<tr data-id="${t.id}">
      <td class="mono">#${t.id}</td>
      <td><b class="tk-asunto">${esc(t.asunto)}</b><small>${t.categoria}${t.adjuntos.length ? ` · <i class="fa-solid fa-paperclip"></i> ${t.adjuntos.length}` : ''}${t.origen ? ` · relacionado con #${t.origen}` : ''}</small></td>
      <td>${esc(verSolic ? t.solicitante : t.asignado)}</td>
      <td><span class="tk-badge e-${t.estado}">${ESTADO_LABEL[t.estado]}</span></td>
      <td class="tk-age" data-age="${t.creado}">${hace(t.creado, ahora)}</td>
      <td class="opt"><button class="gv-dots" data-dots="${t.id}" aria-label="Opciones del ticket ${t.id}" aria-haspopup="menu"><i class="fa-solid fa-ellipsis-vertical"></i></button></td></tr>`).join('');
    const vacio = { 'sin-confirmar': 'No tienes tickets esperando tu confirmación.', gestion: 'No tienes tickets en gestión.', cerrados: 'Aún no hay tickets cerrados.', 'por-atender': 'La cola está vacía: ¡todo atendido!', atencion: 'No tienes tickets en atención.', finalizados: 'Todavía no hay tickets finalizados.' }[pestana[rol]];
    return `<div class="oc-scroll"><table class="oc-table gv-table tk-table"><thead><tr><th>No.</th><th>Asunto</th><th>${verSolic ? 'Solicitante' : 'Asignado a'}</th><th>Estado</th><th>Abierto</th><th class="opt"></th></tr></thead>
      <tbody>${filas || `<tr><td colspan="6"><p class="oc-empty">${vacio}</p></td></tr>`}</tbody></table></div>`;
  }

  function pestanasInner(): string {
    return PESTANAS[rol].map((p) => `<button role="tab" aria-selected="${pestana[rol] === p.id}" data-pest="${p.id}">${p.label} <span class="tk-count">${contar(tickets, rol, p.id, usuario(), supervisor)}</span></button>`).join('');
  }

  const logInner = () => (log.length ? `<ul class="oc-log gv-log">${log.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '<p class="oc-hint">Aquí aparecen los movimientos de los tickets.</p>');

  function menuInner(): string {
    if (!menu) return '';
    const t = por(menu.id);
    if (!t) return '';
    return `<div class="gv-menu" role="menu" style="top:${menu.top}px;left:${menu.left}px">${accionesDe(t, rol).map((a) =>
      `<button role="menuitem" data-acc="${a}" data-id="${t.id}"><i class="fa-solid fa-${ICONO[a]}"></i> ${ACCION_LABEL[a]}</button>`).join('')}</div>`;
  }

  const err = () => (error ? `<p class="oc-errors" role="alert">${esc(error)}</p>` : '');
  const cerrar = '<button data-act="cerrar" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button>';
  const campos = (c: { l: string; i: string; h: string; full?: boolean }[]) => c.map((x) => `<label class="${x.full ? 'full' : ''}">${x.l}${x.h}</label>`).join('');
  const opciones = (xs: readonly string[]) => xs.map((x) => `<option>${esc(x)}</option>`).join('');

  function detalleHtml(t: Ticket): string {
    const segs = t.seguimientos.filter((x) => rol === 'it' || x.tipo === 'publico');
    const acciones = accionesDe(t, rol).filter((a) => a !== 'ver');
    const dato = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`;
    return `<div class="oc-box tk-wide"><div class="oc-head"><h4>Ticket #${t.id}</h4>${cerrar}</div>
      <div class="tk-top"><b>${esc(t.asunto)}</b><span class="tk-badge e-${t.estado}">${ESTADO_LABEL[t.estado]}</span></div>
      <dl class="tk-dl">${dato('Solicitante', esc(t.solicitante))}${dato('Asignado a', esc(t.asignado))}${dato('Categoría', t.categoria)}${dato('Abierto', fechaHora(t.creado))}
        ${t.atendido ? dato('Atendido', `${fechaHora(t.atendido)} · ${esc(t.tipoAtencion ?? '')}`) : ''}${t.finalizado ? dato('Finalizado', `${fechaHora(t.finalizado)} · ${esc(t.tipoCierre ?? '')}`) : ''}
        ${t.estrellas ? dato('Calificación', `<span class="tk-stars on">${'★'.repeat(t.estrellas)}</span><span class="tk-stars">${'★'.repeat(5 - t.estrellas)}</span>`) : ''}${t.origen ? dato('Relacionado con', `#${t.origen}`) : ''}</dl>
      <p class="tk-desc">${esc(t.descripcion)}</p>
      ${t.adjuntos.length ? `<div class="tk-files">${t.adjuntos.map((a) => `<span><i class="fa-solid fa-paperclip"></i> ${esc(a)}</span>`).join('')}</div>` : ''}
      ${t.solucion ? `<div class="tk-sol"><b>Solución</b><p>${esc(t.solucion)}</p></div>` : ''}
      <h4>Seguimientos</h4>
      ${segs.length ? `<ol class="oc-log">${segs.map((x) => `<li><b>${esc(x.autor)}</b> ${x.tipo === 'tecnico' ? '<span class="tk-badge e-tecnico">técnico</span>' : ''} <small>${fechaHora(x.fecha)}${rol === 'it' ? ` · ${duracion(x.minutos)}` : ''}</small><em>${esc(x.mensaje)}</em></li>`).join('')}</ol>` : '<p class="oc-hint">Sin seguimientos todavía.</p>'}
      <div class="oc-btns">${acciones.map((a) => `<button class="oc-btn ${a === 'conforme' || a === 'finalizar' || a === 'atender' ? 'primary' : a === 'cancelar' || a === 'no-conforme' ? 'danger' : ''}" data-acc="${a}" data-id="${t.id}"><i class="fa-solid fa-${ICONO[a]}"></i> ${ACCION_LABEL[a]}</button>`).join('')}</div></div>`;
  }

  function modalInner(): string {
    if (!modal) return '';
    const caja = (titulo: string, cuerpo: string, ok: string, nota = '') => `<div class="oc-box"><div class="oc-head"><h4>${titulo}</h4>${cerrar}</div>${nota ? `<p class="oc-hint">${nota}</p>` : ''}<div class="oc-form">${cuerpo}</div>${err()}
      <div class="oc-btns"><button class="oc-btn" data-act="cerrar">Cancelar</button><button class="oc-btn primary" data-act="enviar">${ok}</button></div></div>`;
    let c = '';
    if (modal.t === 'detalle') { const t = por(modal.id); c = t ? detalleHtml(t) : ''; }
    else if (modal.t === 'nuevo') {
      c = caja('Nuevo ticket', campos([
        { l: 'Asunto', i: 'asunto', h: '<input data-i="asunto" maxlength="90" placeholder="Ej. No abre el sistema de compras" autocomplete="off">', full: true },
        { l: 'Categoría', i: 'cat', h: `<select data-i="cat">${opciones(CATEGORIAS)}</select>` },
        { l: 'Adjuntos (opcional)', i: 'files', h: '<input data-i="files" type="file" multiple>' },
        { l: 'Descripción', i: 'desc', h: '<textarea data-i="desc" rows="4" placeholder="¿Qué pasó? ¿Desde cuándo?"></textarea>', full: true },
      ]), 'Enviar ticket', `Sin confirmar: ${sinConfirmar(tickets, YO_SOLICITANTE)} de ${LIMITE_SIN_CONFIRMAR} permitidos. Los archivos no se suben: la demo sólo guarda su nombre.`);
    } else if (modal.t === 'atender') {
      c = caja(`Atender #${modal.id}`, campos([{ l: 'Tipo de atención', i: 'tipo', h: `<select data-i="tipo">${opciones(TIPOS_ATENCION)}</select>`, full: true }]), 'Atender', 'El ticket pasa a "En atención" y se registra la hora.');
    } else if (modal.t === 'seguimiento') {
      c = caja(`Seguimiento a #${modal.id}`, campos([
        { l: 'Tipo', i: 'tipo', h: '<select data-i="tipo"><option value="publico">Público (lo ve quien reportó)</option><option value="tecnico">Técnico (sólo soporte)</option></select>' },
        { l: 'Tiempo invertido (min)', i: 'min', h: '<input data-i="min" type="number" min="0" max="1440" value="15">' },
        { l: 'Mensaje', i: 'msg', h: '<textarea data-i="msg" rows="3" placeholder="¿Qué hiciste? ¿Qué sigue?"></textarea>', full: true },
      ]), 'Guardar seguimiento', 'Un seguimiento no se puede editar ni borrar.');
    } else if (modal.t === 'finalizar') {
      c = caja(`Finalizar #${modal.id}`, campos([
        { l: 'Tipo de cierre', i: 'cierre', h: `<select data-i="cierre">${opciones(TIPOS_CIERRE)}</select>`, full: true },
        { l: 'Solución', i: 'sol', h: '<textarea data-i="sol" rows="4" placeholder="Describe cómo se resolvió"></textarea>', full: true },
      ]), 'Finalizar', 'Quien reportó recibe un aviso y debe confirmar o decir que no está conforme.');
    } else if (modal.t === 'reasignar') {
      const t = por(modal.id);
      c = caja(`Reasignar #${modal.id}`, campos([{ l: 'Ingeniero', i: 'ing', h: `<select data-i="ing">${opciones(INGENIEROS.filter((i) => i !== t?.asignado))}</select>`, full: true }]), 'Reasignar');
    } else if (modal.t === 'noconforme') {
      c = caja(`No estoy conforme con #${modal.id}`, campos([{ l: '¿Qué faltó resolver?', i: 'motivo', h: '<textarea data-i="motivo" rows="4"></textarea>', full: true }]), 'Abrir ticket relacionado', 'Se cierra este ticket y se abre uno nuevo vinculado al original.');
    } else if (modal.t === 'estrellas') {
      c = `<div class="oc-box"><div class="oc-head"><h4>¿Cómo fue la atención? · #${modal.id}</h4>${cerrar}</div>
        <div class="tk-rate" role="radiogroup" aria-label="Calificación">${[1, 2, 3, 4, 5].map((n) => `<button data-star="${n}" class="${n <= estrellas ? 'on' : ''}" role="radio" aria-checked="${n === estrellas}" aria-label="${n} estrellas">★</button>`).join('')}</div>${err()}
        <div class="oc-btns"><button class="oc-btn" data-act="cerrar">Cancelar</button><button class="oc-btn primary" data-act="enviar">Estoy conforme y cierro el ticket</button></div></div>`;
    }
    return `<div class="oc-modal" role="dialog" aria-modal="true">${c}</div>`;
  }

  function render(foco?: string) {
    const x = root.querySelector<HTMLElement>('.oc-scroll')?.scrollLeft ?? 0;
    root.innerHTML = `<div class="oc tk-demo">
      <div class="oc-tabs" role="tablist"><button role="tab" aria-selected="${tab === 'demo'}" data-tab="demo">Demo interactiva</button><button role="tab" aria-selected="${tab === 'doc'}" data-tab="doc">Cómo funciona</button></div>
      ${tab === 'doc' ? `<div class="oc-doc">${DOCS_HTML}</div>` : `
      <div class="oc-bar"><div class="tk-roles" role="group" aria-label="Ver como"><span class="oc-hint">Ver como:</span>
          <button class="oc-btn ${rol === 'solicitante' ? 'primary' : ''}" data-rol="solicitante" aria-pressed="${rol === 'solicitante'}"><i class="fa-solid fa-user"></i> Solicitante</button>
          <button class="oc-btn ${rol === 'it' ? 'primary' : ''}" data-rol="it" aria-pressed="${rol === 'it'}"><i class="fa-solid fa-headset"></i> Soporte IT</button>
          ${rol === 'it' ? `<label class="tk-sup"><input type="checkbox" data-f="sup" ${supervisor ? 'checked' : ''}> Supervisor (ve todo)</label>` : ''}</div>
        <div class="oc-btns"><button class="oc-btn ${vivo ? 'primary' : ''}" data-act="vivo" aria-pressed="${vivo}"><i class="fa-solid fa-satellite-dish"></i> Simulación en vivo: ${vivo ? 'ON' : 'OFF'}</button>
          <button class="oc-btn" data-act="reiniciar"><i class="fa-solid fa-rotate-left"></i> Reiniciar</button></div></div>
      <div class="oc-card tk-kpi" data-r="kpi">${kpiInner()}</div>
      <div class="oc-card"><div class="oc-head"><div class="oc-tabs tk-tabs" role="tablist" data-r="pest">${pestanasInner()}</div>
        ${rol === 'solicitante' ? '<button class="oc-btn primary" data-act="nuevo"><i class="fa-solid fa-plus"></i> Nuevo ticket</button>' : `<span class="oc-hint">Sesión: ${usuario()}</span>`}</div>
        <div data-r="tabla">${tablaInner()}</div></div>
      <div class="oc-card"><h4>Actividad</h4><div data-r="log">${logInner()}</div></div>
      <div data-r="menu">${menuInner()}</div>`}
      ${tab === 'demo' ? `<div data-r="modal">${modalInner()}</div>` : ''}
    </div>`;
    const sc = root.querySelector<HTMLElement>('.oc-scroll');
    if (sc) sc.scrollLeft = x;
    if (foco) root.querySelector<HTMLElement>(foco)?.focus();
  }

  const region = (r: string, html: string) => { const el = root.querySelector(`[data-r="${r}"]`); if (el) el.innerHTML = html; };
  function refrescar() {
    const x = root.querySelector<HTMLElement>('.oc-scroll')?.scrollLeft ?? 0;
    region('kpi', kpiInner()); region('pest', pestanasInner()); region('tabla', tablaInner()); region('log', logInner()); region('menu', menuInner());
    if (modal?.t === 'detalle') region('modal', modalInner());
    const sc = root.querySelector<HTMLElement>('.oc-scroll'); if (sc) sc.scrollLeft = x;
  }

  /* ----- acciones ----- */

  const valor = (i: string) => (root.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[data-i="${i}"]`)?.value ?? '').trim();

  /** Aplica el resultado de una operación; si falla muestra el error dentro del modal. */
  function resolver(r: Resultado, mensaje: string, cierra = true): boolean {
    if (!r.ok) { error = r.errores.join(' '); region('modal', modalInner()); return false; }
    tickets = r.tickets; error = ''; if (cierra) modal = null;
    anotar(mensaje); persistir(); region('modal', modalInner()); refrescar();
    return true;
  }

  function abrirAccion(a: Accion, id: number) {
    menu = null; region('menu', ''); error = ''; estrellas = 0;
    if (a === 'ver') modal = { t: 'detalle', id };
    else if (a === 'cancelar') { resolver(cancelar(tickets, id, YO_SOLICITANTE), `Cancelaste el ticket #${id}`); return; }
    else if (a === 'conforme') modal = { t: 'estrellas', id };
    else if (a === 'no-conforme') modal = { t: 'noconforme', id };
    else modal = { t: a, id };
    region('modal', modalInner());
    root.querySelector<HTMLElement>('[data-i]')?.focus();
  }

  function enviar() {
    if (!modal) return;
    const ahora = Date.now();
    switch (modal.t) {
      case 'nuevo': {
        const archivos = [...(root.querySelector<HTMLInputElement>('[data-i="files"]')?.files ?? [])].map((f) => f.name);
        const id = siguienteId(tickets), asignado = asignarNuevo();
        resolver(crear(tickets, { asunto: valor('asunto'), descripcion: valor('desc'), categoria: valor('cat') as Categoria, adjuntos: archivos }, YO_SOLICITANTE, ahora, id, asignado), `Abriste el ticket #${id} (asignado a ${asignado})`);
        break;
      }
      case 'atender': resolver(atender(tickets, modal.id, valor('tipo'), ahora), `${YO_IT} atendió el ticket #${modal.id}`); break;
      case 'seguimiento': resolver(seguimiento(tickets, modal.id, { tipo: valor('tipo') as 'publico' | 'tecnico', mensaje: valor('msg'), minutos: Number(valor('min')) }, YO_IT, ahora, ahora), `Seguimiento agregado a #${modal.id}`); break;
      case 'finalizar': resolver(finalizar(tickets, modal.id, { tipoCierre: valor('cierre'), solucion: valor('sol') }, ahora), `${YO_IT} finalizó el ticket #${modal.id}: ${YO_SOLICITANTE} debe confirmar`); break;
      case 'reasignar': resolver(reasignar(tickets, modal.id, valor('ing')), `Ticket #${modal.id} reasignado a ${valor('ing')}`); break;
      case 'estrellas': resolver(confirmar(tickets, modal.id, estrellas, YO_SOLICITANTE), `Confirmaste #${modal.id} con ${estrellas} estrella(s): ticket cerrado`); break;
      case 'noconforme': {
        const id = siguienteId(tickets), asignado = asignarNuevo();
        resolver(noConforme(tickets, modal.id, valor('motivo'), YO_SOLICITANTE, ahora, id, asignado), `No quedaste conforme con #${modal.id}: se abrió el ticket #${id}`);
        break;
      }
      default: break;
    }
  }

  /** Paso de la simulación: llegan tickets y los otros ingenieros trabajan los suyos. */
  function paso() {
    const ahora = Date.now();
    if (Math.random() < 0.4) {
      const p = al(PROBLEMAS), quien = al(SOLICITANTES), asignado = al(INGENIEROS), id = siguienteId(tickets);
      const r = crear(tickets, { ...p, adjuntos: [] }, quien, ahora, id, asignado);
      if (r.ok) { tickets = r.tickets; anotar(`${quien} abrió el ticket #${id} → ${asignado}`); }
    }
    for (const t of [...tickets]) {
      if (t.asignado === YO_IT) continue; // lo que es tuyo lo atiendes tú
      if (t.estado === 'nuevo' && ahora - t.creado > 5000) {
        const r = atender(tickets, t.id, al(TIPOS_ATENCION), ahora);
        if (r.ok) { tickets = r.tickets; anotar(`${t.asignado} atendió el ticket #${t.id}`); }
      } else if (t.estado === 'atencion' && t.atendido) {
        const edad = ahora - t.atendido;
        if (!t.seguimientos.length && edad > 3500) {
          const r = seguimiento(tickets, t.id, { tipo: 'publico', mensaje: 'Estoy revisando tu caso, te aviso en unos minutos.', minutos: 10 }, t.asignado, ahora, ahora + t.id);
          if (r.ok) { tickets = r.tickets; anotar(`${t.asignado} dejó un seguimiento en #${t.id}`); }
        } else if (edad > 8000) {
          const r = finalizar(tickets, t.id, { tipoCierre: 'Solucionado', solucion: 'Se aplicó la corrección y se verificó que todo funciona.' }, ahora);
          if (r.ok) { tickets = r.tickets; anotar(`${t.asignado} finalizó el ticket #${t.id}${t.solicitante === YO_SOLICITANTE ? `: ${YO_SOLICITANTE} debe confirmar` : ''}`); }
        }
      }
    }
    persistir(); refrescar();
  }

  const ticker = window.setInterval(() => {
    const ahora = Date.now();
    root.querySelectorAll<HTMLElement>('[data-age]').forEach((el) => { el.textContent = hace(Number(el.dataset.age), ahora); });
    if (vivo && ++tic % 3 === 0) paso();
  }, 1000);

  /* ----- eventos (con AbortController: al desmontar se quitan todos) ----- */

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.f === 'sup') { supervisor = t.checked; persistir(); refrescar(); }
  }, { signal: ac.signal });

  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (menu && !target.closest('.gv-menu, [data-dots]')) { menu = null; region('menu', ''); }
    const b = target.closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.tab) { tab = d.tab as typeof tab; modal = null; menu = null; render(); return; }
    if (d.rol) { rol = d.rol as Rol; modal = null; menu = null; persistir(); render(); return; }
    if (d.pest) { pestana[rol] = d.pest; persistir(); refrescar(); return; }
    if (d.star) { estrellas = Number(d.star); error = ''; region('modal', modalInner()); return; }
    if (d.dots) {
      const id = Number(d.dots);
      if (menu?.id === id) { menu = null; region('menu', ''); return; }
      const oc = root.querySelector<HTMLElement>('.oc')!.getBoundingClientRect(), r = b.getBoundingClientRect();
      menu = { id, top: r.bottom - oc.top + 4, left: Math.max(8, r.right - oc.left - 190) };
      region('menu', menuInner()); return;
    }
    if (d.acc) { abrirAccion(d.acc as Accion, Number(d.id)); return; }
    switch (d.act) {
      case 'nuevo': modal = { t: 'nuevo' }; error = ''; region('modal', modalInner()); root.querySelector<HTMLElement>('[data-i="asunto"]')?.focus(); break;
      case 'cerrar': modal = null; error = ''; region('modal', ''); break;
      case 'enviar': enviar(); break;
      case 'vivo': vivo = !vivo; anotar(vivo ? 'Simulación en vivo: llegan tickets y otros ingenieros trabajan' : 'Simulación en vivo detenida'); render('[data-act="vivo"]'); break;
      case 'reiniciar': vivo = false; tickets = ticketsIniciales(); log = []; modal = null; menu = null; pestana = { solicitante: 'sin-confirmar', it: 'por-atender' }; supervisor = false; borrar(STORAGE); render(); break;
    }
  }, { signal: ac.signal });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (menu || modal)) { menu = null; modal = null; error = ''; region('menu', ''); region('modal', ''); }
  }, { signal: ac.signal });

  render();
  return () => { ac.abort(); clearInterval(ticker); root.innerHTML = ''; };
}
