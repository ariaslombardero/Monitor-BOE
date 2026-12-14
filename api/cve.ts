// GET /api/cve?id=BOE-J-…&fecha=AAAA-MM-DD → { cve } del edicto. El CVE (código de verificación electrónica) solo
// figura en el PDF firmado, en sus metadatos y en el margen («cve: BOE-J-2026-0123…»): pasados 4 meses es lo que
// permite llegar al edicto. Se lee el PDF y se busca en sus bytes, sin interpretarlo.
import { urlPdf } from '../src/lib/boe.js';
import { CACHE_PUBLICADO, json, traer, validarFecha, validarId } from '../src/servidor/http.js';

/** CVE en el texto de los metadatos del PDF. */
export function cveDe(bytes: string): string | null {
  return /BOE-J-\d{4}-[0-9a-f]{16,64}(?![0-9a-f])/.exec(bytes)?.[0] ?? null;
}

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
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('pdf')) return json({ error: 'El BOE no devolvió un PDF.' }, 502);
    // latin1: cada byte, un carácter; los metadatos van en texto plano
    const texto = new TextDecoder('latin1').decode(await r.arrayBuffer());
    return json({ cve: cveDe(texto) }, 200, CACHE_PUBLICADO);
  } catch {
    return json({ error: 'No se pudo conectar con el BOE.' }, 502);
  }
}
