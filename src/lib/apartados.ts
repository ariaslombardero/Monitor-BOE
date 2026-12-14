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
