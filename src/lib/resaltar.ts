// Trozos de un texto para pintarlo con los NIF resaltados y, si se ha escrito algo en el buscador, sus apariciones.
import { buscarNifs } from './nif.js';

export interface Trozo {
  texto: string;
  /** nif_no_valido: CIF/DNI/NIE con la letra o el carácter de control equivocados. */
  marca: 'nif' | 'nif_no_valido' | 'filtro' | null;
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');

export function trocear(texto: string, filtro = ''): Trozo[] {
  const marcas: { ini: number; fin: number; marca: NonNullable<Trozo['marca']> }[] = [];
  const mayus = texto.toUpperCase();
  if (mayus.length === texto.length) {
    for (const n of buscarNifs(mayus)) marcas.push({ ini: n.inicio, fin: n.inicio + n.original.length, marca: n.valido ? 'nif' : 'nif_no_valido' });
  }
  const f = sinTildes(filtro.trim()).toLowerCase();
  const base = sinTildes(texto).toLowerCase();
  // Solo si quitar las tildes no cambia la longitud (siempre, salvo caracteres raros): así las posiciones valen
  if (f.length >= 2 && base.length === texto.length) {
    for (let i = base.indexOf(f); i >= 0; i = base.indexOf(f, i + f.length)) marcas.push({ ini: i, fin: i + f.length, marca: 'filtro' });
  }
  marcas.sort((a, b) => a.ini - b.ini);
  const res: Trozo[] = [];
  let pos = 0;
  for (const m of marcas) {
    if (m.ini < pos) continue;
    if (m.ini > pos) res.push({ texto: texto.slice(pos, m.ini), marca: null });
    res.push({ texto: texto.slice(m.ini, m.fin), marca: m.marca });
    pos = m.fin;
  }
  if (pos < texto.length) res.push({ texto: texto.slice(pos), marca: null });
  return res;
}

/** ¿Contiene el texto lo buscado? Sin tildes ni mayúsculas; un NIF se compara sin puntos ni guiones. */
export function coincideFiltro(textos: (string | null | undefined)[], filtro: string): boolean {
  const f = sinTildes(filtro.trim()).toLowerCase();
  if (!f) return true;
  const unido = sinTildes(textos.filter(Boolean).join(' ')).toLowerCase();
  if (unido.includes(f)) return true;
  const fNif = f.replace(/[\s.\-]/g, '');
  return fNif.length >= 5 && unido.replace(/[\s.\-]/g, '').includes(fNif);
}
