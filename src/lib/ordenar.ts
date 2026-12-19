// Ordena en pantalla la información adicional: separa puntos numerados, importes, datos y párrafos. Solo cambia la
// colocación: no redacta, no resume y no quita palabras. El TXT, los informes y «Copiar» usan el texto original.

export type Bloque =
  | { tipo: 'parrafo'; texto: string }
  /** «Etiqueta: valor», una por fila. Si el edicto la escribe con punto («Clase de concurso. VOLUNTARIO»), lo conserva. */
  | { tipo: 'datos'; pares: [string, string][] }
  /** Lista de deudas con su importe. */
  | { tipo: 'importes'; filas: [string, string][] }
  /** «1.º-», «II.-», «Primero.-»… con lo que va dentro. Sin número si el juzgado empieza a numerar en el 2. */
  | { tipo: 'punto'; numero: string; bloques: Bloque[] }
  /** «LUGO, 3 de diciembre de 2026.- El/La Letrado/a…» */
  | { tipo: 'firma'; texto: string };

const ORDINALES = ['PRIMERO', 'SEGUNDO', 'TERCERO', 'CUARTO', 'QUINTO', 'SEXTO', 'SÉPTIMO', 'OCTAVO', 'NOVENO', 'DÉCIMO'];
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const enTitulo = (s: string) => s[0] + s.slice(1).toLowerCase();
/** Detrás del número empieza una frase. */
const SIGUE = '(?=\\s*[«"“A-ZÁÉÍÓÚÑ])';

interface Familia {
  re: string;
  valor: (cifra: string) => number;
  /** Con guion («2.-») no hay duda de que es un punto, aunque vaya pegado al texto o detrás de una coma. */
  segura?: boolean;
}
/** Maneras de numerar de los juzgados. Los guiones de una lista sin numerar no entran: se confunden con los del texto. */
const FAMILIAS: Record<'guion' | 'ordinal' | 'parentesis' | 'romano' | 'palabra' | 'letra' | 'vineta', Familia> = {
  // «1.-», «1.º-», «1º.-», «1-»
  guion: { re: `(\\d{1,2})\\s?\\.?\\s?[ºª°]?\\.?\\s?[-–—]${SIGUE}`, valor: Number, segura: true },
  // «1.º», «1º.», «1º)»
  ordinal: { re: `(\\d{1,2})\\s?\\.?[ºª°]\\s?[.)]?${SIGUE}`, valor: Number },
  parentesis: { re: `(\\d{1,2})\\s?\\)${SIGUE}`, valor: Number },
  // «II.-», «II.»
  romano: { re: `([IVX]{1,4})\\s?\\.\\s?[-–—]?${SIGUE}`, valor: (c) => ROMANOS.indexOf(c) + 1 },
  palabra: { re: `(${[...ORDINALES, ...ORDINALES.map(enTitulo)].join('|')})\\s?[.:]\\s?[-–—]?${SIGUE}`, valor: (c) => ORDINALES.indexOf(c.toUpperCase()) + 1 },
  letra: { re: `([a-h])\\s?\\)${SIGUE}`, valor: (c) => c.charCodeAt(0) - 96 },
  vineta: { re: `([•·▪])\\s*${SIGUE}`, valor: () => 0 },
};
type NombreFamilia = keyof typeof FAMILIAS;

const EMPIEZA_PUNTO = new RegExp(`^(?:${Object.values(FAMILIAS).map((f) => f.re).join('|')})`, 'u');
const FIRMA = /^.{2,60}\d{4}\.?\s?-\s*(El|La|El\/La)\b/i;
/** Final de frase, nunca tras una abreviatura. */
const FRASE = /(?<=(?:\p{L}{4}|\d{2,}-?[A-Z]?|[)€”"])[.:]|(?:\p{L}{4}|€)\.)\s+(?=[«"“A-ZÁÉÍÓÚÑ])/u;
/** Detrás de «art.», «apartado», «n.º»… el número no es un punto de la lista. */
const REFERENCIA = /(?<!\p{L})(?:art[s.íc]*\w*|apartado|n[.úuº]\w*|plaza|secci[oó]n)\s*$/iu;
const EN_MITAD = /(?:(?<!\p{L})(?:y|de|la)|,)\s*$/iu;

interface Lista {
  familia: NombreFamilia;
  marcas: RegExpExecArray[];
  /** El juzgado empieza en el 2: lo de antes es el primer punto. */
  sinPrimero: boolean;
}

/** La lista que empieza antes, solo si sus números van en orden: 1, 2, 3… */
function buscarLista(t: string): Lista | null {
  let mejor: Lista | null = null;
  for (const [familia, f] of Object.entries(FAMILIAS) as [NombreFamilia, Familia][]) {
    const numeros = familia === 'guion' || familia === 'ordinal';
    const re = new RegExp((numeros ? '(?<![\\d/,]|\\d\\.)' : '(?<![\\p{L}\\d/.,ºª-])') + f.re, 'gu');
    const candidatas = [...t.matchAll(re)].filter((m) => {
      const antes = t.slice(Math.max(0, m.index - 14), m.index);
      return !REFERENCIA.test(antes) && (f.segura || !EN_MITAD.test(antes));
    });
    let marcas: RegExpExecArray[] = [];
    if (familia === 'vineta') marcas = candidatas;
    else
      for (const m of candidatas) {
        const v = f.valor(m[1]);
        const previa = marcas[marcas.length - 1];
        if (previa ? v === f.valor(previa[1]) + 1 : v === 1 || (v === 2 && familia !== 'letra')) marcas.push(m);
      }
    // «… inherentes. 2.- Que debo acordar…»: uno solo basta si es el 2 y empieza frase, porque el 1 es lo de antes
    const soloElDos = familia === 'guion' && marcas.length === 1 && f.valor(marcas[0][1]) === 2 && /[.;:]\s*$/.test(t.slice(0, marcas[0].index));
    if ((marcas.length >= 2 || soloElDos) && (!mejor || marcas[0].index < mejor.marcas[0].index))
      mejor = { familia, marcas, sinPrimero: familia !== 'vineta' && f.valor(marcas[0][1]) === 2 };
  }
  return mejor;
}

const esDato = (l: string) => /^[A-ZÁÉÍÓÚÑ][^:.;,]{1,58}:\s\S/.test(l) && (l.length < 130 || /:\s*(?:https?:|www)\S*$/.test(l));
/** «Clase de concurso. VOLUNTARIO»: solo vale si la línea de al lado también es un dato. */
const esDatoConPunto = (l: string) => /^[A-ZÁÉÍÓÚÑ][^:.;,]{5,48}\.\s\S/.test(l) && l.length < 130 && !/^(?:Don|Doña|D|Dña)\b/.test(l);

/** Un párrafo largo se parte en finales de frase. */
function partirParrafo(linea: string): Bloque[] {
  const res: string[] = [];
  let actual = '';
  for (const frase of linea.split(FRASE)) {
    if (actual.length > 160) {
      res.push(actual);
      actual = frase;
    } else actual = actual ? `${actual} ${frase}` : frase;
  }
  if (actual) res.push(actual);
  return res.map((texto) => ({ tipo: 'parrafo', texto }));
}

/** Importes, datos y párrafos de un texto sin puntos numerados. */
function sinPuntos(t: string): Bloque[] {
  const res: Bloque[] = [];
  const lineas = t.split('\n').map((x) => x.trim()).filter(Boolean);
  const tipos = lineas.map((l) => (esDato(l) ? ':' : esDatoConPunto(l) ? '.' : null));
  lineas.forEach((l, n) => {
    // «- BANCO, S.A. 14.344,06 € - FINANCIERA, S.L. 1.185,52 €». Solo si van seguidos: entre uno y otro no puede quedar texto.
    const imp = [...l.matchAll(/(?:^|\s)-\s+([^€]{2,90}?)\s+(\d[\d.]*,\d{2}\s*(?:€|euros))/g)];
    const seguidos = imp.every((m, i) => i === 0 || m.index === imp[i - 1].index + imp[i - 1][0].length);
    if (imp.length >= 2 && seguidos) {
      const ultimo = imp[imp.length - 1];
      res.push(...partirParrafo(l.slice(0, imp[0].index).trim()));
      res.push({ tipo: 'importes', filas: imp.map((m) => [m[1], m[2]]) });
      res.push(...partirParrafo(l.slice(ultimo.index + ultimo[0].length).trim()));
    } else if (tipos[n] === ':' || (tipos[n] === '.' && (tipos[n - 1] || tipos[n + 1]))) {
      const i = l.indexOf(tipos[n]!);
      const par: [string, string] = [l.slice(0, tipos[n] === '.' ? i + 1 : i), l.slice(i + 1).trim()];
      const previo = res[res.length - 1];
      if (previo?.tipo === 'datos') previo.pares.push(par);
      else res.push({ tipo: 'datos', pares: [par] });
    } else res.push(...partirParrafo(l));
  });
  return res;
}

const NIVELES = 2;

function interior(t: string, nivel: number): Bloque[] {
  const lista = nivel < NIVELES ? buscarLista(t) : null;
  if (!lista) return sinPuntos(t);
  const { familia, marcas, sinPrimero } = lista;
  const res: Bloque[] = [];
  const antes = t.slice(0, marcas[0].index).trim();
  if (sinPrimero && antes) {
    // Lo que va antes de «2.-» es el primer punto. No se le pone número porque el edicto no lo trae
    const lineas = antes.split('\n');
    const primero = lineas.pop()!;
    res.push(...sinPuntos(lineas.join('\n')), { tipo: 'punto', numero: '', bloques: sinPuntos(primero) });
  } else res.push(...sinPuntos(antes));

  const textoDe = (i: number) => t.slice(marcas[i].index + marcas[i][0].length, marcas[i + 1]?.index).trim();
  const unaFrase = marcas.slice(0, -1).every((_, i) => textoDe(i).split(FRASE).length === 1);
  marcas.forEach((m, i) => {
    let dentro = textoDe(i);
    let cola = '';
    // El último punto de una lista interior no se lleva lo que sigue: acaba en su línea o, si los demás son de una frase, en la primera
    if (nivel && i === marcas.length - 1) {
      const linea = dentro.indexOf('\n');
      const frases = dentro.split(FRASE);
      const fin = linea > 0 ? linea : unaFrase && frases.length > 1 ? frases[0].length : -1;
      if (fin > 0) {
        cola = dentro.slice(fin).trim();
        dentro = dentro.slice(0, fin);
      }
    }
    res.push({ tipo: 'punto', numero: familia === 'vineta' ? '•' : m[0].replace(/[\s\-–—]/g, ''), bloques: interior(dentro, familia === 'vineta' ? NIVELES : nivel + 1) });
    if (cola) res.push(...sinPuntos(cola));
  });
  return res;
}

export function ordenar(texto: string): Bloque[] {
  const lineas = texto.split('\n').map((l) => l.trim()).filter(Boolean);
  const firma = FIRMA.test(lineas[lineas.length - 1] ?? '') ? lineas.pop()! : null;
  // Une las líneas que el juzgado cortó a mitad de frase
  const unidas: string[] = [];
  for (const l of lineas) {
    const previa = unidas[unidas.length - 1];
    if (previa && previa.length > 45 && !/[.:;]$/.test(previa) && !EMPIEZA_PUNTO.test(l) && !esDato(l)) unidas[unidas.length - 1] = `${previa} ${l}`;
    else unidas.push(l);
  }
  const bloques = interior(unidas.join('\n'), 0);
  if (firma) bloques.push({ tipo: 'firma', texto: firma });
  return bloques;
}

/** «Etiqueta: valor» tal como lo escribe el edicto. */
export const unirPar = ([etiqueta, valor]: [string, string]) => `${etiqueta}${etiqueta.endsWith('.') ? '' : ':'} ${valor}`;

/** Todas las palabras de los bloques, en orden: para comprobar que no se pierde ni se añade nada. */
export function textoDeBloques(bloques: Bloque[]): string {
  return bloques
    .map((b) => {
      switch (b.tipo) {
        case 'datos':
          return b.pares.map(unirPar).join(' ');
        case 'importes':
          return b.filas.map(([a, v]) => `${a} ${v}`).join(' ');
        case 'punto':
          return `${b.numero} ${textoDeBloques(b.bloques)}`;
        default:
          return b.texto;
      }
    })
    .join(' ');
}
