import type { Categoria, Ticket } from './model';

/** Datos 100 % ficticios. Las fechas se calculan respecto a "ahora" para que la demo siempre se vea viva. */

const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA;

export const SOLICITANTES = ['Marco Lemus', 'Patricia Solís', 'Jorge Arriaga', 'Helena Barrios', 'Rosa Villatoro', 'Eduardo Ramírez', 'Daniela Orozco'];

export const PROBLEMAS: { asunto: string; descripcion: string; categoria: Categoria }[] = [
  { asunto: 'La impresora del piso 3 no imprime', descripcion: 'Aparece el mensaje de error y la cola de impresión se queda detenida.', categoria: 'Hardware' },
  { asunto: 'No puedo entrar al módulo de compras', descripcion: 'Me dice que no tengo permisos desde el lunes, antes sí entraba.', categoria: 'Accesos' },
  { asunto: 'El internet está lento en la sala 2', descripcion: 'Las videollamadas se cortan y las páginas tardan mucho en cargar.', categoria: 'Redes' },
  { asunto: 'Instalar el programa de diseño', descripcion: 'Necesito el programa instalado en mi equipo para el proyecto nuevo.', categoria: 'Software' },
  { asunto: 'Teclado con teclas que no responden', descripcion: 'Varias teclas dejaron de funcionar y no puedo escribir mi contraseña.', categoria: 'Hardware' },
  { asunto: 'El correo no sincroniza en el celular', descripcion: 'Desde ayer no me llegan los correos nuevos al teléfono.', categoria: 'Software' },
  { asunto: 'Restablecer contraseña de la VPN', descripcion: 'Olvidé la contraseña y el enlace de recuperación no me llega.', categoria: 'Accesos' },
  { asunto: 'Cable de red dañado en el escritorio 14', descripcion: 'El cable tiene el conector roto y se desconecta solo.', categoria: 'Redes' },
];

const T = (id: number, asunto: string, descripcion: string, categoria: Categoria, solicitante: string, asignado: string, estado: Ticket['estado'], haceMs: number, extra: Partial<Ticket> = {}): Ticket => ({
  id, asunto, descripcion, categoria, solicitante, asignado, estado, creado: Date.now() - haceMs, adjuntos: [], seguimientos: [], ...extra,
});

export function ticketsIniciales(): Ticket[] {
  const ahora = Date.now();
  return [
    T(2041, 'No funciona la impresora del piso 2', 'Cuando mando a imprimir no pasa nada y aparece "error de cola".', 'Hardware', 'Laura Pineda', 'Rocío Lemus', 'finalizado', 5 * HORA + 20 * MIN, {
      adjuntos: ['captura-error.png'], atendido: ahora - 4 * HORA, finalizado: ahora - 3 * HORA, tipoAtencion: 'Presencial', tipoCierre: 'Solucionado',
      solucion: 'Se reinició el servicio de cola de impresión y se reinstaló el controlador.',
      seguimientos: [{ id: 1, fecha: ahora - 3.5 * HORA, autor: 'Rocío Lemus', tipo: 'publico', mensaje: 'Estoy revisando la impresora en el sitio.', minutos: 25 }],
    }),
    T(2042, 'Acceso al módulo de reportes', 'Necesito permisos de consulta en el módulo de reportes para el cierre.', 'Accesos', 'Laura Pineda', 'Pablo Sosa', 'atencion', 2 * HORA + 10 * MIN, {
      atendido: ahora - 1 * HORA, tipoAtencion: 'Remota',
      seguimientos: [
        { id: 2, fecha: ahora - 50 * MIN, autor: 'Pablo Sosa', tipo: 'publico', mensaje: 'Ya envié la solicitud de permiso a tu jefatura para que la autorice.', minutos: 15 },
        { id: 3, fecha: ahora - 30 * MIN, autor: 'Pablo Sosa', tipo: 'tecnico', mensaje: 'Rol de consulta pendiente de aprobación en el sistema de permisos.', minutos: 10 },
      ],
    }),
    T(2043, 'El correo no sincroniza en el celular', 'Desde ayer no me llegan los correos nuevos al teléfono.', 'Software', 'Laura Pineda', 'Víctor Girón', 'nuevo', 18 * MIN),
    T(2044, 'Monitor que parpadea', 'La pantalla parpadea cada pocos minutos y duele la vista.', 'Hardware', 'Marco Lemus', 'Pablo Sosa', 'nuevo', 55 * MIN),
    T(2045, 'Error al generar el reporte mensual', 'El reporte se queda cargando y luego muestra un error en pantalla.', 'Software', 'Patricia Solís', 'Pablo Sosa', 'atencion', 3 * HORA, {
      atendido: ahora - 2 * HORA, tipoAtencion: 'Remota',
      seguimientos: [{ id: 4, fecha: ahora - 1.5 * HORA, autor: 'Pablo Sosa', tipo: 'publico', mensaje: 'Estoy reproduciendo el error con tu usuario.', minutos: 30 }],
    }),
    T(2046, 'Cambio de contraseña de la VPN', 'Olvidé mi contraseña y necesito restablecerla.', 'Accesos', 'Jorge Arriaga', 'Rocío Lemus', 'cerrado', 2 * DIA, {
      atendido: ahora - 2 * DIA + 10 * MIN, finalizado: ahora - 2 * DIA + 40 * MIN, tipoAtencion: 'Remota', tipoCierre: 'Solucionado', solucion: 'Se restableció la contraseña y se verificó el acceso.', estrellas: 5,
    }),
    T(2047, 'Instalar Office en la laptop nueva', 'La laptop llegó sin programas de oficina.', 'Software', 'Laura Pineda', 'Pablo Sosa', 'cerrado', 3 * DIA, {
      atendido: ahora - 3 * DIA + 20 * MIN, finalizado: ahora - 3 * DIA + 2 * HORA, tipoAtencion: 'Presencial', tipoCierre: 'Solucionado', solucion: 'Se instaló y activó el paquete de oficina.', estrellas: 4,
    }),
    T(2048, 'La laptop no carga la batería', 'El cargador conecta pero la batería se queda en 0 %.', 'Hardware', 'Helena Barrios', 'Pablo Sosa', 'nuevo', 4 * HORA + 5 * MIN, { adjuntos: ['foto-cargador.jpg'] }),
  ];
}
