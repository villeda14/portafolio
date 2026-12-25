/** Documentación del proyecto real (sin código ni datos de la empresa). */
export const DOCS_HTML = `
<h3>¿Qué problema resuelve?</h3>
<p>En un contrato de obra o servicios, el alcance cambia a mitad de camino: más cantidad, una actividad nueva, otro precio. Una <b>orden de cambio</b> registra ese cambio, calcula su impacto en dinero y en tiempo, lo lleva por un flujo de aprobación y, si se autoriza, actualiza el presupuesto del contrato. La aplicación real está hecha en <b>Oracle APEX con PL/SQL</b> y la integré a un sistema de gestión contractual existente.</p>

<h3>Flujo de aprobación</h3>
<div class="oc-flow">
  <span>Borrador</span><i>→ iniciar</i><span>Pendiente</span><i>→ avanzar</i><span>Visto bueno</span><i>→ aceptar</i><span class="ok">Autorizado</span>
</div>
<p class="oc-small">Desde Pendiente o Visto bueno también se puede <b>rechazar</b> (con comentario obligatorio); un borrador o pendiente se puede <b>cancelar</b>. Cada paso queda en el historial. En la app real, qué botones ve cada usuario depende de su rol en el paso actual del flujo.</p>

<h3>Pantallas</h3>
<ul>
  <li><b>Pantalla principal:</b> encabezado (contrato, proyecto, título, responsable, impacto en días), resumen monetario y la cuadrícula de renglones y actividades.</li>
  <li><b>Panel informativo (drawer):</b> vista de sólo lectura con todos los datos de la orden, para consultar sin editar.</li>
  <li><b>Modal de actividad:</b> alta o edición de una actividad con la calculadora de precios.</li>
  <li><b>Agregar actividad existente:</b> elegir actividades ya autorizadas del presupuesto para modificarlas dentro de la orden.</li>
</ul>

<h3>Reglas de negocio</h3>
<ul>
  <li><b>Diferencial:</b> cada línea aporta <i>valor propuesto − valor autorizado</i>. Una actividad nueva aporta todo su valor.</li>
  <li><b>Nuevo monto contractual</b> = monto original + órdenes previas autorizadas + monto de esta orden.</li>
  <li><b>Calculadora bidireccional:</b> costo y precio se enlazan por el porcentaje de indirectos. Editar cualquiera de los siete campos recalcula los demás, hacia adelante (desde el costo) o hacia atrás (desde el precio).</li>
  <li><b>Impacto en tiempo:</b> si la orden aumenta o reduce el plazo, los días son obligatorios.</li>
  <li><b>Modo consulta:</b> fuera de borrador la orden no se puede editar.</li>
  <li><b>Al autorizar:</b> las líneas pasan a ser la nueva base del presupuesto (con código correlativo dentro de su renglón) y el monto se suma a las órdenes previas.</li>
</ul>

<h3>Cómo está construida</h3>
<ul>
  <li><b>Borrador autoguardado:</b> el estado de la cuadrícula se guarda como JSON en la propia orden a medida que se edita; se puede restaurar o descartar.</li>
  <li><b>Totales en el servidor:</b> el monto se calcula con un proceso AJAX que lee el JSON del borrador y lo cruza con el presupuesto autorizado (consultas sobre JSON de Oracle), para que el número sea el mismo en pantalla y en base de datos.</li>
  <li><b>Interactividad:</b> acciones dinámicas de APEX y JavaScript para la cuadrícula en árbol (mover, copiar, eliminar renglones, menú contextual, formato de moneda).</li>
  <li><b>Flujo:</b> un paquete PL/SQL de workflow determina estado, pasos y permisos; los botones de la pantalla se habilitan según el contexto que devuelve.</li>
  <li><b>Autorización:</b> un proceso genera los renglones y actividades en el presupuesto, asignando el siguiente código libre del árbol y sincronizando los registros asociados.</li>
</ul>

<h3>¿Qué replica esta demo?</h3>
<p>La demo recrea el comportamiento en el navegador con <b>datos ficticios</b>: la calculadora, el diferencial, las validaciones, el flujo de estados con su historial, el autoguardado del borrador y el modo consulta. <b>No incluye</b> el código real, la base de datos, los permisos por rol ni la integración con el sistema de gestión.</p>
`;
