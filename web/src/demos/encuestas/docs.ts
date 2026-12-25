/** Documentación del proyecto real (sin código, datos de personas ni secretos). */
export const DOCS_HTML = `
<h3>¿Qué problema resuelve?</h3>
<p>Un módulo de <b>encuestas</b> integrado a un sistema empresarial: se diseña la encuesta, se elige a quién enviarla (empleados, proveedores o clientes), cada persona recibe un <b>correo con su enlace personal</b> y responde sin iniciar sesión. El sistema sabe en todo momento <b>quién respondió qué</b>. Está hecho en <b>Oracle APEX con PL/SQL</b>.</p>

<h3>Flujo completo</h3>
<div class="oc-flow">
  <span>Diseñar</span><i>→</i><span>Test en vivo</span><i>→</i><span>Publicar</span><i>→</i><span>Correo con enlace</span><i>→</i><span>Página pública</span><i>→</i><span class="ok">Resultados</span>
</div>

<h3>Pantallas</h3>
<ul>
  <li><b>Maestro de encuestas:</b> listado, versiones y estado (borrador, activo…).</li>
  <li><b>Editor:</b> grupos y preguntas con tipos (texto, número, opción única, casillas, escala Likert, NPS), obligatoriedad, peso en puntos, "auto-balancear" y <b>visibilidad condicional</b> ("aparece si…").</li>
  <li><b>Test en vivo:</b> la encuesta se prueba tal como la verá quien responde, desde el mismo editor, sin guardar nada.</li>
  <li><b>Publicar:</b> fechas, respuestas múltiples, nota mínima y la <b>audiencia</b>: se parte de una vista de la base de datos del módulo, se filtra (por ejemplo "puesto = programador") y se ve cuántos recibirán la encuesta, con el correo editable y los que no tienen correo marcados.</li>
  <li><b>Encuestas a responder:</b> bandeja del usuario autenticado con sus pendientes.</li>
  <li><b>Página pública de respuesta:</b> la que se abre desde el correo.</li>
  <li><b>Dashboard y resultados:</b> tasa de respuesta, resumen por pregunta y respuesta individual de cada participante.</li>
</ul>

<h3>El enlace del correo y cómo se sabe quién responde</h3>
<ul>
  <li>Al publicar, el sistema crea un <b>registro de respuesta por participante</b> y le arma un enlace con dos datos: el id de ese registro y un <b>token</b>.</li>
  <li>El token no es un cifrado que se "descifre": es una <b>firma</b>. Se calcula con SHA-256 sobre el id, el código de la persona, la versión, la fecha de publicación y un <b>secreto que sólo conoce el servidor</b>.</li>
  <li>La página pública (otra página de la misma aplicación, accesible sin sesión) recibe el enlace, <b>busca el registro, recalcula la firma y la compara</b>. Si coincide, sabe con certeza quién es el participante; si el enlace se alteró o es de otra persona, responde "El enlace no es válido".</li>
  <li>Comprueba además que la publicación siga <b>vigente</b> (un enlace de una publicación anterior deja de servir), que la encuesta esté <b>dentro de sus fechas</b> y que la persona <b>no haya respondido ya</b> (salvo que se permitan respuestas múltiples).</li>
  <li>Las respuestas se guardan como JSON asociadas a ese registro, por lo que quedan ligadas a la persona.</li>
</ul>

<h3>Otras decisiones de diseño</h3>
<ul>
  <li><b>Audiencia por vistas:</b> cada módulo define su vista de destinatarios; el sistema detecta si son empleados, proveedores o clientes por las columnas que trae, y valida el nombre de la vista antes de usarla.</li>
  <li><b>Correos en cola:</b> los envíos se encolan y el resultado se reporta (enviados, sin correo, con error). Existe la acción de <b>reenviar a pendientes</b>.</li>
  <li><b>Cada publicación es independiente:</b> republicar invalida los enlaces anteriores.</li>
  <li><b>Observación de seguridad:</b> el secreto de la firma conviene guardarlo en una configuración protegida y no dentro del código, y rotarlo periódicamente.</li>
</ul>

<h3>¿Qué replica esta demo?</h3>
<p>La demo reproduce el flujo de punta a punta en el navegador con <b>personas y datos ficticios</b>: diseñar una encuesta, probarla en vivo, publicar a una audiencia filtrada, ver los correos con sus enlaces, abrir un enlace, <b>alterarlo para comprobar que se rechaza</b>, responder y ver los resultados. La firma usa SHA-256 real (Web Crypto). <b>No envía correos reales</b>, no tiene base de datos ni código del sistema original.</p>
`;
