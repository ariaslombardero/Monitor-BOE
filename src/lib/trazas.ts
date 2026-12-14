// Trazabilidad: qué líneas del PDF firmado hay que marcar. Siempre se marcan (en amarillo) las del deudor y su
// CIF/DNI/NIE; si se ha pulsado un dato de la tarjeta, sus líneas se marcan además en naranja, para comprobar de
// dónde sale. Trabaja con el texto de cada línea del PDF, así que se puede probar sin pdf.js.
import { normalizarNif } from './nif.js';

export type CampoTraza = 'deudor' | 'nif' | 'numero' | 'fecha' | 'resolucion' | 'objeto';

/** El dato que se ha pulsado en la tarjeta. */
export interface Objetivo {
  campo: CampoTraza;
  valor: string;
}

export interface DatosBase {
  deudor: string | null;
  /** CIF/DNI/NIE válido o, si no lo hay, el publicado con el control equivocado. */
  nif: string | null;
}

export type TipoMarca = 'base' | 'objetivo';

const normal = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/\s+/g, ' ').trim();
const compacto = (s: string) => normalizarNif(s);

function encaja(campo: CampoTraza, valor: string, linea: string): boolean {
  const t = normal(linea);
  const v = normal(valor);
  if (!v) return false;
  switch (campo) {
    case 'deudor': {
      if (t.includes(v)) return true;
      // Si el nombre se parte entre dos líneas, vale la línea con sus dos primeras palabras
      const inicio = v.split(' ').slice(0, 2).join(' ');
      return inicio.length > 6 && t.includes(inicio);
    }
    case 'nif':
      return compacto(linea).includes(compacto(valor));
    case 'numero':
    case 'fecha':
      return t.replace(/\s/g, '').includes(v.replace(/\s/g, ''));
    case 'resolucion':
      // «Auto», sola en su línea (o «Auto.»)
      return t.replace(/[.:]$/, '') === v;
    case 'objeto':
      return t.includes('OBJETO DE LA PUBLICACION') || t.replace(/[.:]$/, '') === v;
  }
}

/** Para cada línea del PDF, si hay que marcarla y cómo. */
export function lineasMarcadas(lineas: string[], base: DatosBase, objetivo: Objetivo | null): Map<number, TipoMarca> {
  const res = new Map<number, TipoMarca>();
  lineas.forEach((l, i) => {
    if (objetivo && encaja(objetivo.campo, objetivo.valor, l)) res.set(i, 'objetivo');
    else if ((base.deudor && encaja('deudor', base.deudor, l)) || (base.nif && encaja('nif', base.nif, l))) res.set(i, 'base');
  });
  return res;
}
