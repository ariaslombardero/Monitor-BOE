// Utilidades de las funciones del servidor (api/). Las funciones solo leen del BOE lo que pide el navegador,
// con la fecha y la referencia validadas, y no guardan nada: no hay base de datos ni registro de consultas.
import { esFecha, esId, fechaMinima, hoy, type Fecha } from '../lib/boe.js';

const UA = 'MonitorBOE-MencIA/2.0 (+https://mencia.deputacionlugo.org)';

/** Lee una dirección del BOE con un tiempo máximo y un reintento si falla la red o el BOE da un error 5xx. */
export async function traer(url: string, init: RequestInit = {}, intentos = 2): Promise<Response> {
  let ultimo: unknown;
  for (let i = 0; i < intentos; i++) {
    try {
      const r = await fetch(url, { ...init, headers: { 'User-Agent': UA, Accept: '*/*', ...init.headers }, signal: AbortSignal.timeout(15_000) });
      if (r.status < 500 || i === intentos - 1) return r;
    } catch (e) {
      ultimo = e;
    }
  }
  throw ultimo ?? new Error('Sin respuesta del BOE');
}

export function json(datos: unknown, estado = 200, cache = 'no-store'): Response {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' },
  });
}

/**
 * Caché de la CDN. Lo ya publicado no cambia, pero se guarda una semana como mucho: así ninguna copia dura mucho
 * más que los 4 meses en que el BOE ofrece libremente los edictos.
 */
export const CACHE_PUBLICADO = 'public, max-age=3600, s-maxage=604800';
export const CACHE_CORTO = 'public, max-age=60, s-maxage=300';
export const CACHE_DIA = 'public, max-age=600, s-maxage=86400';

export type Validacion = { ok: true; fecha: Fecha } | { ok: false; respuesta: Response; estado?: 'futuro' | 'fuera_de_plazo' };

/** La fecha tiene que existir, no ser futura y estar dentro de los 4 meses de acceso libre. */
export function validarFecha(f: string | null): Validacion {
  if (!esFecha(f)) return { ok: false, respuesta: json({ error: 'Fecha no válida: use AAAA-MM-DD.' }, 400) };
  const h = hoy();
  if (f > h) return { ok: false, estado: 'futuro', respuesta: json({ error: 'La fecha es posterior a hoy.', estado: 'futuro' }, 400) };
  if (f < fechaMinima(h)) return { ok: false, estado: 'fuera_de_plazo', respuesta: json({ error: 'El BOE solo ofrece libremente los últimos 4 meses.', estado: 'fuera_de_plazo' }, 400) };
  return { ok: true, fecha: f };
}

export function validarId(id: string | null): Response | null {
  return esId(id) ? null : json({ error: 'Referencia no válida: tiene que ser BOE-J-AAAA-NNNNNN.' }, 400);
}
