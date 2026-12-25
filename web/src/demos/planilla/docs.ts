/** Documentación del proyecto real (sin código ni datos de la empresa). */
export const DOCS_HTML = `
<h3>¿Qué problema resuelve?</h3>
<p>Cada mes hay que calcular el pago de todo el personal administrativo: días trabajados, horas extras, bonificaciones, descuentos de ley y descuentos propios de la empresa. Luego alguien responsable de cada <b>centro de costo</b> tiene que dar su visto bueno antes de que Finanzas emita el pago. Esa pantalla la <b>migré a una aplicación nueva en Oracle APEX</b>, con una cuadrícula que guarda vistas por usuario y un flujo de autorización por centro de costo.</p>

<h3>Flujo de la planilla</h3>
<div class="oc-flow">
  <span>En proceso</span><i>→ calcular</i><span>Calculada</span><i>→ pedir VoBo</i><span>Solicitar autorización</span><i>→ autorizan</i><span>Autorizada</span><i>→ trasladar</i><span>Trasladada</span><i>→ pagar</i><span class="ok">Pagada</span>
</div>
<p class="oc-small">Si cualquier autorizador <b>rechaza</b> (con comentario obligatorio), la planilla se devuelve, se corrige y se vuelve a calcular. Cada paso queda en el historial.</p>

<h3>Calcular y Proyectar y calcular</h3>
<ul>
  <li><b>Calcular</b> toma los días transcurridos hasta hoy: sirve para ver cómo va la planilla a mitad de mes.</li>
  <li><b>Proyectar y calcular</b> proyecta los días que faltan hasta el cierre del periodo, para estimar cuánto costará la planilla completa. Si el periodo ya terminó, ambos dan el mismo resultado.</li>
  <li>En la app real el botón pide confirmación, ejecuta un procedimiento PL/SQL y recarga la pantalla. Aquí lo simulé con una pequeña pausa.</li>
</ul>

<h3>Validaciones antes de pedir el visto bueno</h3>
<ul>
  <li><b>Sin cálculo vigente:</b> si cambias un dato después de calcular, la planilla queda <i>desactualizada</i> y hay que calcular otra vez.</li>
  <li><b>Horas extras pendientes:</b> mientras exista alguna sin aprobar no se puede continuar.</li>
  <li><b>Líquido negativo:</b> descuentos mayores que lo devengado; el mensaje nombra al empleado.</li>
  <li><b>Autorizador válido:</b> cada centro de costo con personal debe tener un autorizador activo asignado.</li>
</ul>
<p class="oc-small">En el panel "Probar validaciones" de la demo puedes provocar cada caso y ver el mensaje.</p>

<h3>Reglas de cálculo (valores de ejemplo)</h3>
<ul>
  <li><b>Sueldo</b> = salario diario × días pagados (periodo menos ausencias).</li>
  <li><b>Horas extras</b> = hora ordinaria × factor 1.5 × horas.</li>
  <li><b>Bonificaciones</b> proporcionales a los días pagados (la del decreto más el incentivo del empleado).</li>
  <li><b>IGSS</b> sobre sueldo y horas extras (no sobre bonificaciones). El porcentaje es editable en la demo; en la app real vive en una tabla de parámetros.</li>
  <li><b>ISR</b> con una regla simplificada de dos tramos sobre la renta anual proyectada, prorrateada al periodo. En la demo es una <i>estimación didáctica</i>, no una retención real.</li>
  <li><b>Resumen:</b> cada rubro se muestra con su porcentaje sobre el total devengado, y el líquido se desglosa por centro de costo.</li>
</ul>

<h3>Cómo está construida</h3>
<ul>
  <li><b>Oracle APEX + PL/SQL:</b> páginas de listado, detalle y modales; la lógica de cálculo y de cambio de estado vive en procedimientos de base de datos, no en el navegador.</li>
  <li><b>Cuadrícula con vistas guardadas:</b> un plugin de región (grid con árbol) alimentado por callbacks <b>AJAX</b> que devuelven JSON con APEX_JSON; cada usuario guarda sus columnas, orden y filtros.</li>
  <li><b>Menú de 3 puntos por fila:</b> las acciones disponibles (ver detalle, solicitar VoBo, trasladar…) dependen del estado de la planilla y del rol de quien la abre.</li>
  <li><b>Autorización por centro de costo:</b> una tabla relaciona centros de costo con autorizadores; la planilla se libera sólo cuando todos aprueban.</li>
  <li><b>Formato de moneda</b> uniforme en grid, items y resúmenes, y campos de sólo lectura según el estado.</li>
</ul>

<h3>¿Qué replica esta demo?</h3>
<p>La demo recrea en el navegador el <b>cálculo</b>, la <b>proyección</b>, las <b>validaciones</b>, el <b>flujo de estados</b> con autorización por centro de costo y el <b>historial</b>, todo con <b>datos ficticios</b> (empresa, personas y montos inventados). <b>No incluye</b> el código real, la base de datos, los permisos por usuario ni la integración con otros módulos. Los cambios se guardan sólo en tu navegador.</p>
`;
