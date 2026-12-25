/** Exporta módulos y proyectos de MySQL a JSON estático (docs/) para GitHub Pages. */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../server/src/config';
import { pool, rows } from '../server/src/db';
import type { Modulo, Proyecto, TecnicaItem } from '../server/src/types';

const modulos = await rows<Modulo>('SELECT * FROM modulos ORDER BY orden, id');
const proyectos = await rows<Proyecto>('SELECT * FROM proyectos ORDER BY id DESC');
await writeFile(path.join(config.publicDir, 'modulos.json'), JSON.stringify(modulos, null, 1));
const tecnica = await rows<TecnicaItem>('SELECT * FROM proyecto_tecnica ORDER BY proyecto_id, orden, id');
await writeFile(path.join(config.publicDir, 'tecnica.json'), JSON.stringify(tecnica, null, 1));
await writeFile(path.join(config.publicDir, 'projects.json'), JSON.stringify(proyectos, null, 1));
console.log(`Exportados ${modulos.length} módulos, ${proyectos.length} proyectos y ${tecnica.length} capacidades técnicas a docs/`);
await pool.end();
