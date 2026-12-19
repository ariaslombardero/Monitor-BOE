// Páginas de resultados. 20 por página: un día de Galicia suele caber en una, y «Toda España» no se hace interminable.
export const POR_PAGINA = 20;

export interface Pagina {
  /** Página actual, de 1 a `paginas` (si se pide una que ya no existe, la última). */
  actual: number;
  paginas: number;
  /** Primer y último elemento de la página, contando desde 1. Los dos son 0 si no hay ninguno. */
  desde: number;
  hasta: number;
}

export function paginar(total: number, pedida: number, porPagina = POR_PAGINA): Pagina {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const actual = Math.min(Math.max(1, pedida), paginas);
  return { actual, paginas, desde: total ? (actual - 1) * porPagina + 1 : 0, hasta: Math.min(actual * porPagina, total) };
}

/**
 * Números que se ven al final de la lista, con null donde van los puntos suspensivos: 1 … 4 [5] 6 … 24. Siempre están la
 * primera, la última y la actual, y siempre hay los mismos huecos, para que «Siguiente» no se mueva al pulsarlo.
 */
export function numerosDePagina(actual: number, paginas: number, vecinas = 1): (number | null)[] {
  const huecos = 5 + 2 * vecinas;
  const serie = (desde: number, hasta: number) => Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
  if (paginas <= huecos) return serie(1, paginas);
  const seguidas = huecos - 2;
  if (actual <= vecinas + 3) return [...serie(1, seguidas), null, paginas];
  if (actual >= paginas - vecinas - 2) return [1, null, ...serie(paginas - seguidas + 1, paginas)];
  return [1, null, ...serie(actual - vecinas, actual + vecinas), null, paginas];
}
