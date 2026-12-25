/** Documentación del proyecto real (sin código ni datos de la empresa). */
export const DOCS_HTML = `
<h3>¿Qué problema resuelve?</h3>
<p>Un sistema empresarial tiene decenas de listados: solicitudes, planillas, pagos, tickets, órdenes de compra. Cada usuario quiere ver sus columnas, en su orden y con sus filtros, y cada estado de un registro permite acciones distintas. En lugar de armar cada listado a mano, las pantallas que migré a Oracle APEX comparten <b>una misma cuadrícula</b> (un plugin de región basado en DHTMLX) y yo me encargo de lo que cambia en cada una.</p>

<h3>Qué hace la cuadrícula</h3>
<ul>
  <li><b>Vistas guardadas:</b> el usuario elige qué columnas ver y en qué orden, cómo ordenar y qué filtrar, y lo guarda con un nombre para volver a usarlo. Las vistas que trae la pantalla no se borran; las propias sí.</li>
  <li><b>Menú de tres puntos por fila:</b> las opciones dependen del estado del registro (y, en la app real, del rol). Una columna de la consulta le dice a la cuadrícula si debe mostrar el menú.</li>
  <li><b>Selección múltiple y botones dinámicos:</b> las acciones masivas sólo se habilitan cuando todas las filas elegidas las admiten.</li>
  <li><b>Actualizar sin recargar la página:</b> después de una acción se vuelve a pedir la información al servidor y la cuadrícula se repinta.</li>
  <li><b>Formato de moneda y estados</b> uniformes en todos los listados.</li>
</ul>

<h3>Lo que hago en cada pantalla</h3>
<ul>
  <li><b>La consulta y el callback AJAX</b> en PL/SQL que devuelve la información en JSON (APEX_JSON), con filtros, orden y paginación.</li>
  <li><b>La vista inicial</b> de la cuadrícula, creada con un script reutilizable que registra el grid y su vista en un solo paso.</li>
  <li><b>Las opciones del menú de tres puntos</b> y los procesos que ejecutan cada una (aprobar, rechazar, pagar…), con sus validaciones en el servidor.</li>
  <li><b>Los modales de detalle</b> y el refresco de la cuadrícula al cerrarlos.</li>
  <li>También le fui agregando opciones al propio plugin, por ejemplo el menú de tres puntos en filas padre de una cuadrícula en árbol.</li>
</ul>

<h3>Cómo se guarda una vista</h3>
<p>Una vista es un pequeño documento con las columnas visibles (en orden), el orden activo, los filtros y el tamaño de página. En la demo se guarda en tu navegador; en la aplicación real queda asociada al usuario y a la cuadrícula, y se carga sola al abrir la pantalla.</p>

<h3>¿Qué replica esta demo?</h3>
<p>La demo recrea en el navegador las <b>vistas guardadas</b>, el <b>orden y los filtros</b>, el <b>menú de tres puntos por estado</b>, las <b>acciones masivas</b>, la <b>exportación a CSV</b> y el <b>refresco</b> de la cuadrícula; con la simulación en vivo, otros "usuarios" cambian estados mientras la miras. Todo con <b>datos ficticios</b>. <b>No incluye</b> el plugin real, la base de datos ni los permisos por rol. El JSON que muestra es ilustrativo.</p>
`;
