/** Documentación del proyecto real (sin código ni datos de la empresa). */
export const DOCS_HTML = `
<h3>¿Qué problema resuelve?</h3>
<p>Una mesa de ayuda interna: cualquier persona de la empresa reporta un problema (equipo, accesos, red, programas) y un ingeniero de soporte lo atiende. La aplicación anterior mostraba los tickets como tarjetas; la <b>migré a una aplicación nueva de Oracle APEX</b> con cuadrículas en pestañas, menú de tres puntos por ticket, adjuntos con un plugin de gestión documental y las reglas importantes validadas en el servidor.</p>

<h3>Dos puertas de entrada</h3>
<div class="oc-flow">
  <span>Nuevo</span><i>→ atender</i><span>En atención</span><i>→ finalizar</i><span>Sin confirmar</span><i>→ estoy conforme</i><span class="ok">Cerrado</span>
</div>
<ul>
  <li><b>Quien reporta:</b> ve sus tickets en pestañas <i>Sin confirmar</i>, <i>En gestión</i> y <i>Cerrados</i>. Abre un ticket nuevo, consulta el detalle y, cuando soporte finaliza, confirma con una calificación de estrellas o dice que no está conforme.</li>
  <li><b>Soporte (IT):</b> una bandeja con <i>Por atender</i>, <i>En atención</i> y <i>Finalizados</i>. Cada ingeniero ve lo que tiene asignado; un rol de supervisión ve todo. Desde los tres puntos atiende, agrega seguimientos, finaliza o reasigna.</li>
</ul>

<h3>Reglas de negocio</h3>
<ul>
  <li><b>"Estoy conforme"</b> sólo lo puede hacer el dueño del ticket y se acompaña de una calificación con estrellas.</li>
  <li><b>Límite de tickets sin confirmar:</b> si se acumulan demasiados, el servidor no permite abrir otro hasta confirmar. La regla se valida en la base de datos, no en la pantalla.</li>
  <li><b>Seguimientos:</b> el tipo, el tiempo y la medida los ve soporte, y no se editan ni se borran. Queda por decidir si quien reportó debe ver también los de tipo técnico.</li>
  <li><b>Finalizar</b> pide tipo de cierre, razón y solución; al hacerlo se envía un correo y una notificación a quien reportó.</li>
  <li><b>No estoy conforme</b> se registra desde el mismo modal que un ticket nuevo.</li>
  <li><b>Eliminar</b> cancela el ticket, que pasa a la pestaña de cerrados junto con los demás.</li>
</ul>

<h3>Cómo está construida</h3>
<ul>
  <li><b>Oracle APEX + PL/SQL:</b> páginas con cuadrículas en pestañas (callbacks AJAX que devuelven JSON), modales para ticket nuevo, detalle, seguimiento, finalización y reasignación.</li>
  <li><b>Gestión documental:</b> los adjuntos usan un plugin en vez de arrastrar imágenes a un editor; quedan guardados en una carpeta del módulo.</li>
  <li><b>Validaciones en el servidor:</b> el ticket se inserta con PL/SQL; el solicitante, el límite de pendientes y los permisos se comprueban ahí.</li>
  <li><b>Correos:</b> cada seguimiento avisa por correo y notificación a quien reportó, con copia a su jefe. En el modal para escribirle al ingeniero, el texto se escapa antes de armar el mensaje y el remitente, destinatario y asunto los define el servidor.</li>
  <li><b>Calificación con estrellas</b> en un diálogo propio (HTML, CSS y JavaScript) dentro del detalle del ticket.</li>
</ul>

<h3>¿Qué replica esta demo?</h3>
<p>La demo recrea en el navegador las <b>pestañas por rol</b>, el <b>menú de tres puntos según el estado</b>, el <b>ciclo completo</b> (nuevo → atención → finalización → confirmación con estrellas), el <b>límite de tickets sin confirmar</b> y la <b>no conformidad</b>. Con la <b>simulación en vivo</b>, llegan tickets de otras personas y otros ingenieros los atienden y los finalizan mientras la miras; los tiempos se actualizan cada segundo. Todo con <b>datos ficticios</b>. Para que el recorrido se entienda, la demo agrega tres reglas propias: quien reportó sólo ve los seguimientos públicos, <i>No estoy conforme</i> cierra el ticket original y abre uno relacionado, y cancelar sólo se permite antes de que alguien atienda el ticket. <b>No incluye</b> los correos, el plugin de gestión documental (los archivos que elijas no se suben: sólo se guarda el nombre), la base de datos ni los permisos reales.</p>
`;
