# Portafolio · Josué Daniel Villeda

Sitio web + API + lector de archivos de **Packet Tracer**, todo en **TypeScript**.

```
shared/            Tipos compartidos por la API y el sitio
  domain.ts          Modulo, Proyecto
  topology.ts        Modelo de topología (dispositivos, enlaces, servicios)
server/
  src/
    index.ts           Arranque de Express (API + sitio estático)
    config.ts · db.ts  Configuración y MySQL
    routes/            modulos.ts · proyectos.ts · tecnica.ts   (una responsabilidad por archivo)
    middleware/        auth.ts (clave de admin) · upload.ts (multer)
    services/          topologia.ts (genera la topología al subir un .pkt)
    pkt/               ← lector de Packet Tracer
      twofish-eax.ts     Twofish-EAX sobre el bloque Twofish
      decoder.ts         .pkt → XML (descifra y descomprime)
      extract.ts         XML → Topology (dispositivos, enlaces, IPs, VLANs, DHCP, DNS…)
      sanitize.ts        Oculta contraseñas/claves de las configuraciones
  db/schema.sql        Esquema de MySQL
  tests/               Pruebas con un .pkt real
web/
  index.html · proyecto.html · tecnica.html   Páginas (portada, detalle de proyecto, área técnica)
  partials/            Piezas HTML compartidas (menú, visores, formulario) que el build inserta
  styles/              CSS por responsabilidad (tokens, layout, módulos, topología…)
  src/
    main.ts            Arranque de la portada
    pages/             project.ts (detalle de un proyecto) · tech.ts (área técnica)
    api.ts · state.ts  Datos (API o JSON estático) y estado
    ui/                Una pieza de interfaz por archivo
      modules/           cards · notes · timeline · render
      admin/             item-form · modules-manager
      topology/          render · details · pathfinding · simulation · pan-zoom · viewer
      chrome.ts          Fondo, menú y datos comunes a todas las páginas
      project/           detail.ts (página del proyecto) · tech-form.ts
      tech-card.ts       Tarjeta de una capacidad técnica
      demo-viewer.ts     Abre la demo interactiva de un proyecto
  src/demos/           Demos interactivas con datos ficticios (una carpeta por demo)
    registry.ts          Clave → demo (aquí se registra una nueva)
    orden-cambio/        model.ts (lógica) · data.ts · docs.ts · ui.ts
    encuestas/           model.ts (lógica + enlace firmado SHA-256) · data.ts · docs.ts · ui.ts
  tests/               Pruebas de la lógica de las demos
scripts/               build-web.mjs · export-data.ts · reprocess-topologies.ts · pkt-inspect.ts · publish.sh
docs/                  Sitio compilado + uploads (esto es lo que publica GitHub Pages)
```

## Uso diario

```bash
npm run dev            # API + sitio en http://localhost:3000 (modo administrador)
npm run watch:web      # recompila el sitio al guardar (en otra terminal)
npm run build          # comprueba tipos y compila web/ → docs/
npm test               # pruebas del lector de Packet Tracer
npm run pkt -- archivo.pkt          # inspecciona un .pkt desde la terminal
npm run topologias     # regenera la topología de todos los .pkt ya subidos
npm run publish:site   # build + exporta datos + commit + push (GitHub Pages)
```

Primera vez: `brew install mysql && brew services start mysql`, `npm install`, `npm run db:setup`
y un `.env` con `ADMIN_KEY=...`.

## Cómo funciona la topología automática

Al subir un `.pkt`/`.pka` desde un módulo de tipo *tarjetas*, el servidor
(`services/topologia.ts`) lo descifra (`pkt/decoder.ts`), extrae la topología
(`pkt/extract.ts`) y guarda un JSON junto al archivo. La tarjeta muestra
**Explorar topología** y el visor (`web/src/ui/topology/`) dibuja los dispositivos
en sus posiciones originales, muestra IPs/VLANs/DHCP/DNS/rutas reales y simula
paquetes sobre los enlaces. Las configuraciones se publican **sin secretos**.

## Dónde añadir cosas

- **Nuevo tipo de módulo**: `shared/domain.ts` (TipoModulo) → `server/db/schema.sql` →
  `web/src/ui/modules/` (un archivo de render) → `render.ts`.
- **Leer más datos del .pkt** (ACLs, DHCP de routers…): `server/src/pkt/extract.ts` y
  `shared/topology.ts`; luego mostrarlo en `web/src/ui/topology/details.ts`.
- **Nuevo tipo de archivo subible**: `server/src/middleware/upload.ts`.

## Demos interactivas

Un proyecto puede tener una demo (campo *Demo interactiva* del formulario = clave del registro).
Para una nueva: crea `web/src/demos/<clave>/` con su lógica en `model.ts` (sin DOM, con tests),
expón `mount(root)` y regístrala en `web/src/demos/registry.ts`. Usa siempre **datos ficticios**:
el código y los datos reales de proyectos de trabajo no se publican.

Demos incluidas (clave → carpeta en `web/src/demos/`):

| Clave | Qué simula |
|---|---|
| `orden-cambio` | Orden de cambio con cálculo de montos y flujo de aprobación |
| `encuestas` | Encuestas por correo con enlaces firmados y resultados |
| `planilla` | Planilla administrativa: cálculo, validaciones y autorización por centro de costo |
| `grid-vistas` | Cuadrícula con vistas guardadas, menú de tres puntos y simulación en vivo |
| `tickets` | Mesa de ayuda con roles (solicitante / soporte), estrellas y simulación en vivo |

Cada demo exporta `mountX(root)` y devuelve una función para desmontarla; la lógica pura va en
`model.ts` y se prueba en `web/tests/`. Los ayudantes comunes (formato de moneda, `localStorage`)
están en `web/src/demos/shared.ts`. La franja **Demos en vivo** de la portada se arma sola con todo
proyecto cuya clave de demo exista en el registro (usa `icon` y `summary` de cada entrada).

## Plan de crecimiento 2027

`web/static/plan.html` es un archivo único (sin dependencias) con el plan semanal de 26 semanas y su seguimiento:
casillas por tarea con fecha, historial con rachas, bitácora y copia de seguridad en JSON/CSV. Todo se guarda
en el `localStorage` del navegador (clave `plan-crecimiento-2027-v1`), no en el servidor. `npm run build:web` lo copia a
`docs/plan.html`, así que se publica en `…/plan.html` (con `noindex` y sin enlace desde el menú). Edita siempre la copia de
`web/static/`; `docs/` se regenera.

## Detalle por proyecto

Cada proyecto tiene su página (`proyecto.html?id=N`) con su resumen, su **área técnica** (tabla `proyecto_tecnica`,
editable desde esa página en modo administrador) y **lo que me llevo** (columna `aprendizaje`). La entrada
"Área técnica" del menú abre `tecnica.html`, que reúne todas las capacidades con búsqueda y filtro por tecnología.
