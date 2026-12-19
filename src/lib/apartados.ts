// Apartados del edicto tal como los publica el BOE (ÓRGANO JUDICIAL, PROCEDIMIENTO, RESOLUCIÓN PROCESAL,
// DESTINATARIOS, INFORMACIÓN ADICIONAL), para «Ver el edicto completo» y para las exportaciones. Se parte del texto
// completo que ya devuelve la API, así que no hace falta pedir nada más al BOE.

export const TITULOS_APARTADO = ['ÓRGANO JUDICIAL', 'PROCEDIMIENTO', 'RESOLUCIÓN PROCESAL', 'DESTINATARIOS', 'INFORMACIÓN ADICIONAL'] as const;
export type TituloApartado = (typeof TITULOS_APARTADO)[number];

export interface Apartado {
  titulo: TituloApartado;
  /** Una línea por dato o párrafo. «Objeto de la publicación edictal:» va unido a su valor. */
  lineas: string[];
}

/**
 * Divide el texto completo en sus apartados. Lo anterior a «EDICTO» (datos de publicación) se descarta, porque ya
 * se muestra en la tarjeta. Devuelve [] si el edicto no tiene los apartados habituales.
 */
export function apartados(textoCompleto: string): Apartado[] {
  const lineas = textoCompleto.split('\n').map((l) => l.trim());
  const inicio = lineas.indexOf('EDICTO');
  const res: Apartado[] = [];
  for (const l of lineas.slice(inicio + 1)) {
    if (!l) continue;
    const titulo = TITULOS_APARTADO.find((t) => t === l);
    if (titulo) {
      res.push({ titulo, lineas: [] });
      continue;
    }
    const actual = res[res.length - 1];
    if (!actual) continue;
    const previa = actual.lineas[actual.lineas.length - 1];
    // «Objeto de la publicación edictal:» y su valor en la línea siguiente
    if (previa?.endsWith(':') && !/:\s*\S/.test(previa)) actual.lineas[actual.lineas.length - 1] = `${previa} ${l}`;
    else actual.lineas.push(l);
  }
  return res;
}

/**
 * El edicto tiene sus apartados, pero no el de INFORMACIÓN ADICIONAL. Pasa en unos pocos: el juzgado no lo rellena o lo
 * escribe todo en DESTINATARIOS.
 */
export const sinInformacionAdicional = (a: Apartado[]) => a.length > 0 && !a.some((x) => x.titulo === 'INFORMACIÓN ADICIONAL' && x.lineas.length > 0);

export type CampoSituado = 'numero' | 'fecha' | 'resolucion' | 'objeto';

interface DatosSituados {
  numero_concurso: string | null;
  fecha_auto: string | null;
  tipoResolucion: string | null;
  objetoPublicacion: string | null;
}

/**
 * Qué dato detectado publica esa línea, para poder pulsarlo en su apartado. `resto` es lo que la línea dice además del
 * dato, como el plazo en «Objeto de la publicación edictal: Notificación. Plazo: 15 días».
 */
export function datoDeLinea(titulo: string, linea: string, d: DatosSituados): { campo: CampoSituado; resto: string } | null {
  if (titulo === 'PROCEDIMIENTO') return d.numero_concurso && linea === `Número: ${d.numero_concurso}` ? { campo: 'numero', resto: '' } : null;
  if (titulo !== 'RESOLUCIÓN PROCESAL') return null;
  if (d.fecha_auto && linea === `Fecha: ${d.fecha_auto}`) return { campo: 'fecha', resto: '' };
  if (d.tipoResolucion && linea === d.tipoResolucion) return { campo: 'resolucion', resto: '' };
  const objeto = `Objeto de la publicación edictal: ${d.objetoPublicacion}`;
  if (d.objetoPublicacion && (linea === objeto || linea.startsWith(`${objeto}. `))) return { campo: 'objeto', resto: linea.slice(objeto.length + 2).trim() };
  return null;
}
