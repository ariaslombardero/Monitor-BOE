// GET /api/edicto?id=BOE-J-…&fecha=AAAA-MM-DD → datos de un edicto: información adicional, deudor, NIF…
import { urlHtml } from '../src/lib/boe.js';
import { leerEdicto } from '../src/lib/parser.js';
import { CACHE_PUBLICADO, json, traer, validarFecha, validarId } from '../src/servidor/http.js';

export async function GET(request: Request): Promise<Response> {
  const q = new URL(request.url).searchParams;
  const id = q.get('id');
  const malId = validarId(id);
  if (malId) return malId;
  const v = validarFecha(q.get('fecha'));
  if (v.ok === false) return v.respuesta;
  try {
    const r = await traer(urlHtml(id!));
    if (r.status === 404) return json({ error: 'El BOE no tiene ese edicto.' }, 404);
    if (!r.ok) return json({ error: `El BOE respondió ${r.status}.` }, 502);
    return json(leerEdicto(await r.text(), id!), 200, CACHE_PUBLICADO);
  } catch {
    return json({ error: 'No se pudo conectar con el BOE.' }, 502);
  }
}
