// GET /api/pdf?id=BOE-J-…&fecha=AAAA-MM-DD → PDF firmado del edicto, para el visor (el BOE no deja mostrarlo
// en un marco de otra web ni leerlo desde el navegador).
import { urlPdf } from '../src/lib/boe.js';
import { CACHE_PUBLICADO, json, traer, validarFecha, validarId } from '../src/servidor/http.js';

export async function GET(request: Request): Promise<Response> {
  const q = new URL(request.url).searchParams;
  const id = q.get('id');
  const malId = validarId(id);
  if (malId) return malId;
  const v = validarFecha(q.get('fecha'));
  if (v.ok === false) return v.respuesta;
  try {
    const r = await traer(urlPdf(v.fecha, id!));
    if (r.status === 404) return json({ error: 'El BOE no tiene ese PDF.' }, 404);
    const tipo = r.headers.get('content-type') ?? '';
    if (!r.ok || !tipo.includes('pdf')) return json({ error: 'El BOE no devolvió un PDF.' }, 502);
    return new Response(r.body, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${id}.pdf"`,
        'Cache-Control': CACHE_PUBLICADO,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return json({ error: 'No se pudo conectar con el BOE.' }, 502);
  }
}
