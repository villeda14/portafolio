import { esc } from '../../utils/html';
import { borrar, cargar, guardar, hora, pct, q } from '../shared';
import { CENTROS, EMPLEADOS, EMPRESA, periodoDe } from './data';
import { DOCS_HTML } from './docs';
import {
  CONSTANTES, ESTADOS_FLUJO, autorizar, calcular, calcularPlanilla, desactualizada, diasTranscurridos, firma, liquidoPorCC,
  pagar, planillaNueva, porcentaje, puedeCalcular, rechazar, resumir, solicitarVoBo, trasladar,
  type CentroCosto, type Constantes, type Empleado, type Escenario, type Estado, type Planilla, type Resultado,
} from './model';

const STORAGE = 'demo-planilla-v1';
const CAMPOS_NUM = ['ausencias', 'horasExtras', 'otrosDevengados', 'otrosDescuentos'] as const;
type CampoNum = (typeof CAMPOS_NUM)[number];

interface Saved { emps: Empleado[]; centros: CentroCosto[]; consts: Constantes; dia: number; proyectar: boolean; planilla: Planilla }

const slug = (e: Estado) => e.toLowerCase().replace(/[^a-z]+/g, '-');
const limitar = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/** Monta la demo dentro de `root` y devuelve una función para desmontarla. */
export function mountPlanilla(root: HTMLElement): () => void {
  const hoy = new Date();
  const periodo = periodoDe(hoy);
  const ac = new AbortController();
  const timers = new Set<number>();
  let reloj: number | null = null;

  let emps = EMPLEADOS();
  let centros = CENTROS.map((c) => ({ ...c }));
  let consts: Constantes = { ...CONSTANTES };
  let dia = Math.min(hoy.getDate(), consts.diasPeriodo);
  let proyectar = false;
  let planilla: Planilla = planillaNueva();
  let tab: 'demo' | 'doc' = 'demo';
  let mensajes: string[] = [];
  let ocupado: null | 'calcular' | 'proyectar' = null;
  let rechazando: string | null = null;

  const s = cargar<Saved>(STORAGE);
  if (s && Array.isArray(s.emps) && Array.isArray(s.centros) && s.planilla && s.consts) {
    emps = s.emps; centros = s.centros; consts = s.consts; dia = s.dia; proyectar = s.proyectar; planilla = s.planilla;
  }

  const escenario = (): Escenario => ({ diaActual: dia, proyectar });
  const editable = () => puedeCalcular(planilla) && !ocupado;
  const persistir = () => guardar(STORAGE, { emps, centros, consts, dia, proyectar, planilla } satisfies Saved);
  const lineas = () => calcularPlanilla(emps, consts, escenario());
  const stale = () => desactualizada(planilla, firma(emps, consts, escenario()));

  /* ----- piezas de la vista (cada región se puede refrescar sola mientras se escribe) ----- */

  function cabeceraInner(): string {
    const idx = ESTADOS_FLUJO.indexOf(planilla.estado === 'RECHAZADA' ? 'EN PROCESO' : planilla.estado);
    const pasos = ESTADOS_FLUJO.map((e, i) => `<span class="${i === idx ? 'now' : i < idx ? 'done' : ''}">${e}</span>`).join('<i></i>');
    const aviso = planilla.estado === 'CALCULADA' && stale()
      ? '<span class="pl-flag warn"><i class="fa-solid fa-triangle-exclamation"></i> Cambios sin calcular</span>'
      : planilla.estado === 'CALCULADA' ? '<span class="pl-flag ok"><i class="fa-solid fa-circle-check"></i> Cálculo vigente</span>' : '';
    return `<div><small class="pl-code">${periodo.codigo}</small><h3 class="pl-title">${esc(periodo.titulo)}</h3></div>
      <div class="pl-status"><span class="oc-state pl-st-${slug(planilla.estado)}">${planilla.estado}</span>${aviso}</div>
      <div class="oc-pasos pl-steps">${pasos}</div>`;
  }

  const hintInner = () =>
    `<b>Calcular</b> usa ${dia} día(s): hasta hoy. <b>Proyectar y calcular</b> proyecta los ${consts.diasPeriodo} días del periodo. Ahora se están usando <b>${diasTranscurridos(consts, escenario())} días</b> ${proyectar ? '(proyección)' : '(hasta hoy)'}.`;

  function laboratorioInner(): string {
    const hp = emps.some((e) => e.horasPendientes);
    const neg = (emps.find((e) => e.id === 6)?.otrosDescuentos ?? 0) >= 9000;
    const sinAut = centros.some((c) => !c.activo);
    const ro = editable() ? '' : 'disabled';
    const chip = (id: string, on: boolean, txt: string) => `<button class="${on ? 'on' : ''}" data-lab="${id}" aria-pressed="${on}" ${ro}>${txt}</button>`;
    return `<span>Probar validaciones:</span>${chip('horas', hp, 'Horas extras pendientes')}${chip('negativo', neg, 'Líquido negativo')}${chip('cc', sinAut, 'Centro de costo sin autorizador')}`;
  }

  const mensajesHtml = () => (mensajes.length ? `<ul class="oc-errors" role="alert">${mensajes.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '');

  function controles(): string {
    const ro = editable() ? '' : 'disabled';
    const accion = (id: 'calcular' | 'proyectar', texto: string, icono: string, primario: boolean) =>
      `<button class="oc-btn ${primario ? 'primary' : ''}" data-act="${id}" ${ro}>${ocupado === id ? '<i class="fa-solid fa-spinner fa-spin"></i> Procesando…' : `<i class="fa-solid fa-${icono}"></i> ${texto}`}</button>`;
    const puedeVobo = planilla.estado === 'CALCULADA' && !ocupado;
    return `<div class="oc-card"><div class="oc-head"><h4>Periodo y cálculo</h4>
        <div class="oc-btns">${accion('calcular', 'Calcular', 'calculator', true)}${accion('proyectar', 'Proyectar y calcular', 'chart-line', false)}
        <button class="oc-btn" data-act="vobo" ${puedeVobo ? '' : 'disabled'}><i class="fa-solid fa-paper-plane"></i> Solicitar VoBo</button></div></div>
      <div class="pl-ctl">
        <label class="pl-day"><span>Hoy es el día <b id="pl-dia-lbl">${dia}</b> de ${consts.diasPeriodo} (mes comercial)</span>
          <span class="pl-clock"><input type="range" min="1" max="${consts.diasPeriodo}" value="${dia}" data-f="dia" ${ro} aria-label="Día actual del periodo">
          <button type="button" class="oc-btn" data-act="reloj" ${ro} aria-label="Simular el paso de los días">${reloj !== null ? '<i class="fa-solid fa-pause"></i>' : '<i class="fa-solid fa-play"></i>'}</button></span></label>
        <label>IGSS laboral (%)<input type="number" min="0" max="20" step="0.01" data-f="igss" value="${consts.igssPct}" ${ro}></label>
        <label>Factor de horas extras<input type="number" min="1" max="3" step="0.25" data-f="factor" value="${consts.factorHorasExtras}" ${ro}></label>
      </div>
      <p class="oc-hint" data-r="hint">${hintInner()}</p>
      <div class="pl-lab" data-r="lab">${laboratorioInner()}</div>
      ${planilla.estado === 'SOLICITAR AUTORIZACION' ? '' : `<div data-r="msg">${mensajesHtml()}</div>`}
    </div>`;
  }

  function tabla(): string {
    const ro = editable() ? '' : 'disabled';
    const ls = lineas();
    const filas = emps.map((e, i) => {
      const l = ls[i];
      const num = (campo: CampoNum, step = '1') => `<input class="cell" type="number" min="0" step="${step}" data-e="${e.id}" data-c="${campo}" value="${e[campo]}" ${ro} aria-label="${campo} de ${esc(e.nombre)}">`;
      return `<tr data-emp="${e.id}" class="${l.liquido < 0 ? 'bad' : ''}">
        <td>${esc(e.nombre)}<small>${esc(e.puesto)}</small></td>
        <td class="mono">${e.cc}</td>
        <td class="n">${q(e.salarioMensual)}</td>
        <td class="n">${num('ausencias')}</td><td class="n">${num('horasExtras')}</td>
        <td class="n"><input class="chk" type="checkbox" data-e="${e.id}" data-c="horasPendientes" ${e.horasPendientes ? 'checked' : ''} ${ro} aria-label="Horas extras pendientes de ${esc(e.nombre)}"></td>
        <td class="n">${num('otrosDevengados', '50')}</td><td class="n">${num('otrosDescuentos', '50')}</td>
        <td class="n" data-v="dias">${l.diasPagados}</td><td class="n" data-v="dev">${q(l.devengado)}</td><td class="n" data-v="igss">${q(l.igss)}</td><td class="n" data-v="isr">${q(l.isr)}</td>
        <td class="n strong ${l.liquido < 0 ? 'neg' : ''}" data-v="liq">${q(l.liquido)}</td></tr>`;
    }).join('');
    return `<div class="oc-card"><div class="oc-head"><h4>Detalle por empleado · vista previa en vivo</h4>
        <span class="oc-hint">Edita ausencias, horas o descuentos y mira cómo cambia el líquido al instante.</span></div>
      <div class="oc-scroll"><table class="oc-table pl-table"><thead><tr>
        <th>Empleado</th><th>C. costo</th><th class="n">Sueldo base</th><th class="n">Ausencias</th><th class="n">H. extras</th><th class="n">Pend.</th>
        <th class="n">Otros dev.</th><th class="n">Otros desc.</th><th class="n">Días</th><th class="n">Devengado</th><th class="n">IGSS</th><th class="n">ISR</th><th class="n">Líquido</th></tr></thead>
        <tbody>${filas}</tbody></table></div></div>`;
  }

  function resumenInner(): string {
    const ls = lineas();
    const r = resumir(ls);
    const rubros: [string, number, boolean][] = [
      ['Sueldo', r.sueldo, false], ['Bonificaciones', r.bonificaciones, false], ['Horas extras', r.horasExtras, false], ['Otros devengados', r.otrosDevengados, false],
      ['Total devengado', r.devengado, true], ['IGSS', -r.igss, false], ['ISR (estimado)', -r.isr, false], ['Otros descuentos', -r.otrosDescuentos, false], ['Líquido a pagar', r.liquido, true],
    ];
    const filas = rubros.map(([n, v, t]) => {
      const p = porcentaje(Math.abs(v), r.devengado);
      return `<tr class="${t ? 'tot' : ''}"><td>${n}</td><td class="n ${v < 0 ? 'neg' : ''}">${q(v)}</td><td class="n pl-pct">${pct(p, 1)}</td>
        <td class="pl-meter"><i style="--w:${Math.min(p, 100).toFixed(1)}%"></i></td></tr>`;
    }).join('');
    const porCC = liquidoPorCC(emps, ls);
    const max = Math.max(1, ...Object.values(porCC));
    const barras = centros.map((c) => {
      const v = porCC[c.cc] ?? 0;
      return `<div class="en-bar"><span>${esc(c.nombre)}</span><i style="--w:${Math.max(0, (v / max) * 100).toFixed(1)}%"></i><b>${q(v)}</b></div>`;
    }).join('');
    return `<div class="oc-card"><h4>Resumen de planilla</h4>
        <div class="oc-scroll"><table class="oc-table pl-sum"><thead><tr><th>Concepto</th><th class="n">Monto</th><th class="n">%</th><th></th></tr></thead><tbody>${filas}</tbody></table></div></div>
      <div class="oc-card"><h4>Líquido por centro de costo</h4>${barras}<p class="oc-hint">${emps.length} empleados · ${centros.length} centros de costo</p></div>`;
  }

  function autorizacion(): string {
    const e = planilla.estado;
    if (e === 'EN PROCESO' || e === 'CALCULADA') return '';
    const aviso = e === 'RECHAZADA'
      ? `<p class="oc-errors pl-box"><b>Planilla rechazada.</b> “${esc(planilla.historial.at(-1)?.comentario ?? '')}”<br>Corrige los datos y vuelve a calcular.</p>` : '';
    const filas = planilla.autorizaciones.map((a) => {
      const nombre = centros.find((c) => c.cc === a.cc)?.nombre ?? a.cc;
      const accion = a.estado === 'autorizado'
        ? `<span class="pl-flag ok"><i class="fa-solid fa-circle-check"></i> Autorizado ${esc(a.fecha ?? '')}</span>`
        : e !== 'SOLICITAR AUTORIZACION' ? '' : rechazando === a.cc
          ? `<input data-f="motivo" class="pl-motivo" placeholder="Motivo del rechazo (obligatorio)" aria-label="Motivo del rechazo"><button class="oc-btn danger" data-rechazo-ok="${a.cc}">Confirmar rechazo</button><button class="oc-btn" data-rechazo-no>Cancelar</button>`
          : `<button class="oc-btn primary" data-auth="${a.cc}"><i class="fa-solid fa-check"></i> Autorizar</button><button class="oc-btn danger" data-rechazo="${a.cc}"><i class="fa-solid fa-xmark"></i> Rechazar</button>`;
      return `<div class="pl-auth"><div><b>${esc(nombre)}</b><small>${a.cc} · autoriza ${esc(a.autorizador)}</small></div><div class="oc-btns">${accion}</div></div>`;
    }).join('');
    let siguiente = '';
    if (e === 'SOLICITAR AUTORIZACION') siguiente = '<p class="oc-hint">La planilla pasa a Autorizada cuando todos los centros de costo aprueban.</p>';
    if (e === 'AUTORIZADA') siguiente = '<p class="oc-hint">Todos los centros de costo autorizaron.</p><div class="oc-btns"><button class="oc-btn primary" data-act="trasladar"><i class="fa-solid fa-share"></i> Trasladar a Financiero</button></div>';
    if (e === 'TRASLADADA X FINANCIERO') siguiente = '<p class="oc-hint">Finanzas recibió la planilla y prepara los pagos.</p><div class="oc-btns"><button class="oc-btn primary" data-act="pagar"><i class="fa-solid fa-money-check-dollar"></i> Marcar como pagada</button></div>';
    if (e === 'PAGADA') siguiente = '<p class="pl-done"><i class="fa-solid fa-circle-check"></i> Planilla pagada. El flujo terminó: ya no admite cambios.</p>';
    return `<div class="oc-card"><h4>Autorización por centro de costo</h4>${aviso}${filas}${siguiente}<div data-r="msg">${mensajesHtml()}</div></div>`;
  }

  function historial(): string {
    if (!planilla.historial.length) return '';
    return `<div class="oc-card"><h4>Historial</h4><ol class="oc-log">${planilla.historial.map((h) =>
      `<li><b>${esc(h.accion)}</b> → ${h.estado} <small>${esc(h.fecha)}</small>${h.comentario ? `<em>“${esc(h.comentario)}”</em>` : ''}</li>`).join('')}</ol></div>`;
  }

  /** Pinta todo. `foco` es un selector a enfocar después (para no perder el lugar con el teclado). */
  function render(foco?: string) {
    const scroll = root.querySelector<HTMLElement>('.oc-scroll')?.scrollLeft ?? 0;
    root.innerHTML = `<div class="oc plan-demo">
      <div class="oc-tabs" role="tablist"><button role="tab" aria-selected="${tab === 'demo'}" data-tab="demo">Demo interactiva</button><button role="tab" aria-selected="${tab === 'doc'}" data-tab="doc">Cómo funciona</button></div>
      ${tab === 'doc' ? `<div class="oc-doc">${DOCS_HTML}</div>` : `
      <div class="oc-bar"><span class="oc-hint">${esc(EMPRESA)} · datos 100 % ficticios · se guarda sólo en tu navegador</span>
        <div class="oc-btns"><button class="oc-btn" data-act="reiniciar"><i class="fa-solid fa-rotate-left"></i> Reiniciar demo</button></div></div>
      <div class="oc-card pl-head" data-r="cab">${cabeceraInner()}</div>
      ${controles()}${tabla()}<div class="oc-cols" data-r="res">${resumenInner()}</div>${autorizacion()}${historial()}`}
    </div>`;
    const sc = root.querySelector<HTMLElement>('.oc-scroll');
    if (sc) sc.scrollLeft = scroll;
    if (foco) root.querySelector<HTMLElement>(foco)?.focus();
  }

  /** Actualiza sólo lo que depende de los números, sin tocar los campos donde se está escribiendo. */
  function refrescar() {
    const ls = lineas();
    emps.forEach((e, i) => {
      const l = ls[i];
      const tr = root.querySelector<HTMLElement>(`tr[data-emp="${e.id}"]`);
      if (!tr) return;
      tr.classList.toggle('bad', l.liquido < 0);
      const poner = (k: string, v: string) => { const c = tr.querySelector<HTMLElement>(`[data-v="${k}"]`); if (c) c.textContent = v; };
      poner('dias', String(l.diasPagados)); poner('dev', q(l.devengado)); poner('igss', q(l.igss)); poner('isr', q(l.isr)); poner('liq', q(l.liquido));
      tr.querySelector('[data-v="liq"]')?.classList.toggle('neg', l.liquido < 0);
    });
    const region = (r: string, html: string) => root.querySelectorAll(`[data-r="${r}"]`).forEach((el) => { el.innerHTML = html; });
    region('cab', cabeceraInner()); region('res', resumenInner()); region('lab', laboratorioInner()); region('hint', hintInner()); region('msg', mensajesHtml());
  }

  /* ----- acciones ----- */

  const aplicar = (r: Resultado) => {
    mensajes = r.errores;
    if (r.ok) { planilla = r.planilla; rechazando = null; }
    persistir();
    render();
  };

  function pararReloj() { if (reloj !== null) { clearInterval(reloj); reloj = null; } }

  function alternarReloj() {
    if (reloj !== null) { pararReloj(); render('[data-act="reloj"]'); return; }
    if (dia >= consts.diasPeriodo) dia = 1;
    proyectar = false; mensajes = [];
    reloj = window.setInterval(() => {
      if (dia >= consts.diasPeriodo || !editable()) { pararReloj(); persistir(); render(); return; }
      dia += 1;
      const rango = root.querySelector<HTMLInputElement>('[data-f="dia"]');
      if (rango) rango.value = String(dia);
      const lbl = root.querySelector('#pl-dia-lbl');
      if (lbl) lbl.textContent = String(dia);
      persistir(); refrescar();
    }, 450);
    render('[data-act="reloj"]');
  }

  function ejecutar(modo: 'calcular' | 'proyectar') {
    if (ocupado || !puedeCalcular(planilla)) return;
    pararReloj();
    ocupado = modo; mensajes = []; render();
    const t = window.setTimeout(() => {
      timers.delete(t);
      ocupado = null;
      proyectar = modo === 'proyectar';
      aplicar(calcular(planilla, emps, consts, escenario(), hora()));
    }, 650);
    timers.add(t);
  }

  function laboratorioToggle(id: string) {
    if (id === 'horas') {
      const hay = emps.some((x) => x.horasPendientes);
      emps.forEach((x) => { x.horasPendientes = false; });
      const e = emps.find((x) => x.id === 2);
      if (!hay && e) e.horasPendientes = true;
    }
    if (id === 'negativo') { const e = emps.find((x) => x.id === 6); if (e) e.otrosDescuentos = e.otrosDescuentos >= 9000 ? 0 : 9500; }
    if (id === 'cc') { const c = centros.find((x) => x.cc === '4010034'); if (c) c.activo = !c.activo; }
    mensajes = []; persistir(); render(`[data-lab="${id}"]`);
  }

  function reiniciar() {
    pararReloj();
    emps = EMPLEADOS(); centros = CENTROS.map((c) => ({ ...c })); consts = { ...CONSTANTES };
    dia = Math.min(hoy.getDate(), consts.diasPeriodo); proyectar = false; planilla = planillaNueva();
    mensajes = []; rechazando = null; ocupado = null;
    borrar(STORAGE); render();
  }

  /* ----- eventos (con AbortController: al desmontar se quitan todos) ----- */

  root.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    const f = t.dataset.f;
    if (f === 'dia') {
      dia = limitar(parseInt(t.value, 10) || 1, 1, consts.diasPeriodo);
      const lbl = root.querySelector('#pl-dia-lbl'); if (lbl) lbl.textContent = String(dia);
    } else if (f === 'igss') consts = { ...consts, igssPct: limitar(parseFloat(t.value) || 0, 0, 20) };
    else if (f === 'factor') consts = { ...consts, factorHorasExtras: limitar(parseFloat(t.value) || 1, 1, 3) };
    else if (t.dataset.e && t.dataset.c && (CAMPOS_NUM as readonly string[]).includes(t.dataset.c)) {
      const emp = emps.find((x) => x.id === Number(t.dataset.e));
      if (!emp) return;
      emp[t.dataset.c as CampoNum] = Math.max(0, parseFloat(t.value) || 0);
    } else return;
    mensajes = []; persistir(); refrescar();
  }, { signal: ac.signal });

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.c === 'horasPendientes') {
      const emp = emps.find((x) => x.id === Number(t.dataset.e));
      if (emp) { emp.horasPendientes = t.checked; mensajes = []; persistir(); refrescar(); }
    } else if (t.dataset.f === 'igss') t.value = String(consts.igssPct);
    else if (t.dataset.f === 'factor') t.value = String(consts.factorHorasExtras);
  }, { signal: ac.signal });

  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.tab) { tab = d.tab as typeof tab; pararReloj(); render(); return; }
    if (d.lab) { laboratorioToggle(d.lab); return; }
    if (d.auth) { aplicar(autorizar(planilla, d.auth, hora())); return; }
    if (d.rechazo) { rechazando = d.rechazo; mensajes = []; render('[data-f="motivo"]'); return; }
    if (d.rechazoNo !== undefined) { rechazando = null; mensajes = []; render(); return; }
    if (d.rechazoOk) {
      const motivo = root.querySelector<HTMLInputElement>('[data-f="motivo"]')?.value ?? '';
      const r = rechazar(planilla, d.rechazoOk, motivo, hora());
      aplicar(r);
      if (!r.ok) root.querySelector<HTMLElement>('[data-f="motivo"]')?.focus();
      return;
    }
    switch (d.act) {
      case 'calcular': ejecutar('calcular'); break;
      case 'proyectar': ejecutar('proyectar'); break;
      case 'reloj': alternarReloj(); break;
      case 'vobo': aplicar(solicitarVoBo(planilla, emps, centros, consts, escenario(), hora())); break;
      case 'trasladar': aplicar(trasladar(planilla, hora())); break;
      case 'pagar': aplicar(pagar(planilla, hora())); break;
      case 'reiniciar': reiniciar(); break;
    }
  }, { signal: ac.signal });

  render();
  return () => { ac.abort(); pararReloj(); timers.forEach((t) => clearTimeout(t)); timers.clear(); root.innerHTML = ''; };
}
