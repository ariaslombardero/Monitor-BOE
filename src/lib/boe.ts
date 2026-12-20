// Direcciones del BOE, fechas civiles y validación de lo que llega a las funciones del servidor. Lo usan el
// servidor (api/) y el navegador, así que no depende de nada más. Las fechas son cadenas AAAA-MM-DD: ningún paso
// depende de la zona horaria del equipo.

export const BOE = 'https://www.boe.es';
/** El BOE solo ofrece libremente los últimos 4 meses del Tablón Edictal (preguntas frecuentes del TEJU en boe.es). */
export const MESES_ACCESO_LIBRE = 4;
/** Días como máximo de una búsqueda por rango. */
/**
 * Versión de los datos que devuelve la API. Va en la URL de cada petición: al cambiarla tras mejorar el parser o el
 * índice, navegadores y CDN piden de nuevo los edictos en lugar de servir la respuesta antigua guardada.
 */
export const VERSION_DATOS = '8';
export const MAX_DIAS_RANGO = 31;

export type Fecha = string;

const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_ID = /^BOE-J-\d{4}-\d{5,7}$/;

export const esId = (id: string | null | undefined): id is string => !!id && RE_ID.test(id);

export function esFecha(f: string | null | undefined): f is Fecha {
  const m = f ? RE_FECHA.exec(f) : null;
  if (!m) return false;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(a, mes - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === mes - 1 && dt.getUTCDate() === d;
}

const aUtc = (f: Fecha) => {
  const [a, m, d] = f.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
};
const deUtc = (ms: number): Fecha => new Date(ms).toISOString().slice(0, 10);

export const sumarDias = (f: Fecha, n: number): Fecha => deUtc(aUtc(f) + n * 86_400_000);
export const diasEntre = (a: Fecha, b: Fecha) => Math.round((aUtc(b) - aUtc(a)) / 86_400_000);

/** Mismo día del mes, n meses antes; si no existe, el último día de ese mes. */
export function restarMeses(f: Fecha, n: number): Fecha {
  const [a, m, d] = f.split('-').map(Number);
  const total = a * 12 + (m - 1) - n;
  const año = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(año, mes, 0)).getUTCDate();
  return `${año}-${String(mes).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`;
}

/** Hoy en España peninsular, que es donde publica el BOE. */
export function hoy(ahora: Date = new Date()): Fecha {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora);
}

/** Primer día que el BOE todavía ofrece libremente. */
export const fechaMinima = (h: Fecha = hoy()) => restarMeses(h, MESES_ACCESO_LIBRE);

/** Días de un rango, ambos incluidos. */
export function diasDelRango(desde: Fecha, hasta: Fecha): Fecha[] {
  const dias: Fecha[] = [];
  for (let f = desde; f <= hasta && dias.length <= MAX_DIAS_RANGO; f = sumarDias(f, 1)) dias.push(f);
  return dias;
}

/** 2026-12-11 → 11/12/2026, como en el TXT de la versión 1. */
export const fechaEs = (f: Fecha) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** Índice de un día. Con `numero`, el de ese número del BOE: hace falta si ese día hubo también un BOE extraordinario. */
export const urlIndice = (f: Fecha, numero?: string) => `${BOE}/boe_j/dias/${f.slice(0, 4)}/${f.slice(5, 7)}/${f.slice(8, 10)}/index.php?${numero ? `d=${numero}&` : ''}l=J`;
export const urlUltimo = `${BOE}/diario_boe/ultimo.php?l=J`;
export const urlHtml = (id: string) => `${BOE}/diario_boe/txt.php?id=${id}`;
export const urlPdf = (f: Fecha, id: string) => `${BOE}/boe_j/dias/${f.slice(0, 4)}/${f.slice(5, 7)}/${f.slice(8, 10)}/edi.php?id=${id}`;

/** Fecha que aparece en una dirección del BOE («…/dias/2026/12/12/…»). */
export function fechaDeUrl(url: string): Fecha | null {
  const m = /dias\/(\d{4})\/(\d{2})\/(\d{2})\//.exec(url);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

/** Cómo terminó la lectura del índice de un día. */
export type EstadoDia =
  | 'ok' // Hay suplemento y se ha leído
  | 'sin_suplemento' // El BOE no tiene suplemento ese día (domingo, o aún no publicado)
  | 'fuera_de_plazo' // Tiene más de 4 meses: el BOE ya no lo ofrece libremente
  | 'futuro' // Fecha posterior a hoy
  | 'formato_desconocido' // Hay página pero no se reconoce ningún edicto: el BOE puede haber cambiado su HTML
  | 'error'; // Fallo de red o del BOE

/** Un edicto concursal tal como aparece en el índice del día. */
export interface EdictoIndice {
  id: string;
  /** Fecha del suplemento en que se publicó. */
  fecha: Fecha;
  titulo: string;
  /** «A. Edictos judiciales de carácter general» o «B. … de carácter particular». */
  seccion: string | null;
  /** Tipo de órgano: encabezado h4 del índice. */
  organo: string | null;
  /** Provincia del órgano: encabezado h5 del índice. Null en órganos de ámbito nacional. */
  provincia: string | null;
  /** Gallego según el encabezado de provincia o según la ciudad del título. */
  gallega: boolean;
  /** El encabezado y la ciudad del título no coinciden: conviene comprobar el ámbito. */
  revisarAmbito: boolean;
  urlHtml: string;
  urlPdf: string;
  /** «2 págs. - 194 KB», del enlace al PDF. */
  pdfInfo: string | null;
}

export interface IndiceDia {
  fecha: Fecha;
  estado: EstadoDia;
  /** «Núm. 307». */
  numeroBoe: string | null;
  /** Edictos concursales de toda España, en el orden del BOE. */
  edictos: EdictoIndice[];
  mensaje?: string;
}

/** Un deudor del edicto con su CIF/DNI/NIE. */
export interface Deudor {
  nombre: string | null;
  nif: string | null;
  /** no_valido: publicado con la letra o el dígito equivocados. parcial: tapado por el juzgado («12XXXX78Z»). */
  control: 'valido' | 'no_valido' | 'parcial' | null;
}

/** Datos de un edicto ya leído. */
/**
 * Por qué conviene leer el edicto antes de usar los datos detectados:
 * - sin_deudor: no se ha encontrado su nombre.
 * - otro_deudor: hay un CIF/DNI/NIE que no se sabe de quién es, o el texto habla de varios deudores y solo sale uno.
 * - no_coincide: DESTINATARIOS nombra a alguien que no está entre los deudores detectados.
 * - control: la letra o el carácter de control publicados no corresponden al número.
 * - formato: no se reconocen los apartados del edicto; puede que el BOE haya cambiado su página.
 */
export type Duda = 'sin_deudor' | 'otro_deudor' | 'no_coincide' | 'control' | 'formato';

/** Apartado del edicto tal como lo publica el BOE, con una línea por dato o párrafo. */
export interface ApartadoPublicado {
  titulo: string;
  lineas: string[];
}

export interface DetalleEdicto {
  id: string;
  /** Recorte del edicto desde el título hasta la firma (como la versión 1). */
  texto_completo: string;
  /** El dato clave: lo que se comprueba y lo que va al TXT. */
  informacion_adicional: string;
  /** El edicto entero, por apartados y en su orden. El primero, «EDICTO», lleva los datos de publicación. */
  apartados?: ApartadoPublicado[];
  /** Vacío si los datos detectados no ofrecen dudas. Si las hay, no van al TXT ni al Excel. */
  dudas?: Duda[];
  /** Todos los deudores detectados, en el orden del edicto. Los campos «deudor» y «nif» son los del primero. */
  deudores: Deudor[];
  /** Deudor detectado o null. */
  deudor: string | null;
  /** NIF del deudor validado y normalizado (12345678Z, B36000024, X1234567L) o null. */
  nif: string | null;
  /** Todos los NIF válidos que aparecen, normalizados. */
  nifs: string[];
  /** Otros números del mismo deudor: «NIF 00000000T (antes NIE X0000000T)». No está en las respuestas anteriores. */
  otrosNumeros?: string[];
  /**
   * CIF/DNI/NIE publicado con la letra o el dígito de control equivocados («11111111X»), normalizado, cuando no hay
   * ninguno válido. No se corrige: el error puede estar en la letra o en el número.
   */
  nifNoValido: string | null;
  /** NIF tapado por el juzgado («12XXXX78Z») cuando no hay otro. */
  nifParcial: string | null;
  numero_concurso: string | null;
  /** Fecha de la «RESOLUCIÓN PROCESAL» (dd/mm/aaaa). */
  fecha_auto: string | null;
  /** Tipo de resolución tal como lo publica el edicto en «RESOLUCIÓN PROCESAL» (Auto, Providencia, Sentencia…). */
  tipoResolucion: string | null;
  /** «Objeto de la publicación edictal» tal como lo publica el edicto (Notificación, Emplazamiento…). */
  objetoPublicacion: string | null;
  organoJudicial: string | null;
  localidad: string | null;
  provincia: string | null;
  nig: string | null;
  destinatarios: string | null;
}

/** Provincias gallegas tal como las escribe el BOE en sus encabezados. */
export const PROVINCIAS_GALICIA = ['A Coruña', 'Lugo', 'Ourense', 'Pontevedra'] as const;
