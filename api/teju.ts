// GET /api/teju?fecha=AAAA-MM-DD|ultimo → edictos concursales de toda España de ese día, con su provincia.
// El filtro de ámbito (Galicia, Lugo) se aplica en el navegador, así una sola copia en caché sirve para todos.
import { fechaDeUrl, hoy, urlIndice, urlUltimo, type IndiceDia } from '../src/lib/boe.js';
import { leerIndice, otrosNumerosDelDia } from '../src/lib/teju.js';
import { CACHE_CORTO, CACHE_DIA, CACHE_PUBLICADO, json, traer, validarFecha } from '../src/servidor/http.js';

export async function GET(request: Request): Promise<Response> {
  let pedida = new URL(request.url).searchParams.get('fecha');
  const esUltimo = pedida === 'ultimo';
  try {
    if (esUltimo) {
      // El BOE responde con una redirección al índice del último suplemento publicado
      const r = await traer(urlUltimo, { redirect: 'manual' });
      pedida = fechaDeUrl(r.headers.get('location') ?? '') ?? fechaDeUrl(r.url);
      if (!pedida) return json({ error: 'El BOE no indica cuál es el último suplemento.' }, 502);
    }
    const v = validarFecha(pedida);
    // Más de 4 meses o fecha futura: es un estado del día, no un error
    if (v.ok === false) {
      if (v.estado) return json({ fecha: pedida ?? '', estado: v.estado, numeroBoe: null, edictos: [] } satisfies IndiceDia, 200, CACHE_DIA);
      return v.respuesta;
    }
    const fecha = v.fecha;
    const esHoy = fecha === hoy();
    const r = await traer(urlIndice(fecha));
    if (r.status === 404) {
      const sin: IndiceDia = { fecha, estado: 'sin_suplemento', numeroBoe: null, edictos: [] };
      return json(sin, 200, esHoy ? CACHE_CORTO : CACHE_DIA);
    }
    if (!r.ok) return json({ fecha, estado: 'error', numeroBoe: null, edictos: [], mensaje: `El BOE respondió ${r.status}.` } satisfies IndiceDia, 502);
    let html = await r.text();
    // Con un BOE extraordinario, el BOE lleva a su sumario (/boe/…): el Tablón Edictal está en el otro número del día
    if (r.url && !r.url.includes('/boe_j/')) {
      const numeros = otrosNumerosDelDia(html);
      let hallado = false;
      for (const n of numeros ?? []) {
        const otro = await traer(urlIndice(fecha, n));
        if (!otro.ok && otro.status !== 404) return json({ fecha, estado: 'error', numeroBoe: null, edictos: [], mensaje: `El BOE respondió ${otro.status}.` } satisfies IndiceDia, 502);
        if (!otro.ok || !otro.url.includes('/boe_j/')) continue;
        html = await otro.text();
        hallado = true;
        break;
      }
      if (numeros && !hallado) return json({ fecha, estado: 'sin_suplemento', numeroBoe: null, edictos: [] } satisfies IndiceDia, 200, CACHE_CORTO);
    }
    const indice = leerIndice(html, fecha);
    const cache = esUltimo || esHoy ? CACHE_CORTO : indice.estado === 'ok' ? CACHE_PUBLICADO : CACHE_DIA;
    return json(indice, 200, cache);
  } catch {
    return json({ fecha: pedida, estado: 'error', numeroBoe: null, edictos: [], mensaje: 'No se pudo conectar con el BOE.' }, 502);
  }
}
