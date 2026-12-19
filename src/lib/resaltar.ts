// Trozos de un texto para pintarlo con los NIF resaltados y, si se ha escrito algo en el buscador, sus apariciones.
import { buscarNifs } from './nif.js';

export interface Trozo {
  texto: string;
  /** nif_no_valido: CIF/DNI/NIE con la letra o el carácter de control equivocados. */
  marca: 'nif' | 'nif_no_valido' | 'filtro' | null;
  /** Dirección web que figura en el texto. */
  enlace?: string;
  /** Importe, plazo en días o nombre de un deudor: va en negrita. */
  fuerte?: boolean;
}

const RE_ENLACE = /(?:https?:\/\/|www\.)[^\s()<>«»"]+[^\s()<>«»".,;:]/gi;
const RE_FUERTE = /(?<![\d.,])\d[\d.]*,\d{2}\s?(?:€|euros)|(?<!\p{L})(?:quince|diez|veinte|cinco|treinta|\d{1,3})\s(?:d[ií]as)(?:\s(?:h[aá]biles|naturales))?(?!\p{L})/giu;

/** Como trocear, y además señala las direcciones web y lo que conviene ver de un vistazo. Para leer el texto del edicto. */
export function trocearLectura(texto: string, filtro = '', deudores: string[] = []): Trozo[] {
  const zonas: { ini: number; fin: number; enlace?: string; fuerte?: boolean }[] = [];
  for (const m of texto.matchAll(RE_ENLACE)) zonas.push({ ini: m.index, fin: m.index + m[0].length, enlace: /^www/i.test(m[0]) ? `https://${m[0]}` : m[0] });
  for (const m of texto.matchAll(RE_FUERTE)) zonas.push({ ini: m.index, fin: m.index + m[0].length, fuerte: true });
  for (const deudor of deudores) for (let i = texto.indexOf(deudor); i >= 0; i = texto.indexOf(deudor, i + deudor.length)) zonas.push({ ini: i, fin: i + deudor.length, fuerte: true });
  zonas.sort((a, b) => a.ini - b.ini);
  const res: Trozo[] = [];
  let pos = 0;
  for (const t of trocear(texto, filtro)) {
    const fin = pos + t.texto.length;
    // Cada trozo se corta donde empieza o acaba una zona, para que lo buscado se vea también dentro de ella
    while (pos < fin) {
      const dentro = zonas.find((z) => z.ini <= pos && pos < z.fin);
      const corte = Math.min(fin, dentro ? dentro.fin : (zonas.find((z) => z.ini > pos)?.ini ?? fin));
      res.push({ texto: texto.slice(pos, corte), marca: t.marca, ...(dentro?.enlace && { enlace: dentro.enlace }), ...(dentro?.fuerte && { fuerte: true }) });
      pos = corte;
    }
  }
  return res;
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
