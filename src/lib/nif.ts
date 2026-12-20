// NIF, NIE y CIF: se reconocen con las formas en que los escriben los juzgados («Dni. 11.111.111-H», «B-36.000.024»,
// «X-1234567-L»), se comprueba la letra o el dígito de control y se dejan sin puntos ni guiones para el cruce.

const LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE';

/** Quita espacios, puntos y guiones y pasa a mayúsculas. */
export const normalizarNif = (s: string) => s.toUpperCase().replace(/[\s.\-]/g, '');

export function esDniValido(n: string): boolean {
  const m = /^([XYZ]?)(\d{7,8})([A-Z])$/.exec(normalizarNif(n));
  if (!m) return false;
  if (m[1] && m[2].length !== 7) return false;
  const numero = Number(({ '': '', X: '0', Y: '1', Z: '2' } as Record<string, string>)[m[1]] + m[2]);
  return LETRAS_DNI[numero % 23] === m[3];
}

export function esCifValido(n: string): boolean {
  const m = /^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/.exec(normalizarNif(n));
  if (!m) return false;
  const d = m[2];
  let suma = Number(d[1]) + Number(d[3]) + Number(d[5]);
  for (const i of [0, 2, 4, 6]) {
    const x = Number(d[i]) * 2;
    suma += Math.floor(x / 10) + (x % 10);
  }
  const control = (10 - (suma % 10)) % 10;
  return m[3] === String(control) || m[3] === 'JABCDEFGHI'[control];
}

export const esNifValido = (n: string) => esDniValido(n) || esCifValido(n);

/** Un DNI con 7 cifras («1234567-L») se completa con un cero delante, que es como suele estar en las bases de datos. */
function completar(n: string): string {
  const m = /^(\d{7})([A-Z])$/.exec(n);
  return m ? `0${m[1]}${m[2]}` : n;
}

export interface NifEncontrado {
  /** Normalizado: 12345678Z, B36000024, X1234567L. */
  nif: string;
  /** Tal como aparece en el texto. */
  original: string;
  /** Posición en el texto. */
  inicio: number;
  valido: boolean;
}

// DNI (con puntos, espacios o guion antes de la letra; en minúscula solo pegada o tras guion, para no tomar «12.345.678 y»),
// NIE y CIF («B-36.000.024», «B27000017», «B-2700001-7»).
// No puede ir pegado a letras o cifras, salvo a su propia etiqueta («NIF36.000.001-K»).
const RE_CANDIDATO =
  /(?:(?<![\p{L}\p{N}])|(?<=[ºª])|(?<=(?<!\p{L})(?:DNI|NIF|NIE|CIF|D\.N\.I|N\.I\.F|N\.I\.E|C\.I\.F)))(?:[XYZ][\s.\-]?\d{7}(?:[\s.\-]?[A-Z]|-?[a-z])|\d{1,2}[.\s]?\d{3}[.\s]?\d{3}(?:[\s\-]?[A-Z]|-?[a-z])|[ABCDEFGHJNPQRSUVW][\s.\-]?\d{2}[.\s]?\d{3}[.\s]?\d{2}[\s.\-]?[0-9A-J])(?![\p{L}\p{N}])/gu;

/** Todos los posibles NIF de un texto, válidos o no, en orden de aparición. */
export function buscarNifs(texto: string): NifEncontrado[] {
  const res: NifEncontrado[] = [];
  for (const m of texto.matchAll(RE_CANDIDATO)) {
    const original = m[0];
    const nif = completar(normalizarNif(original));
    res.push({ nif, original, inicio: m.index ?? 0, valido: esNifValido(nif) });
  }
  return res;
}

// Los mismos números, pero pegados a la palabra de al lado. Primero DNI y NIE: en «GARCIA00000000-T», «A00000000» no es un CIF
const RE_PEGADO_DNI = /(?<!\p{N})(?:[XYZ][.\-]?\d{7}|(?<!\p{N}[.\s])\d{1,2}\.?\d{3}\.?\d{3}) ?-? ?[A-Z]/gu;
const RE_PEGADO_CIF = /(?<!\p{N})(?<!(?<!\p{L})(?:DN|N|NI))[ABCDEFGHJNPQRSUVW][.\-]?\d{2}\.?\d{3}\.?\d{2}-?[0-9A-J](?![\s.\-]{0,3}\p{L}(?!\p{L}))(?!\p{N}{2})/gu;

/**
 * Separa los números que el juzgado dejó pegados a otra palabra: «GARCIA00000000-T», «00000000Ty ANA», «y00000000T», «00000000T2º.-». Solo si el
 * control es correcto, para no partir otros códigos.
 */
export function separarNumeros(texto: string): string {
  const separar = (t: string, re: RegExp) =>
    t.replace(re, (n, i: number) => {
      const previo = t.slice(Math.max(0, i - 3), i);
      const antes = /(?:\p{L}{2}|(?<!\p{L})[yeY])$/u.test(previo);
      // «B-00.000.000EUID:…»: la E no es la letra de un DNI
      if (/(?<!\p{L})[ABCDEFGHJNPQRSUVW][.\-\s]?$/u.test(previo) && esCifValido(previo.replace(/^.*(?=[A-Z][.\-\s]?$)/su, '') + n.slice(0, -1))) return n;
      const despues = !/ /.test(n) && /^(?:\p{L}{2}|[yYeE]\s|\d{1,2}\s?[ºª.\-])/u.test(t.slice(i + n.length, i + n.length + 5));
      return (antes || despues) && esNifValido(completar(normalizarNif(n))) ? `${antes ? ' ' : ''}${n}${despues ? ' ' : ''}` : n;
    });
  return separar(separar(texto, RE_PEGADO_DNI), RE_PEGADO_CIF);
}

/** Un CIF empieza por letra y termina en letra o cifra de control; un DNI o NIE termina en letra. */
export const esCif = (n: string) => /^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/.test(n);

/** Lo que se añade a un CIF/DNI/NIE con el control equivocado, en el TXT y en el Excel. */
export const avisoNoValido = (n: string) => (esCif(n) ? `${n} (carácter de control no válido)` : `${n} (letra de control no válida)`);

/** Número sin la letra o el carácter de control: para cruzar un CIF/DNI/NIE publicado con el control equivocado. */
export const sinControl = (n: string) => n.slice(0, -1);

/** Para el cruce: lo que se escriba en la lista se compara ya normalizado y completado. */
export const claveNif = (s: string) => completar(normalizarNif(s));
