import { mountEncuestas } from './encuestas/ui';
import { mountGridVistas } from './grid-vistas/ui';
import { mountOrdenCambio } from './orden-cambio/ui';
import { mountPlanilla } from './planilla/ui';
import { mountTickets } from './tickets/ui';

/** Una demo interactiva: se monta dentro de un contenedor y devuelve cómo desmontarla. */
export interface Demo {
  title: string;
  /** Icono de Font Awesome (sin el prefijo fa-) y una línea para la franja "Demos en vivo" de la portada. */
  icon: string;
  summary: string;
  mount: (root: HTMLElement) => () => void;
}

/**
 * Para agregar otra demo: crea su carpeta en web/src/demos/<clave>/, expón una función
 * mount(root) y regístrala aquí. Luego escribe la clave en el campo "Demo interactiva"
 * del proyecto.
 */
export const demos: Record<string, Demo> = {
  planilla: { title: 'Planilla administrativa', icon: 'file-invoice-dollar', mount: mountPlanilla,
    summary: 'Calcula una planilla en vivo, valídala y llévala por la autorización de cada centro de costo.' },
  tickets: { title: 'Sistema de tickets', icon: 'headset', mount: mountTickets,
    summary: 'Reporta y atiende tickets como solicitante o como soporte, con una simulación en vivo.' },
  'grid-vistas': { title: 'Cuadrícula con vistas guardadas', icon: 'table-list', mount: mountGridVistas,
    summary: 'Guarda vistas, filtra y ordena; mira cómo otros usuarios cambian estados mientras tanto.' },
  'orden-cambio': { title: 'Orden de Cambio', icon: 'file-signature', mount: mountOrdenCambio,
    summary: 'Registra un cambio de contrato, calcula su impacto y llévalo por el flujo de aprobación.' },
  encuestas: { title: 'Encuestas por correo', icon: 'square-poll-vertical', mount: mountEncuestas,
    summary: 'Diseña una encuesta, publícala con enlaces firmados y revisa los resultados.' },
};
