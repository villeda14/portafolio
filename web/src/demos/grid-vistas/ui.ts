import { esc } from '../../utils/html';
import { borrar, cargar, guardar, hora, q } from '../shared';
import { NOMBRES_OTROS_USUARIOS, generarFilas } from './data';
import { DOCS_HTML } from './docs';
import {
  COLUMNAS, OPCION_LABEL, TAMANOS, TODAS, actualizarVista, aCSV, alternarColumna, alternarOrden, aplicarOpcion, consultar, def,
  ejemploJSON, eliminarVista, guardarComo, moverColumna, opcionesDeFila, paginar, puedeMasivo, vistaModificada, vistasIniciales,
  type ColKey, type Estado, type Fila, type Opcion, type Vista,
} from './model';

const STORAGE = 'demo-grid-vistas-v1';
const ESTADOS: Estado[] = ['Pendiente', 'Aprobada', 'Rechazada', 'Pagada'];
const ICONO_OP: Record<Opcion, string> = { ver: 'eye', aprobar: 'check', rechazar: 'xmark', pagar: 'money-check-dollar' };
const VERBO: Record<Opcion, string> = { ver: 'abrió', aprobar: 'aprobó', rechazar: 'rechazó', pagar: 'registró el pago de' };
const VERBO_TU: Record<Opcion, string> = { ver: 'abriste', aprobar: 'aprobaste', rechazar: 'rechazaste', pagar: 'registraste el pago de' };

interface Saved { filas: Fila[]; vistas: Vista[]; vistaId: string; actual: Vista }

const clonar = (v: Vista): Vista => ({ ...v, columnas: [...v.columnas], orden: v.orden ? { ...v.orden } : null });
const fechaCorta = (iso: string) => iso.split('-').reverse().join('/');

/** Monta la demo dentro de `root` y devuelve una función para desmontarla. */
export function mountGridVistas(root: HTMLElement): () => void {
  const ac = new AbortController();
  const timers = new Set<number>();
  let vivo: number | null = null;

  let filas = generarFilas();
  let vistas = vistasIniciales();
  let vistaId = 'base';
  let actual = clonar(vistas[0]);
  let pagina = 1;
  let sel = new Set<number>();
  let menu: null | { id: number; top: number; left: number } = null;
  let modal: null | 'columnas' | 'guardar' = null;
  let detalle: Fila | null = null;
  let error = '';
  let cargando = false;
  let verJson = false;
  let tab: 'demo' | 'doc' = 'demo';
  let log: string[] = [];
  const flash = new Set<number>();

  const s = cargar<Saved>(STORAGE);
  if (s && Array.isArray(s.filas) && Array.isArray(s.vistas) && s.actual && s.vistas.some((v) => v.id === s.vistaId)) {
    filas = s.filas; vistas = s.vistas; vistaId = s.vistaId; actual = s.actual;
  }

  const guardada = () => vistas.find((v) => v.id === vistaId) ?? vistas[0];
  const modificada = () => vistaModificada(guardada(), actual);
  const persistir = () => guardar(STORAGE, { filas, vistas, vistaId, actual } satisfies Saved);
  const anotar = (t: string) => { log = [`${hora()} · ${t}`, ...log].slice(0, 6); };
  const consulta = () => consultar(filas, actual);
  const pag = () => paginar(consulta(), pagina, actual.tam);

  /* ----- piezas de la vista ----- */

  function metaInner(): string {
    const g = guardada(), mod = modificada();
    return `<label class="gv-vista">Vista<select data-f="vista">${vistas.map((v) => `<option value="${v.id}" ${v.id === vistaId ? 'selected' : ''}>${esc(v.nombre)}${v.sistema ? '' : ' ★'}</option>`).join('')}</select></label>
      ${mod ? '<span class="gv-mod"><i class="fa-solid fa-circle"></i> modificada</span>' : '<span class="gv-mod ok"><i class="fa-solid fa-circle-check"></i> guardada</span>'}
      <div class="oc-btns">
        <button class="oc-btn" data-act="columnas"><i class="fa-solid fa-table-columns"></i> Columnas</button>
        <button class="oc-btn" data-act="guardar-como"><i class="fa-solid fa-floppy-disk"></i> Guardar como…</button>
        <button class="oc-btn" data-act="actualizar-vista" ${mod && !g.sistema ? '' : 'disabled'} title="${g.sistema ? 'Las vistas de la pantalla no se modifican: usa Guardar como…' : ''}"><i class="fa-solid fa-rotate"></i> Actualizar vista</button>
        <button class="oc-btn danger" data-act="eliminar-vista" ${g.sistema ? 'disabled' : ''}><i class="fa-solid fa-trash"></i> Eliminar</button>
      </div>`;
  }

  const celda = (f: Fila, k: ColKey): string => {
    if (k === 'monto') return `<td class="n">${q(f.monto)}</td>`;
    if (k === 'fecha') return `<td>${fechaCorta(f.fecha)}</td>`;
    if (k === 'estado') return `<td><span class="gv-badge e-${f.estado.toLowerCase()}">${f.estado}</span></td>`;
    if (k === 'id') return `<td class="mono">#${f.id}</td>`;
    return `<td>${esc(f[k])}</td>`;
  };

  function tablaInner(): string {
    const r = pag();
    const elegidas = filas.filter((f) => sel.has(f.id));
    const total = consulta().length;
    const masivo = (op: Opcion) => `<button class="oc-btn ${op === 'rechazar' ? 'danger' : ''}" data-masivo="${op}" ${puedeMasivo(elegidas, op) ? '' : 'disabled'}><i class="fa-solid fa-${ICONO_OP[op]}"></i> ${OPCION_LABEL[op]}</button>`;
    const flecha = (k: ColKey) => (actual.orden?.col === k ? `<i class="fa-solid fa-arrow-${actual.orden.dir === 'asc' ? 'up' : 'down'}-long"></i>` : '<i class="fa-solid fa-sort gv-off"></i>');
    const todasMarcadas = r.items.length > 0 && r.items.every((f) => sel.has(f.id));
    const filasHtml = r.items.map((f) => `<tr data-id="${f.id}" class="${sel.has(f.id) ? 'sel' : ''} ${flash.has(f.id) ? 'flash' : ''}">
        <td class="chk"><input type="checkbox" data-sel="${f.id}" ${sel.has(f.id) ? 'checked' : ''} aria-label="Seleccionar solicitud ${f.id}"></td>
        ${actual.columnas.map((k) => celda(f, k)).join('')}
        <td class="opt"><button class="gv-dots" data-dots="${f.id}" aria-label="Opciones de la solicitud ${f.id}" aria-haspopup="menu"><i class="fa-solid fa-ellipsis-vertical"></i></button></td></tr>`).join('');
    return `<div class="gv-bulk"><span>${elegidas.length ? `<b>${elegidas.length}</b> seleccionada(s)` : 'Selecciona filas para habilitar las acciones masivas'}</span>
        <div class="oc-btns">${masivo('aprobar')}${masivo('rechazar')}${masivo('pagar')}${elegidas.length ? '<button class="oc-btn" data-act="limpiar">Limpiar</button>' : ''}</div></div>
      <div class="oc-scroll ${cargando ? 'gv-loading' : ''}"><table class="oc-table gv-table"><thead><tr>
        <th class="chk"><input type="checkbox" data-all ${todasMarcadas ? 'checked' : ''} aria-label="Seleccionar la página"></th>
        ${actual.columnas.map((k) => `<th class="${def(k).tipo === 'numero' && k !== 'id' ? 'n' : ''}"><button class="gv-th" data-sort="${k}">${def(k).label} ${flecha(k)}</button></th>`).join('')}
        <th class="opt"></th></tr></thead>
        <tbody>${filasHtml || `<tr><td colspan="${actual.columnas.length + 2}"><p class="oc-empty">Ninguna solicitud coincide con la vista actual.</p></td></tr>`}</tbody></table></div>
      <div class="gv-pager"><span class="oc-hint">${total} registro(s) · página ${r.pagina} de ${r.paginas}</span>
        <div class="oc-btns"><button class="oc-btn" data-pag="-1" ${r.pagina <= 1 ? 'disabled' : ''} aria-label="Página anterior"><i class="fa-solid fa-chevron-left"></i></button>
        <button class="oc-btn" data-pag="1" ${r.pagina >= r.paginas ? 'disabled' : ''} aria-label="Página siguiente"><i class="fa-solid fa-chevron-right"></i></button></div></div>`;
  }

  const jsonInner = () => (verJson
    ? `<pre class="gv-pre">${esc(ejemploJSON(pag().items, pag().pagina, consulta().length))}</pre><p class="oc-hint">Formato ilustrativo: cada fila lleva una bandera para decidir si se dibuja el menú de tres puntos.</p>` : '');

  const logInner = () => (log.length ? `<ul class="oc-log gv-log">${log.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '<p class="oc-hint">Aquí aparecen las acciones y los refrescos de la cuadrícula.</p>');

  function menuInner(): string {
    if (!menu) return '';
    const f = filas.find((x) => x.id === menu!.id);
    if (!f) return '';
    return `<div class="gv-menu" role="menu" style="top:${menu.top}px;left:${menu.left}px">${opcionesDeFila(f).map((op) =>
      `<button role="menuitem" data-op="${op}" data-id="${f.id}"><i class="fa-solid fa-${ICONO_OP[op]}"></i> ${OPCION_LABEL[op]}</button>`).join('')}</div>`;
  }

  function modalInner(): string {
    if (modal === 'columnas') {
      const ocultas = TODAS.filter((k) => !actual.columnas.includes(k));
      const fila = (k: ColKey, visible: boolean, i: number) => `<label class="gv-col"><input type="checkbox" data-col="${k}" ${visible ? 'checked' : ''}> <span>${def(k).label}</span>
        ${visible ? `<span class="gv-mv"><button type="button" data-mover="${k}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir"><i class="fa-solid fa-arrow-up"></i></button><button type="button" data-mover="${k}" data-d="1" ${i === actual.columnas.length - 1 ? 'disabled' : ''} aria-label="Bajar"><i class="fa-solid fa-arrow-down"></i></button></span>` : ''}</label>`;
      return `<div class="oc-modal" role="dialog" aria-modal="true"><div class="oc-box"><div class="oc-head"><h4>Configurar columnas</h4><button data-act="cerrar" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>
        <p class="oc-hint">Marca las columnas que quieres ver y cámbiales el orden. Siempre queda al menos una.</p>
        <div class="oc-pick gv-cols">${actual.columnas.map((k, i) => fila(k, true, i)).join('')}${ocultas.map((k) => fila(k, false, 0)).join('')}</div>
        <div class="oc-btns"><button class="oc-btn primary" data-act="cerrar">Listo</button></div></div></div>`;
    }
    if (modal === 'guardar') {
      return `<div class="oc-modal" role="dialog" aria-modal="true"><div class="oc-box"><div class="oc-head"><h4>Guardar vista como…</h4><button data-act="cerrar" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>
        <p class="oc-hint">Se guardan las columnas, el orden, los filtros y el tamaño de página que ves ahora.</p>
        <label class="gv-name">Nombre de la vista<input data-f="nombre" maxlength="60" placeholder="Ej. Pagos de Tecnología" autocomplete="off"></label>
        ${error ? `<p class="oc-errors" role="alert">${esc(error)}</p>` : ''}
        <div class="oc-btns"><button class="oc-btn" data-act="cerrar">Cancelar</button><button class="oc-btn primary" data-act="confirmar-guardar">Guardar</button></div></div></div>`;
    }
    return '';
  }

  function drawerInner(): string {
    if (!detalle) return '';
    const f = detalle;
    const fila = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`;
    return `<aside class="oc-drawer" role="dialog" aria-label="Detalle"><div class="oc-head"><h4>Solicitud #${f.id}</h4><button data-act="cerrar-detalle" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>
      <dl>${fila('Fecha', fechaCorta(f.fecha))}${fila('Proveedor', esc(f.proveedor))}${fila('Descripción', esc(f.descripcion))}${fila('Departamento', esc(f.depto))}${fila('Monto', q(f.monto))}
      ${fila('Estado', `<span class="gv-badge e-${f.estado.toLowerCase()}">${f.estado}</span>`)}${fila('Responsable', esc(f.responsable))}</dl></aside>`;
  }

  function render(foco?: string) {
    const scroll = root.querySelector<HTMLElement>('.oc-scroll')?.scrollLeft ?? 0;
    root.innerHTML = `<div class="oc gv-demo">
      <div class="oc-tabs" role="tablist"><button role="tab" aria-selected="${tab === 'demo'}" data-tab="demo">Demo interactiva</button><button role="tab" aria-selected="${tab === 'doc'}" data-tab="doc">Cómo funciona</button></div>
      ${tab === 'doc' ? `<div class="oc-doc">${DOCS_HTML}</div>` : `
      <div class="oc-bar"><span class="oc-hint">Solicitudes ficticias · las vistas se guardan sólo en tu navegador</span>
        <div class="oc-btns"><button class="oc-btn ${vivo !== null ? 'primary' : ''}" data-act="vivo" aria-pressed="${vivo !== null}"><i class="fa-solid fa-satellite-dish"></i> Simulación en vivo: ${vivo !== null ? 'ON' : 'OFF'}</button>
        <button class="oc-btn" data-act="reiniciar"><i class="fa-solid fa-rotate-left"></i> Reiniciar</button></div></div>
      <div class="oc-card gv-tools">
        <div class="gv-row"><div class="gv-search"><i class="fa-solid fa-magnifying-glass"></i><input type="search" data-f="q" value="${esc(actual.busqueda)}" placeholder="Buscar en las columnas visibles" aria-label="Buscar"></div>
          <label>Estado<select data-f="estado"><option value="">Todos</option>${ESTADOS.map((e) => `<option ${actual.estado === e ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
          <label>Filas<select data-f="tam">${TAMANOS.map((n) => `<option ${actual.tam === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <div class="oc-btns"><button class="oc-btn" data-act="refrescar"><i class="fa-solid fa-arrows-rotate ${cargando ? 'fa-spin' : ''}"></i> Actualizar</button><button class="oc-btn" data-act="csv"><i class="fa-solid fa-file-csv"></i> Exportar CSV</button></div></div>
        <div class="gv-row" data-r="meta">${metaInner()}</div></div>
      <div class="oc-card gv-grid" data-r="tabla">${tablaInner()}</div>
      <div class="oc-card"><div class="oc-head"><h4>Actividad de la cuadrícula</h4><button class="oc-btn" data-act="json">${verJson ? 'Ocultar' : 'Ver'} JSON del callback AJAX</button></div>
        <div data-r="json">${jsonInner()}</div><div data-r="log">${logInner()}</div></div>
      <div data-r="menu">${menuInner()}</div>`}
      ${tab === 'demo' ? `<div data-r="modal">${modalInner()}</div><div data-r="drawer">${drawerInner()}</div>` : ''}
    </div>`;
    const sc = root.querySelector<HTMLElement>('.oc-scroll');
    if (sc) sc.scrollLeft = scroll;
    if (foco) root.querySelector<HTMLElement>(foco)?.focus();
  }

  const region = (r: string, html: string) => { const el = root.querySelector(`[data-r="${r}"]`); if (el) el.innerHTML = html; };
  /** Repinta la tabla sin perder el desplazamiento horizontal. */
  function repintarTabla() {
    const x = root.querySelector<HTMLElement>('.oc-scroll')?.scrollLeft ?? 0;
    region('tabla', tablaInner());
    const n = root.querySelector<HTMLElement>('.oc-scroll');
    if (n) n.scrollLeft = x;
  }
  function refrescarTabla() { repintarTabla(); region('meta', metaInner()); region('json', jsonInner()); region('log', logInner()); region('menu', menuInner()); }

  /* ----- acciones ----- */

  function aplicarA(id: number, op: Opcion, quien = 'Tú') {
    const f = filas.find((x) => x.id === id);
    if (!f) return;
    if (op === 'ver') { detalle = f; menu = null; region('menu', ''); region('drawer', drawerInner()); return; }
    const nueva = aplicarOpcion(f, op);
    if (!nueva) return;
    filas = filas.map((x) => (x.id === id ? nueva : x));
    anotar(`${quien} ${quien === 'Tú' ? VERBO_TU[op] : VERBO[op]} la solicitud #${id}`);
    flash.add(id); const t = window.setTimeout(() => { flash.delete(id); timers.delete(t); const tr = root.querySelector(`tr[data-id="${id}"]`); tr?.classList.remove('flash'); }, 1400); timers.add(t);
    persistir();
  }

  function paso() {
    const candidatas = filas.filter((f) => opcionesDeFila(f).length > 1);
    if (!candidatas.length) return;
    const f = candidatas[Math.floor(Math.random() * candidatas.length)];
    const ops = opcionesDeFila(f).filter((o) => o !== 'ver');
    const op = ops[Math.floor(Math.random() * ops.length)];
    aplicarA(f.id, op, NOMBRES_OTROS_USUARIOS[Math.floor(Math.random() * NOMBRES_OTROS_USUARIOS.length)]);
    refrescarTabla();
  }

  function alternarVivo() {
    if (vivo !== null) { clearInterval(vivo); vivo = null; anotar('Simulación en vivo detenida'); }
    else { vivo = window.setInterval(paso, 2600); anotar('Simulación en vivo: otros usuarios empiezan a trabajar'); }
    render('[data-act="vivo"]');
  }

  function descargarCSV() {
    const csv = aCSV(consulta(), actual.columnas);
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'solicitudes.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    anotar(`CSV exportado: ${consulta().length} fila(s), ${actual.columnas.length} columna(s)`);
    region('log', logInner());
  }

  function refrescar() {
    if (cargando) return;
    cargando = true; render('[data-act="refrescar"]');
    const t = window.setTimeout(() => { timers.delete(t); cargando = false; anotar(`refreshGrid() → ${consulta().length} filas`); render(); }, 450);
    timers.add(t);
  }

  function cambioDeConfig() { pagina = 1; sel.clear(); persistir(); refrescarTabla(); }

  /* ----- eventos (con AbortController: al desmontar se quitan todos) ----- */

  root.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.f === 'q') { actual.busqueda = t.value; cambioDeConfig(); }
  }, { signal: ac.signal });

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    const d = t.dataset;
    if (d.f === 'estado') { actual.estado = t.value as Vista['estado']; cambioDeConfig(); return; }
    if (d.f === 'tam') { actual.tam = Number(t.value); cambioDeConfig(); return; }
    if (d.f === 'vista') { vistaId = t.value; actual = clonar(guardada()); pagina = 1; sel.clear(); anotar(`Vista "${guardada().nombre}" cargada`); persistir(); render('[data-f="vista"]'); return; }
    if (d.sel) { const id = Number(d.sel); if ((t as HTMLInputElement).checked) sel.add(id); else sel.delete(id); repintarTabla(); return; }
    if ('all' in d) { const ids = pag().items.map((f) => f.id); if ((t as HTMLInputElement).checked) ids.forEach((i) => sel.add(i)); else ids.forEach((i) => sel.delete(i)); repintarTabla(); return; }
    if (d.col) { actual.columnas = alternarColumna(actual.columnas, d.col as ColKey); persistir(); region('modal', modalInner()); refrescarTabla(); }
  }, { signal: ac.signal });

  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (menu && !target.closest('.gv-menu, [data-dots]')) { menu = null; region('menu', ''); }
    const b = target.closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.tab) { tab = d.tab as typeof tab; render(); return; }
    if (d.sort) { actual.orden = alternarOrden(actual.orden, d.sort as ColKey); cambioDeConfig(); return; }
    if (d.pag) { pagina += Number(d.pag); persistir(); refrescarTabla(); return; }
    if (d.dots) {
      const id = Number(d.dots);
      if (menu?.id === id) { menu = null; region('menu', ''); return; }
      const oc = root.querySelector<HTMLElement>('.oc')!.getBoundingClientRect(), r = b.getBoundingClientRect();
      menu = { id, top: r.bottom - oc.top + 4, left: Math.max(8, r.right - oc.left - 190) };
      region('menu', menuInner()); return;
    }
    if (d.op) { aplicarA(Number(d.id), d.op as Opcion); menu = null; refrescarTabla(); return; }
    if (d.masivo) {
      const op = d.masivo as Opcion;
      const elegidas = filas.filter((f) => sel.has(f.id));
      if (!puedeMasivo(elegidas, op)) return;
      elegidas.forEach((f) => aplicarA(f.id, op));
      anotar(`Acción masiva: ${OPCION_LABEL[op]} en ${elegidas.length} solicitud(es)`);
      sel.clear(); refrescarTabla(); return;
    }
    if (d.mover) { actual.columnas = moverColumna(actual.columnas, d.mover as ColKey, Number(d.d) as -1 | 1); persistir(); region('modal', modalInner()); refrescarTabla(); return; }
    switch (d.act) {
      case 'columnas': modal = 'columnas'; region('modal', modalInner()); break;
      case 'guardar-como': modal = 'guardar'; error = ''; region('modal', modalInner()); root.querySelector<HTMLElement>('[data-f="nombre"]')?.focus(); break;
      case 'cerrar': modal = null; region('modal', ''); break;
      case 'cerrar-detalle': detalle = null; region('drawer', ''); break;
      case 'confirmar-guardar': {
        const nombre = root.querySelector<HTMLInputElement>('[data-f="nombre"]')?.value ?? '';
        const r = guardarComo(vistas, nombre, actual, `v${Date.now().toString(36)}`);
        if (!r.ok) { error = r.error ?? ''; region('modal', modalInner()); root.querySelector<HTMLElement>('[data-f="nombre"]')?.focus(); break; }
        vistas = r.vistas; vistaId = r.id!; modal = null; anotar(`Vista "${nombre.trim()}" guardada`); persistir(); render(); break;
      }
      case 'actualizar-vista': vistas = actualizarVista(vistas, vistaId, actual); anotar(`Vista "${guardada().nombre}" actualizada`); persistir(); refrescarTabla(); break;
      case 'eliminar-vista': {
        const r = eliminarVista(vistas, vistaId);
        if (r.ok) { anotar(`Vista "${guardada().nombre}" eliminada`); vistas = r.vistas; vistaId = 'base'; actual = clonar(guardada()); pagina = 1; sel.clear(); persistir(); render(); }
        break;
      }
      case 'limpiar': sel.clear(); repintarTabla(); break;
      case 'csv': descargarCSV(); break;
      case 'refrescar': refrescar(); break;
      case 'json': verJson = !verJson; render(); break;
      case 'vivo': alternarVivo(); break;
      case 'reiniciar':
        if (vivo !== null) { clearInterval(vivo); vivo = null; }
        filas = generarFilas(); vistas = vistasIniciales(); vistaId = 'base'; actual = clonar(vistas[0]); pagina = 1; sel = new Set(); menu = null; modal = null; detalle = null; log = []; borrar(STORAGE); render();
        break;
    }
  }, { signal: ac.signal });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (menu || modal || detalle)) { menu = null; modal = null; detalle = null; region('menu', ''); region('modal', ''); region('drawer', ''); }
    if (e.key === 'Enter' && (e.target as HTMLElement).dataset.f === 'nombre') root.querySelector<HTMLElement>('[data-act="confirmar-guardar"]')?.click();
  }, { signal: ac.signal });

  render();
  return () => { ac.abort(); if (vivo !== null) clearInterval(vivo); timers.forEach((t) => clearTimeout(t)); timers.clear(); root.innerHTML = ''; };
}
