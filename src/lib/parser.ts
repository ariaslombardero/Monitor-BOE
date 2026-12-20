// Lectura de un edicto del Tablón Edictal Judicial Único (página txt.php del BOE). Solo se usa en el servidor
// (api/edicto.ts) y en las pruebas.
//
// Dos partes:
// 1. Lo que ya hacía bien la versión 1 se porta sin cambios, para que la INFORMACIÓN ADICIONAL, el número y la
//    fecha salgan exactamente iguales (lo comprueban las pruebas de paridad con scripts/referencia_v1.py).
// 2. El deudor y su NIF se buscan de nuevo: por la estructura del edicto y con la letra de control comprobada.
import { parse, type HTMLElement, type Node } from 'node-html-parser';
import type { ApartadoPublicado, Deudor, DetalleEdicto, Duda } from './boe.js';
import { deudoresDe } from './deudores.js';
import { buscarNifs, esCif, separarNumeros, type NifEncontrado } from './nif.js';

const SIN_DATO_V1 = '(ver texto completo del edicto)';

// ── 1. Portado de la versión 1 ───────────────────────────────────────────────

/**
 * Texto de la página como `BeautifulSoup(html, 'html.parser').body.get_text(separator='\n', strip=True)` y el
 * filtrado de líneas vacías de `extract_text_from_html`. Los textos de script, style y template no cuentan, como
 * en BeautifulSoup 4.13.
 */
const analizar = (html: string) => parse(html, { comment: false, blockTextElements: { script: true, style: true, template: true } });

export const textoDePagina = (html: string) => textoDeRaiz(analizar(html));

function textoDeRaiz(raiz: HTMLElement): string | null {
  const principal = (raiz.querySelector('div#diario') ?? raiz.querySelector('body')) as HTMLElement | null;
  if (!principal) return null;
  const trozos: string[] = [];
  const recorrer = (n: Node) => {
    if (n.nodeType === 3) {
      const t = stripPy(n.text);
      if (t) trozos.push(t);
      return;
    }
    if (n.nodeType !== 1) return;
    const tag = (n as HTMLElement).rawTagName?.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'template') return;
    for (const h of n.childNodes) recorrer(h);
  };
  recorrer(principal);
  const unido = trozos.join('\n');
  return unido
    .split('\n')
    .filter((l) => l)
    .join('\n');
}

/** `str.strip()` de Python: los mismos espacios que `trim`, salvo el BOM, que Python no quita. */
function stripPy(s: string): string {
  return s.replace(/^[\s\u001c-\u001f]+/u, '').replace(/[\s\u001c-\u001f]+$/u, '');
}

const PALABRA = '[\\p{L}\\p{N}_]';
/** Lo que pone fin a la información adicional: la fecha y lugar o la firma del letrado. */
const FIN = `(?=\\n\\s*(?:En\\s+${PALABRA}+.*?a\\s+\\d+|El/La\\s+Letrado.*?de\\s+la\\s+Administración)|$)`;
const RE_INFO_ADICIONAL = new RegExp(`INFORMACIÓN\\s+ADICIONAL\\s*\\n(.+?)${FIN}`, 'isu');
const RE_ANUNCIA = new RegExp(`(?:A\\s*N\\s*U\\s*N\\s*C\\s*I\\s*A|HAGO\\s+SABER)\\s*[:\\s]*(.+?)${FIN}`, 'isu');
const RE_CUERPO = new RegExp(`Edicto\\s+de.*?\\n(.+?)${FIN}`, 'isu');
const METADATOS = [/^Publicado\s+en:/i, /^Suplemento\s+del/i, /^BOE.*núm\./i, /^Sección:/i, /^Departamento:/i, /^Referencia:/i, /^PDF$/i];

const espacios = (s: string) => s.replace(/[ \t]+/g, ' ');

/** `extract_informacion_adicional_mejorada` de la versión 1. */
export function informacionAdicionalV1(texto: string): string {
  if (!texto) return 'Información adicional no disponible';
  const limpio = stripPy(texto).replace(/\n\s*\n/g, '\n');
  let m = RE_INFO_ADICIONAL.exec(limpio);
  if (m) return espacios(stripPy(m[1]));
  m = RE_ANUNCIA.exec(limpio);
  if (m) return espacios(stripPy(m[1]));
  m = RE_CUERPO.exec(limpio);
  if (m) {
    const lineas = stripPy(m[1])
      .split('\n')
      .filter((l) => !METADATOS.some((re) => re.test(stripPy(l))));
    if (lineas.length) return espacios(lineas.join('\n'));
  }
  return 'Información adicional no disponible';
}

/** Recorte del edicto desde el título («A CORUÑA. Edicto de…») hasta la firma, como `extract_sections_from_text`. */
export function recorteV1(texto: string): string {
  const ini = /^[A-ZÁÉÍÓÚÑ\s/()]+\.\s+Edicto\s+de/m.exec(texto);
  const fin = /El\/La Letrado\/a de la Administración de Justicia.*$/m.exec(texto);
  if (ini && fin && ini.index < fin.index + fin[0].length) return stripPy(texto.slice(ini.index, fin.index + fin[0].length));
  return texto;
}

export const numeroV1 = (t: string) => /Número:\s*(\d+\/\d+)/i.exec(t)?.[1]?.trim() ?? null;
export const fechaV1 = (t: string) => /Fecha:\s*(\d{2}\/\d{2}\/\d{4})/i.exec(t)?.[1]?.trim() ?? null;

// ── 2. Estructura del edicto ──────────────────────────────────────────────────

const TRAS_AVISO = '_TRAS_AVISO';

interface Secciones {
  /** Párrafos de cada apartado («ÓRGANO JUDICIAL», «PROCEDIMIENTO», «DESTINATARIOS»…). */
  [apartado: string]: string[];
}

/** Apartados del cuerpo del edicto (div#textoxslt): cada h5 con los párrafos que le siguen. */
function secciones(raiz: HTMLElement): Secciones {
  const cuerpo = raiz.querySelector('#textoxslt');
  const res: Secciones = {};
  if (!cuerpo) return res;
  let actual = '_';
  for (const el of cuerpo.childNodes) {
    if (el.nodeType !== 1) continue;
    const e = el as HTMLElement;
    const texto = e.text.replace(/\s+/g, ' ').trim();
    if (e.rawTagName.toLowerCase() === 'h5') {
      actual = texto.toUpperCase();
      res[actual] = [];
    } else if (/^Se hace saber que, para conocer/i.test(texto)) {
      // Aviso fijo del BOE: lo que sigue sin encabezado es la información adicional
      actual = TRAS_AVISO;
    } else if (texto) {
      (res[actual] ??= []).push(texto);
    }
  }
  return res;
}

const letras = (s: string) => s.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * El edicto entero, por apartados y en el orden en que lo publica el BOE, sin cortar ni quitar nada. El primero, «EDICTO», lleva
 * los datos de publicación. Si hay dos resoluciones, hay dos apartados.
 */
function apartadosPublicados(raiz: HTMLElement): ApartadoPublicado[] {
  const cuerpo = raiz.querySelector('#textoxslt');
  if (!cuerpo) return [];
  const limpio = (e: HTMLElement) => e.text.replace(/\s+/g, ' ').trim();
  const etiquetas = raiz.querySelectorAll('.metadatos dt').map(limpio);
  const valores = raiz.querySelectorAll('.metadatos dd').map(limpio);
  const res: ApartadoPublicado[] = [{ titulo: 'EDICTO', lineas: etiquetas.length === valores.length ? etiquetas.map((e, i) => `${e} ${valores[i]}`) : valores }];
  for (const n of cuerpo.childNodes) {
    if (n.nodeType !== 1) continue;
    const e = n as HTMLElement;
    const texto = limpio(e);
    if (!texto) continue;
    const actual = res[res.length - 1];
    const previa = actual.lineas[actual.lineas.length - 1];
    if (e.rawTagName.toLowerCase() === 'h5') res.push({ titulo: texto.toUpperCase(), lineas: [] });
    else if (/^Objeto de la publicaci[oó]n edictal\s*:$/i.test(previa ?? '')) actual.lineas[actual.lineas.length - 1] = `${previa} ${texto}`;
    else actual.lineas.push(texto);
  }
  return res;
}

const campo = (lineas: string[] | undefined, etiqueta: string) => {
  const re = new RegExp(`^${etiqueta}\\s*:\\s*(.+)$`, 'iu');
  for (const l of lineas ?? []) {
    const m = re.exec(l);
    if (m) return m[1].trim();
  }
  return null;
};

// Tratamientos que preceden al nombre: «D.», «Dª.», «D.ª», «Dña.», «Doña», «D./Dª.», «Don/Dña», «señor/a D.», «Sra.»
const TRATO = String.raw`(?:(?:(?:D\.?|Don)\s?/\s?(?:D(?:\.?\s?ªa?|\.?\s?ña)|doña)\.?|D\.?\s?ª\.?|D\.\s?ña\.?|D\.)\s*|(?:Doña|DOÑA|Dña|DÑA|Don|DON)(?!\p{L})\.?\s*)`;
const TRATAMIENTO = String.raw`(?:(?:se[ñn]or(?:/a|a)?|Sra?\.)\s+)?${TRATO}?`;
// Formas de sociedad que pueden ir tras una coma («FICTICIA DO MAR, S.L.», «Exemplo Dixital SL»). Sin la
// marca «i»: «SA» o «SL» sueltos solo en mayúsculas, para no confundirlos con el final de «LUISA» o «días a».
const SOCIEDAD = String.raw`(?:,?\s*(?<![\p{L}\p{N}])(?:[Ss]\.\s?[Ll]\.\s?[UuPp]\.?|[Ss]\.\s?[Ll]\.?|[Ss]\.\s?[Aa]\.\s?[Uu]\.?|[Ss]\.\s?[Aa]\.?|SLU|SLP|SL|SAU|SA|[Ss]\.?\s?[Cc]oop\.?(?:\s*[Gg]alega)?|C\.\s?B\.?|CB|SOCIEDAD LIMITADA(?: UNIPERSONAL)?|SOCIEDAD ANÓNIMA|[Ss]ociedad [Ll]imitada)(?!\p{L}))`;
// Lo que nunca forma parte del nombre: «con DNI», «mayor de edad», «y acreedores», « - NIF», un número de DNI…
const CORTE_FUERTE = new RegExp(
  String.raw`\s+(?:con|provist[oa]|titular|mayor|vecin[oa]|domicilia\p{L}*|y\s+(?:los\s+|sus\s+|a\s+los\s+)?acreedores|y\s+(?:demás|otros|se|domicilio|el|la|su)|en\s+(?:situación|el|la|calidad)|que|al|por|sobre|seguid[oa]|se|ha|han|el\s+cual|la\s+cual|quien|(?:la|el|su)\s+(?:exoneraci[oó]n|beneficio|derecho)|r[eé]gimen\s+de|motivo\s*:|alcanzad[oa]|cuy[oa]|y\s+acuerda|como\s+integrantes?|NIF|N\.I\.F|CIF|C\.I\.F|DNI|D\.N\.I|NIE|N\.I\.E)(?!\p{L})|\s+(?:NIF|CIF|DNI|NIE)(?=n?º|\d)|\s+-\s|\s*\(|\s+(?=[XYZ]?\d{7,8}[\s.\-]?[A-Z](?!\p{L})|\d{1,2}\.\d{3}\.\d{3})`,
  'iu',
);
// Fin de frase: «… LEMA. Con todos», «… CANTALAPIEDRA . 2.-», «… EXEMPLO 2.- El pasivo»
const FIN_FRASE = /\s+(?=\d{1,2}\s?\.\s?-)|\.(?=\d{1,2}\.\s?-)|(?<!\s\p{Lu})\.\s+(?=\p{Lu}\p{Ll}|\d)|\s\.(?:\s|$)/u;

/** «… y D./Dña. MARIA»: empieza el nombre de otro deudor. */
const OTRO_DEUDOR = new RegExp(String.raw`\s+[ye]\s+${TRATO}`, 'iu');

/** Corta un nombre en lo primero que ya no es nombre. Devuelve null si lo que queda no parece un nombre. */
function cortarNombre(bruto: string): string | null {
  let s = bruto.replace(/\s+/g, ' ').trim().replace(/^["“«]\s*/, '').replace(new RegExp(`^${TRATAMIENTO}`, 'iu'), '');
  // «Por DON XOÁN»: falta o sobra una palabra del juzgado
  s = s.replace(new RegExp(`^(?:por|a|de)\\s+${TRATO}(?=\\p{Lu})`, 'iu'), '');
  // «D XOÁN», «Dº XOÁN»: tratamiento sin punto o mal escrito
  s = s.replace(/^D[ºª]?\s+(?=\p{Lu}{3})/u, '');
  // «Concuso de Ana Proba», «Concusado Xoan Proba»: la palabra del juzgado, con su errata
  s = s.replace(/^concu(?:r)?s(?:o\s+(?:de|del)|ad[oa]s?)\s+/iu, '').replace(new RegExp(`^${TRATAMIENTO}`, 'iu'), '');
  s = s.split(CORTE_FUERTE)[0].split(OTRO_DEUDOR)[0].split(FIN_FRASE)[0];
  const soc = new RegExp(`^(.+?${SOCIEDAD})`, 'u').exec(s);
  // Con forma de sociedad se conserva el punto final («S.L.»)
  s = soc ? soc[1].trim() : s.split(/\s*[,;:]\s*/)[0].replace(/[.\s\-–]+$/u, '').trim();
  if (!s || s.length < 4 || s.length > 120) return null;
  if (!/^[\p{Lu}\p{N}]/u.test(s)) return null;
  // «1.- Abrir la fase de liquidación»: un apartado numerado, no un nombre
  if (/^\d+\s*(?:[.ºª)]|\.?-)/u.test(s)) return null;
  // «AUTO ACCESORIOS EXEMPLO S.L.» es una sociedad; «Auto de conclusión», no
  if (soc ? /^auto\s+(?:de|conclu|declar)/iu.test(s) : /(?<!\p{L})auto(?!\p{L})/iu.test(s)) return null;
  // «Al no haber sido solicitada…», «EL BENEFICIO DE…», «Boletín Oficial del Estado»: frases, no nombres
  if (!soc && /^(?:al\s+no|a\s+fin|no|el\s+beneficio|la\s+exoneraci[oó]n|bolet[ií]n\s+oficial|registro\s+p[uú]blico|la\s+autenticidad|notificar|arch[ií]v\p{L}+|l[ií]brese|se|a\s+coru[ñn]a$|[ye])(?!\p{L})/iu.test(s)) return null;
  // «en el plazo de 1 mes le remitan…»
  if (/^\d+\s+\p{Ll}/u.test(s)) return null;
  if (/(?<!\p{L})(acreedor|deudor|concurs|administraci|letrad|juzgado|tribunal|procurador|administrador|abogad|mediador|domicili|procedimiento|pasivo|euros|interesad|notificaci|sentencia|edicto|resoluci|destinatari|indeterminad|plazo|dentro)/iu.test(s)) return null;
  // Al menos dos palabras o una forma de sociedad
  if (s.split(' ').length < 2 && !new RegExp(SOCIEDAD, 'u').test(s)) return null;
  return s;
}

const NOMBRE = '(.{4,160})';
const ANTES_NOMBRE = String.raw`(?:la\s+(?:mercantil|entidad|sociedad|deudora)\s+|el\s+deudor\s+|la\s+deudora\s+|los\s+deudores\s+|(?:la\s+)?persona\s+(?:natural|f[ií]sica)(?:\s+no\s+empresari[oa])?\s+(?:de\s+)?)?`;
const RE_DEUDOR = [
  // «Identificación del concursado: D. XOAN FICTICIO VILAR, DNI…»
  String.raw`identificaci[oó]n\s+del?\s+(?:la\s+)?(?:concursad[oa]|deudor[a]?)\s*:?\s*${TRATAMIENTO}${NOMBRE}`,
  // «concursado/a: …», «Entidad concursada. …»
  String.raw`concursad[oa](?:/[oa])?\s*[:.]\s*${TRATAMIENTO}${NOMBRE}`,
  // «relativo a los concursados Dª …», «Concursados: …»
  String.raw`concursad[oa]s\s*[:.]?\s*${TRATAMIENTO}${NOMBRE}`,
  // «figura como concursado/a TALLERES … S.A., CIF …»
  String.raw`como\s+concursad[oa](?:/[oa])?\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // «EXONERACIÓN DEL PASIVO INSATISFECHO a Dña. …»
  String.raw`pasivo\s+insatisfecho\s+(?:a|de|en\s+favor\s+de)\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // «concurso (voluntario|consecutivo…) de (la mercantil|persona natural no empresaria) …»
  String.raw`concurso\s+(?:de\s+acreedores\s+)?(?:(?:voluntario|necesario|consecutivo|sin\s+masa|abreviado|ordinario|de\s+microempresas?|con\s+administrador)\s*,?\s+)*(?:(?:y\s+)?art(?:\.|[íi]culo)?\s*\d+(?:\s+(?:bis|ter))?(?:\s+(?:del\s+)?(?:TRLCo?|LC)\.?)?\s*,?\s+)*(?:(?:n[úu]m(?:ero)?\.?|n\.?\s?[ºª])\s*)?(?:\d+\s*\/\s*\d+\s*,?\s+)?(?:de|del|a)\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // «se ha declarado en concurso voluntario, que se tramitará por el procedimiento express, a D./Dña. …»
  String.raw`declarad[oa]\s+en\s+(?:situaci[oó]n\s+de\s+)?concurso[^.;]{0,90}?\s+a\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // «Se acuerda conceder a … la exoneración del pasivo insatisfecho»
  String.raw`conceder\s+a\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // «Procedimiento Especial de Microempresa de …», «respecto a Dª …»
  String.raw`(?:microempresa\s+(?:de|del)|respecto\s+(?:a|de|del))\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // «de la concursada, Dña. …», «concursado D. …»
  String.raw`concursad[oa](?:/[oa])?\s*,?\s+(?:la\s+mercantil\s+|la\s+entidad\s+)?${TRATAMIENTO}${NOMBRE}`,
  // «Se declara disuelta la sociedad ESTRUCTUR MARSAN S.L.»
  String.raw`disuelta\s+la\s+(?:sociedad|mercantil|entidad)\s+${NOMBRE}`,
  // «la mercantil …»
  String.raw`la\s+(?:mercantil|entidad)\s+${NOMBRE}`,
  // «del deudor MARIA …», «deudorPAULA …» (texto pegado), «deudora D.ª …»
  String.raw`deudor(?:a|es)?\s*,?\s*(?:persona\s+(?:natural|f[ií]sica|jur[ií]dica)(?:\s+no\s+empresari[oa])?\s*:?\s*)?${TRATAMIENTO}${NOMBRE}`,
  // «seguido frente a D./Dª. EDWIN …»
  String.raw`(?:seguido|tramitado|instado)\s+frente\s+a\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // Destinatarios: «Acreedores indeterminados de D. …», «A los destinatarios del concurso de …»
  String.raw`(?:acreedores|destinatarios|interesados)(?:\s+\p{L}+){0,8}?\s+(?:de|del)\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
].map((f) => new RegExp(f, 'giu'));

// Otras fórmulas, menos seguras: solo se prueban si con lo anterior no aparece ningún deudor. No está «a instancias de …»
// a propósito: quien pide el concurso puede ser un acreedor.
const ENTIDAD = String.raw`(?:(?:la\s+)?(?:entidad\s+mercantil|mercantil|entidad|sociedad|empresa|microempresa)\s+|(?:los\s+)?c[oó]nyuges\s*,?\s+)?`;
// Sin consumirlo: si lo que sigue no es un nombre, el bueno puede empezar dentro de ese mismo trozo
const NOMBRE_SUELTO = '(?=(.{4,160}))';
const RE_DEUDOR_OTRAS = [
  // «del/la deudor/a …», «personas deudoras D. …», «Deudor: D. …», «Deudor en concurso: Nombre: D.ª …»
  String.raw`deudor(?:/a|\(a\)|as|a|es)?(?:\s+en\s+concurso)?\s*[:,]?\s*(?:nombre\s*:\s*)?${ENTIDAD}${NOMBRE_SUELTO}`,
  // «concurso sin masa de acreedores a …», «concurso de acreedores del/la …», «concurso Dª …», «concurso deMARIA …»
  String.raw`concurso\s+(?:(?:sin\s+masa|voluntario|necesario)\s+)?(?:de\s+acreedores\s+)?(?:a|del/la|del|de)\s*${ENTIDAD}${NOMBRE_SUELTO}`,
  String.raw`concurso\s+(?:\p{L}+\s+)?(?:\d+\s*/\s*\d+\s+)?(?=${TRATO})${NOMBRE_SUELTO}`,
  // «procedimiento especial de microempresas de Dª …», «procedimiento concursal de …», «procedimiento de D. …»
  String.raw`(?:microempresas?|procedimiento\s+concursal)\s+(?:del|de)\s+${ENTIDAD}${NOMBRE_SUELTO}`,
  String.raw`procedimiento\s+de\s+(?=${TRATO})${NOMBRE_SUELTO}`,
  // «Auto de declaración de concurso de fecha …, referente a D.ª …»
  String.raw`(?:referente|con\s+referencia)\s+a\s+${ENTIDAD}(?:de\s+la\s+microempresa\s+)?${NOMBRE_SUELTO}`,
  // «se ha concedido a …», «Concedo a …», «Se reconoce a D. …», «exoneración … a favor de Dª …»
  String.raw`(?:conced|reconoc)\p{L}+\s+a\s+${ENTIDAD}${NOMBRE_SUELTO}`,
  String.raw`exoneraci[oó]n\s+del\s+pasivo\s+insatisfecho\s+a\s+favor\s+de\s+${NOMBRE_SUELTO}`,
  // «en que es concursadoEXEMPLO SL» (texto pegado), «las concursadas, EXEMPLO S.L., …»
  String.raw`(?:es\s+concursad[oa]|concursadas\s*,)\s*${NOMBRE_SUELTO}`,
  // «conforme al art. 37 bis de la LC del …»
  String.raw`37\s+bis\s+de\s+la\s+LC\s+(?:del|de)\s+${NOMBRE_SUELTO}`,
  String.raw`propuest[oa]s?\s+por\s+la\s+administraci[oó]n\s+concursal\s+de\s+(?=${TRATO})${NOMBRE_SUELTO}`,
  String.raw`(?:liquidaci[oó]n|continuaci[oó]n)\s+de\s+la\s+(?:entidad\s+)?mercantil\s+${NOMBRE_SUELTO}`,
  String.raw`en\s+representaci[oó]n\s+de\s+la\s+(?:entidad\s+)?mercantil\s+${NOMBRE_SUELTO}`,
].map((f) => new RegExp(f, 'giu'));

const RE_ENTIDAD_AJENA = /(?<!\p{L})(?:agencia|tesorer|hacienda|seguridad\s+social|fondo\s+de|fogasa|ministerio|registro|ayuntamiento|concello|diputaci|xunta|junta|banco|bank|caixa|santander|abanca|bbva|microempresa|mercantil)/iu;

/** «nombrar como administrador concursal a la entidad …», «la AC estará integrada por la entidad …»: no es el deudor. */
const RE_ANTES_ADMINISTRADOR = new RegExp(
  String.raw`(?:administrador[ae]?s?\s+(?:concursal(?:es)?|de\s+dicho\s+concurso)\s*[:,]?\s*(?:a|al|por)?|(?:estar[áa]\s+)?integrada\s+por)\s*-?\s*(?:(?:la|el)\s+)?(?:(?:entidad|sociedad|mercantil|abogad[oa]|economista)\s+)*${TRATO}?$`,
  'iu',
);

/** «al Procurador de la mercantil concursada ANA PROBA»: el nombre es el del procurador. */
const RE_ANTES_PROCURADOR = new RegExp(String.raw`procurador[a]?\s+(?:de|del)\s+(?:la\s+)?(?:(?:mercantil|entidad|sociedad|parte)\s+)?(?:concursad[oa]|deudor[a]?)\s*,?\s*${TRATO}?$`, 'iu');

/** Nombre que capturó una regla, si lo es y no lo acaban de presentar como administrador concursal o procurador. */
function nombreDe(m: RegExpMatchArray): string | null {
  const n = cortarNombre(m[1]);
  if (!n) return null;
  const texto = m.input ?? '';
  const i = texto.indexOf(n, m.index);
  const antes = texto.slice(Math.max(0, i - 120), Math.max(0, i));
  return RE_ANTES_ADMINISTRADOR.test(antes) || RE_ANTES_PROCURADOR.test(antes) ? null : n;
}

/** «Declarar en (situación legal de) concurso voluntario, que…, a …»: el primer nombre tras «a», en la misma frase. */
function declaradoEnConcurso(texto: string): string | null {
  for (const m of texto.matchAll(/declar\p{L}*[^.;]{0,60}?\sen\s+(?:situaci[oó]n\s+(?:legal\s+)?de\s+)?concurso(?!\p{L})/giu)) {
    const resto = texto.slice(m.index + m[0].length, m.index + m[0].length + 300);
    for (const a of resto.matchAll(new RegExp(String.raw`\s(?:a|al|e)(?:\s*[,:]?\s*-?\s*)(?:los\s+c[oó]nyuges\s+)?(?<=[\s:,\-])|\s(?=${TRATO})`, 'giu'))) {
      const antes = resto.slice(0, a.index);
      if (antes.length > 110 || /[.;]/.test(antes) || RE_INTERVINIENTE.test(antes)) break;
      const n = cortarNombre(resto.slice(a.index + a[0].length));
      if (n) return n;
    }
  }
  return null;
}

/**
 * Destinatarios que resumen el asunto y acaban con el nombre: «Auto conclusión concurso persona física sin masa de ANA
 * PROBA EXEMPLO, con DNI…», «Concurso Exemplo Dixital SL».
 */
function nombreAlFinal(destinatario: string): string | null {
  const d = destinatario.replace(/["“”«»]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/^(?:a\s+los\s+acreedores|acreedor|auto|concurs|declaraci|dictado\s+auto|liquidaci|procedimiento)/iu.test(d)) return null;
  const asunto = d.split(/\s*[,.]?\s+(?:con\s+)?(?:DNI|NIF|NIE|CIF)(?!\p{L})/iu)[0].replace(/[\s.]+$/, '');
  const m = /(?:^|[\s.])((?:\p{Lu}[\p{L}'’&.\-]*)(?:\s+(?:(?:de|del|la|las|los|y|e|&)\s+)*\p{Lu}[\p{L}'’&.\-]*){1,7})$/u.exec(asunto);
  // En «Concurso Exemplo Dixital», la primera palabra es del asunto
  const n = m && cortarNombre(m[1].replace(/^(?:Auto|Concurso|Concurs|Declaraci[oó]n|Procedimiento|Acreedores)\s+(?:(?:de|del)\s+)?/iu, ''));
  return n && !RE_ENTIDAD_AJENA.test(n) ? n : null;
}

/** Deudor: primero en la información adicional y después en los destinatarios, por este orden de pistas. */
export function buscarDeudor(textos: string[], destinatarios: string[] | undefined): string | null {
  for (const texto of textos) {
    for (const re of RE_DEUDOR) {
      for (const m of texto.matchAll(re)) {
        const n = nombreDe(m);
        if (n) return n;
      }
    }
  }
  // Destinatarios que son solo el nombre: «Maria Proba Exemplo Souto con Dni. … y Acreedores» o, en los
  // juzgados de Madrid y Barcelona, «APELLIDOS, NOMBRE - NIF/NIE: ***1617**»
  for (const d of destinatarios ?? []) {
    const invertido = /^([^,]{3,80}),\s*([^,]{2,60}?)\s+-\s/u.exec(d);
    if (invertido) {
      const n = cortarNombre(`${invertido[2]} ${invertido[1]}`);
      if (n) return n;
    }
    const n = cortarNombre(d.replace(/^(?:concurso\s+(?:de|del)\s+|deudor[a]?\s*:?\s*|concursad[oa]\s*:?\s*)/iu, ''));
    if (n) return n;
  }
  for (const texto of textos) {
    const declarado = declaradoEnConcurso(texto);
    if (declarado) return declarado;
    for (const re of RE_DEUDOR_OTRAS) {
      for (const m of texto.matchAll(re)) {
        const n = nombreDe(m);
        if (n) return n;
      }
    }
  }
  for (const d of destinatarios ?? []) {
    const n = nombreAlFinal(d);
    if (n) return n;
  }
  // «concurso nº 1/2026 seguido a instancias de EXEMPLO SL, con CIF…, se ha acordado el cierre de la hoja registral»: con un
  // solo CIF en el edicto, quien lo pidió es la propia sociedad en concurso
  for (const texto of textos) {
    const m = /seguid[oa]\s+a\s+instancias?\s+de\s+(.{4,160})/iu.exec(texto);
    const n = m && /cierre\s+(?:provisional\s+)?de\s+la\s+hoja\s+registral/iu.test(texto) ? cortarNombre(m[1]) : null;
    if (n && esSociedad(n) && new Set(buscarNifs(texto).map((x) => x.nif)).size === 1) return n;
  }
  return null;
}

/** Separa lo que el juzgado dejó pegado: «SLB27000017» → «SL B27000017». */
export const separarPegados = (t: string) =>
  separarNumeros(t)
    .replace(/(?<=(?<!\p{L})(?:SLU|SLL|SLP|SL|SAU|SA))(?=[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J](?![\p{L}\p{N}])|con\s)/gu, ' ')
    // «ANA PROBA EXEMPLO00000000T», «XOAN VILARX0000000T», «SOUTO000000000T» (con un cero de más)
    .replace(/(?<=\p{L}{3})(?<!(?<!\p{L})(?:DNI|NIF|NIE|CIF))(?:0(?=\d{8}[A-Z](?!\p{L}{2}))|(?=(?:[XYZ]\d{7}|\d{8}|(?<![XYZ])\d{7})[A-Z](?!\p{L}{2})))/gu, ' ')
    // «00000000TY XOAN»: la conjunción pegada al número
    .replace(/(?<=(?<![\p{L}\p{N}])\d{8}[A-Z])(?=Y\s)/gu, ' ')
    // «XOAN VILARmayor de edad»
    .replace(/(?<=\p{Lu}{2})(?=(?:mayor\s+de\s+edad|con\s+(?:DNI|NIF|NIE|CIF|domicilio))(?!\p{L}))/gu, ' ')
    // «de manera conjunta aD. Xoán»
    .replace(/(?<=\sa)(?=D(?:\.|ª|ña|on)\s?\p{Lu})/gu, ' ');

/** Palabras que, justo antes de un NIF, indican que no es el del deudor. */
const RE_NO_DEUDOR = /(administrador|administraci[oó]n\s+concursal|letrad[oa]|procurador|mediador|abogad[oa]|experto)[^.]{0,120}$/iu;

/** DNI tapado por el juzgado («12XXXX78Z»): no sirve para validar, pero ayuda en el cruce manual. */
const RE_TAPADO = /(?<![\p{L}\p{N}*])[0-9Xx*]{6,9}(?:[\s-]?[A-Z*])?(?![\p{L}\p{N}])/gu;
function tapado(s: string): string | null {
  const t = s.replace(/[\s-]/g, '').toUpperCase();
  return (t.match(/[X*]/g) ?? []).length >= 2 && (t.match(/\d/g) ?? []).length >= 3 ? t : null;
}

export function buscarNifParcial(texto: string): string | null {
  for (const m of texto.matchAll(RE_TAPADO)) {
    const t = tapado(m[0]);
    if (t) return t;
  }
  return null;
}

/** NIF del deudor: el primero válido que no pertenece al administrador ni a otros intervinientes. */
export function buscarNifDeudor(texto: string, deudor: string | null): { nif: string | null; nifs: string[]; nifNoValido: string | null } {
  const todos = buscarNifs(texto);
  const encontrados = todos.filter((n) => n.valido);
  const nifs = [...new Set(encontrados.map((n) => n.nif))];
  // Lo que precede al NIF en el mismo párrafo
  const antes = (i: number) => {
    let ini = texto.lastIndexOf('\n', i - 1) + 1;
    // «Se ha designado como administrador concursal:» y el nombre en la línea siguiente
    if (ini > 1 && /:\s*$/.test(texto.slice(Math.max(0, ini - 4), ini))) ini = texto.lastIndexOf('\n', ini - 2) + 1;
    return texto.slice(Math.max(0, i - 160, ini), i).replace(/\n/g, ' ');
  };
  const pos = deudor ? llano(texto).indexOf(llano(deudor)) : -1;
  /** El más cercano después del nombre del deudor o, si no, el primero que no es de otro interviniente. */
  const sociedad = !!deudor && esSociedad(deudor);
  const elegir = (lista: NifEncontrado[]) => {
    // El de una sociedad es un CIF: un DNI en su edicto es de otra persona. Y al revés, un «CIF» con el control mal en el de
    // una persona suele ser el código de verificación del documento
    const propios = lista.filter((n) => !RE_NO_DEUDOR.test(antes(n.inicio)) && (sociedad ? esCif(n.nif) : !deudor || n.valido || !esCif(n.nif)));
    const tras = pos >= 0 ? propios.find((n) => n.inicio > pos && n.inicio - pos < 400) : undefined;
    return (tras ?? propios[0])?.nif ?? null;
  };
  const nif = elegir(encontrados);
  return { nif, nifs, nifNoValido: nif ? null : elegir(todos.filter((n) => !n.valido)) };
}

/** Igual de largo que el original, sin tildes ni mayúsculas: las posiciones valen para los dos. */
const llano = (s: string) => Array.from(s, (c) => (c.length > 1 ? c : (c.normalize('NFD')[0].toUpperCase()[0] ?? c))).join('');

interface Identificador {
  nif: string;
  control: NonNullable<Deudor['control']>;
  inicio: number;
  fin: number;
}

/** Los CIF/DNI/NIE de un texto, también los que traen mal la letra y los tapados por el juzgado. */
function identificadores(t: string): Identificador[] {
  const res: Identificador[] = buscarNifs(t).map((n) => ({ nif: n.nif, control: n.valido ? 'valido' : 'no_valido', inicio: n.inicio, fin: n.inicio + n.original.length }));
  for (const m of t.matchAll(RE_TAPADO)) {
    const nif = tapado(m[0]);
    if (nif && !res.some((r) => m.index < r.fin && r.inicio < m.index + m[0].length)) res.push({ nif, control: 'parcial', inicio: m.index, fin: m.index + m[0].length });
  }
  return res.sort((a, b) => a.inicio - b.inicio);
}

const RE_UNIDO = new RegExp(String.raw`^\s*,?\s+[ye]\s+(?=${TRATO})`, 'iu');
// «… con DNI 12345678Z, con domicilio en Lugo, y Dª …»: entre uno y otro puede ir el domicilio, si no acaba la frase
const RE_SIGUIENTE = new RegExp(String.raw`^(?:\s*\))?(?:\s*,?\s+[ye]\s+(?:(?:de|a|contra)\s+)?|[^;\n]{0,140}?\s*,?\s+[ye]\s+(?:(?:de|a|contra)\s+)?(?=${TRATO}))`, 'iu');
/** «a los deudores A y B»: son varios aunque falte algún número. */
const RE_PLURAL = /(?<!\p{L})(?:deudores|concursados|concursadas)(?!\p{L})[^.;\n]{0,40}$/iu;
const RE_INTERVINIENTE = /(?<!\p{L})(?:administrador|administraci[oó]n\s+concursal|letrad|procurador|mediador|abogad|experto|representad|notari)/iu;
const RE_DOS_PALABRAS = /\p{Lu}[\p{L}.]+\s+\p{Lu}\p{L}+/u;
const esSociedad = (s: string) => new RegExp(`${SOCIEDAD}$`, 'u').test(s);

/** Sigue el texto desde el nombre del primer deudor: «A con DNI 1 y B con DNI 2» o «A y B, con DNI 1 y 2». */
function encadenar(t: string, plano: string, ids: Identificador[], nombre: string, inicio: number): Deudor[] {
  const res: Deudor[] = [];
  const plural = RE_PLURAL.test(t.slice(Math.max(0, inicio - 60), inicio));
  let grupo = [nombre];
  let pos = inicio + nombre.length;
  /** Nombre que empieza en esa posición y dónde acaba. */
  const leerNombre = (desde: number) => {
    const n = cortarNombre(t.slice(desde, desde + 160));
    const i = n ? plano.indexOf(llano(n), desde) : -1;
    return n && i >= 0 && i - desde < 30 ? { n, fin: i + n.length } : null;
  };
  for (let vuelta = 0; vuelta < 8; vuelta++) {
    const unido = RE_UNIDO.exec(t.slice(pos));
    const otro = unido && leerNombre(pos + unido[0].length);
    if (otro) {
      grupo.push(otro.n);
      pos = otro.fin;
      continue;
    }
    // Sus números: el primero, cerca, y tantos seguidos como nombres haya
    const suyos: Identificador[] = [];
    for (const id of ids.filter((x) => x.inicio >= pos)) {
      const hueco = t.slice(suyos.length ? suyos[suyos.length - 1].fin : pos, id.inicio);
      if (suyos.length >= grupo.length || hueco.length > (suyos.length ? 45 : 110) || RE_INTERVINIENTE.test(hueco) || OTRO_DEUDOR.test(hueco)) break;
      if (suyos.length && RE_DOS_PALABRAS.test(hueco)) break;
      suyos.push(id);
    }
    // Si hay menos números que nombres, son de los últimos: «A y B, con DNI 2»
    const faltan = grupo.length - suyos.length;
    grupo.forEach((n, i) => res.push({ nombre: n, nif: suyos[i - faltan]?.nif ?? null, control: suyos[i - faltan]?.control ?? null }));
    if (!suyos.length) break;
    pos = suyos[suyos.length - 1].fin;

    const resto = t.slice(pos);
    const m = RE_SIGUIENTE.exec(resto);
    // Sociedades una tras otra, sin «y»: «FICTICIA SL B00000000 EXEMPLO SL B00000000»
    const salto = m && !RE_INTERVINIENTE.test(m[0]) ? m[0].length : esSociedad(grupo[grupo.length - 1]) ? (/^\s*,?\s+/.exec(resto)?.[0].length ?? -1) : -1;
    const siguiente = salto >= 0 ? leerNombre(pos + salto) : null;
    if (!siguiente || (!m && !esSociedad(siguiente.n))) break;
    // Solo cuenta si también lleva su número cerca o si el edicto dice «los deudores»: así no entra quien se nombra por otro motivo
    const id = ids.find((x) => x.inicio >= siguiente.fin);
    const hueco = id && t.slice(siguiente.fin, id.inicio);
    const seguidos = RE_UNIDO.test(t.slice(siguiente.fin));
    if (!seguidos && !(m && plural) && (hueco === undefined || hueco.length > 110 || RE_INTERVINIENTE.test(hueco))) break;
    grupo = [siguiente.n];
    pos = siguiente.fin;
  }
  return res;
}

/**
 * Todos los deudores del edicto a partir del primero, que es el que da buscarDeudor. Se prueban todos los sitios
 * donde se le nombra y se queda el que nombra a más deudores con su número.
 */
export function buscarDeudores(textos: string[], primero: string): Deudor[] {
  let mejor: Deudor[] = [];
  const puntos = (l: Deudor[]) => l.length * 10 + l.filter((x) => x.nif).length;
  // «ANA PROBA y XOAN EXEMPLO», sin tratamiento: son dos si cada lado parece un nombre y, además, hay dos números, dice
  // «los deudores» o cada lado trae nombre y dos apellidos
  const partes = primero.split(/\s+y\s+/i).map((p) => p.replace(new RegExp(`^(?:a|de)\\s+(?=\\p{Lu})${TRATAMIENTO}`, 'u'), ''));
  const dos = partes.length === 2 && !new RegExp(SOCIEDAD, 'u').test(primero) && partes.every((p) => p.trim().split(' ').length >= 2) ? partes : null;
  const completos = !!dos?.every((p) => p.split(' ').filter((x) => /^\p{Lu}\p{L}+/u.test(x)).length >= 3);
  for (const texto of textos) {
    const t = texto.replace(/[^\S\n]+/g, ' ');
    const plano = llano(t);
    const ids = identificadores(t);
    const buscado = llano(primero);
    for (let i = plano.indexOf(buscado); i >= 0; i = plano.indexOf(buscado, i + buscado.length)) {
      let lista = encadenar(t, plano, ids, primero, i);
      if (dos) {
        const fin = i + primero.length;
        const [a, b] = ids.filter((x) => x.inicio >= fin);
        const conNumeros = a && b && a.inicio - fin < 60 && b.inicio - a.fin < 45 && !RE_DOS_PALABRAS.test(t.slice(a.fin, b.inicio));
        if (conNumeros) lista = [{ nombre: dos[0], nif: a.nif, control: a.control }, { nombre: dos[1], nif: b.nif, control: b.control }];
        else if (completos || RE_PLURAL.test(t.slice(Math.max(0, i - 60), i))) lista = [{ nombre: dos[0], nif: null, control: null }, { ...lista[0], nombre: dos[1] }];
      }
      const vistos = new Set<string>();
      lista = lista.filter((x) => {
        const clave = x.nif ?? llano(x.nombre ?? '');
        return vistos.has(clave) ? false : (vistos.add(clave), true);
      });
      if (puntos(lista) > puntos(mejor)) mejor = lista;
    }
  }
  // «A y B» primero sin números y, más adelante, «A con DNI 1 y B con DNI 2»
  if (dos && mejor.length === 2 && mejor.some((x) => !x.nif)) {
    const porSeparado = buscarDeudores(textos, dos[0]);
    if (puntos(porSeparado) > puntos(mejor)) return porSeparado;
  }
  return mejor;
}

/** «Objeto de la publicación edictal: Notificación» (en la misma línea o en la siguiente), sin el plazo. */
function objetoPublicacion(res: string[] | undefined): string | null {
  const i = res?.findIndex((x) => /^Objeto de la publicaci[oó]n edictal/i.test(x)) ?? -1;
  if (!res || i < 0) return null;
  const valor = res[i].replace(/^Objeto de la publicaci[oó]n edictal\s*:?\s*/i, '') || res[i + 1] || '';
  return valor.split(/\.\s*Plazo\s*:/i)[0].replace(/[.\s]+$/, '').trim() || null;
}

const palabrasNombre = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().split(/[^A-Z0-9]+/).filter((p) => p.length > 2 && !/^(?:DEL|LOS|LAS|SLU|SLP)$/.test(p));

/**
 * Segunda lectura: DESTINATARIOS suele decir «Concurso de …» o «Acreedores de …». Si nombra a alguien que no comparte ni
 * una palabra con los deudores detectados, una de las dos lecturas está mal o falta un deudor.
 */
function noCoincide(destinatarios: string[], deudores: Deudor[]): boolean {
  const suyas = new Set(deudores.flatMap((d) => palabrasNombre(d.nombre ?? '')));
  if (!suyas.size) return false;
  for (const d of destinatarios) {
    if (d.length > 300 || /letrad[oa]\/?a?\s+de\s+la\s+administraci/iu.test(d)) continue;
    const m = /(?:concurs[oa]\s+(?:(?:voluntario|necesario|sin\s+masa)\s+)*(?:de|del)|concursad[oa]s?|acreedores\s+(?:de|del)|deudor(?:a|es)?)\s*:?\s+(.+)/iu.exec(d);
    if (!m) continue;
    for (const trozo of m[1].replace(/["“”«»]/g, '').split(/\s+[ye]\s+(?:(?:de|a)\s+)?/iu)) {
      const n = cortarNombre(trozo);
      const p = n && !RE_ENTIDAD_AJENA.test(n) ? palabrasNombre(n) : [];
      if (p.length >= 2 && !p.some((x) => suyas.has(x))) return true;
    }
  }
  return false;
}

const APARTADOS_CONOCIDOS = new Set(['EDICTO', 'ÓRGANO JUDICIAL', 'PROCEDIMIENTO', 'RESOLUCIÓN PROCESAL', 'DESTINATARIOS', 'INFORMACIÓN ADICIONAL']);

/**
 * «ANA con NIE X0000000T, y DOÑA CLARA»: justo después del número de un deudor, el nombre de otra persona que no está entre los
 * detectados. No se añade, porque puede citarse por otro motivo, pero se avisa.
 */
function nombraAOtro(texto: string, deudores: Deudor[]): boolean {
  const suyos = deudores.map((d) => palabrasNombre(d.nombre ?? ''));
  return identificadores(texto).some((id) => {
    if (!deudores.some((d) => d.nif === id.nif)) return false;
    const resto = texto.slice(id.fin, id.fin + 320);
    const m = RE_SIGUIENTE.exec(resto);
    if (!m || RE_INTERVINIENTE.test(m[0])) return false;
    const n = cortarNombre(resto.slice(m[0].length));
    // El juzgado a veces escribe el mismo nombre de dos maneras: basta con que coincidan dos palabras
    const p = n && !/\d{6}/.test(n) && !RE_ENTIDAD_AJENA.test(n) ? palabrasNombre(n) : [];
    return p.length >= 2 && !suyos.some((s) => s.filter((x) => p.includes(x)).length >= 2 || p.join('').includes(s.join('')));
  });
}

/** «(antes NIE X0000000T)», «con NIF 00000000T y NIE X0000000T»: otro número de la misma persona. */
const esSegundoNumero = (antes: string, despues: string) =>
  /(?:antes|anterior)[^.;\n]{0,15}$/iu.test(antes) || (/(?:DNI|NIF)\s*[\d.]+\s?-?\s?[A-Z]\s*y\s+(?:con\s+)?NIE\s*$/iu.test(antes) && !/^[^.;\n]{0,15}respectivamente/iu.test(despues));

/** Otros CIF/DNI/NIE que el edicto da para el mismo deudor: puede figurar en la base con cualquiera de ellos. */
function otrosNumeros(texto: string, deudores: Deudor[]): string[] {
  const suyos = new Set(deudores.map((d) => d.nif));
  const otros = buscarNifs(texto).filter((n) => {
    const fin = n.inicio + n.original.length;
    return n.valido && !suyos.has(n.nif) && esSegundoNumero(texto.slice(Math.max(0, n.inicio - 300), n.inicio), texto.slice(fin, fin + 40));
  });
  return [...new Set(otros.map((n) => n.nif))];
}

/** Qué ofrece dudas en los datos detectados. Vale más avisar y que se lea el edicto que dar por bueno un dato que puede no serlo. */
function buscarDudas(texto: string, deudores: Deudor[]): Duda[] {
  const dudas: Duda[] = [];
  if (deudores.some((d) => !d.nombre)) dudas.push('sin_deudor');
  const suyos = new Set(deudores.map((d) => d.nif));
  const personas = deudores.every((d) => !!d.nombre && !esSociedad(d.nombre));
  const ajeno = buscarNifs(texto).some((n) => {
    if (!n.valido || suyos.has(n.nif)) return false;
    const antes = texto.slice(Math.max(0, n.inicio - 300), n.inicio);
    const fin = n.inicio + n.original.length;
    if (/(?:administrador|administraci[oó]n\s+concursal|letrad[oa]|procurador|mediador|abogad[oa]|experto|representad|integrada|designad|nombrad)[^\n]{0,220}$/iu.test(antes)) return false;
    if (esSegundoNumero(antes, texto.slice(fin, fin + 40))) return false;
    // En el concurso de una persona, los CIF de una relación de deudas son de sus acreedores
    return !(personas && esCif(n.nif) && /(?:siguientes\s+(?:deudas|cr[eé]ditos)|acreedor\p{L}*\s*[:/]|clasificaci[oó]n)/iu.test(texto.slice(0, n.inicio)));
  });
  const unoSolo = deudores.length === 1 && /(?<!\p{L})(?:c[oó]nyuges|ambos\s+(?:deudores|concursados|con\s+domicilio)|declaraci[oó]n\s+conjunta)(?!\p{L})/iu.test(texto);
  // «ANA PROBA y», «Exemplo Dixital S»: el nombre se ha quedado a medias
  const aMedias = deudores.some((d) => !!d.nombre && /\s(?:[ye]|\p{Lu})$/u.test(d.nombre));
  // «ANA y XOAN, con DNI 00000000T y 1234 respectivamente»: hay un número ilegible y el otro puede ser de cualquiera de los dos
  const sinReparto = deudores.some((d) => !d.nif) && deudores.some((d) => d.nif) && /\d[\d.]{5,}\s?-?\s?[A-Z][^.;\n]{0,40}respectivamente/iu.test(texto);
  if (ajeno || unoSolo || aMedias || sinReparto || nombraAOtro(texto, deudores)) dudas.push('otro_deudor');
  if (deudores.some((d) => d.control === 'no_valido')) dudas.push('control');
  return dudas;
}

/** Lee la página de un edicto (txt.php) y devuelve sus datos. */
export function leerEdicto(html: string, id: string): DetalleEdicto {
  const raiz = analizar(html);
  const texto = (textoDeRaiz(raiz) ?? '').replace(/\r\n/g, '\n');
  const completo = recorteV1(texto);
  const sec = secciones(raiz);
  const publicados = apartadosPublicados(raiz);
  // La regla de la versión 1 se para en la primera línea que parece una firma y, en unos pocos edictos, deja el texto a medias
  const entera = publicados.filter((a) => a.titulo === 'INFORMACIÓN ADICIONAL').flatMap((a) => a.lineas).join('\n');
  const segunV1 = informacionAdicionalV1(completo);
  const adicional = entera && !letras(segunV1).includes(letras(entera)) ? entera : segunV1;
  const organo = sec['ÓRGANO JUDICIAL'];
  const proc = sec['PROCEDIMIENTO'];
  const res = sec['RESOLUCIÓN PROCESAL'];
  const destinatarios = sec['DESTINATARIOS']?.map(separarPegados);
  // Para el deudor y el NIF se lee el apartado completo de información adicional (el recorte de la versión 1 a
  // veces se queda en «hago saber que:») y los destinatarios
  const adicionalCompleta = (sec['INFORMACIÓN ADICIONAL'] ?? sec[TRAS_AVISO] ?? []).join('\n');
  const textos = [adicional === 'Información adicional no disponible' ? '' : adicional, adicionalCompleta].map(separarPegados);
  // «BANCO … / AGENCIA ESTATAL … / ANA PROBA»: son las partes, acreedores incluidos, y no se puede saber quién es el deudor
  const partes = !!destinatarios?.some((d, _, l) => l.length > 1 && RE_ENTIDAD_AJENA.exec(d)?.index === 0);
  const posibles = partes ? [] : (destinatarios ?? []);
  // Si no trae información adicional, ese texto es el edicto entero, con las partes
  if (partes && !entera) textos[0] = '';
  const base = [...textos, ...posibles].join('\n');
  const deudor = buscarDeudor([...textos, ...posibles], posibles);
  const elegido = buscarNifDeudor(base, deudor);
  const varios = deudor ? buscarDeudores([...textos, ...posibles], deudor) : [];
  // Con varios deudores, cada uno con su número. Con uno, como siempre: el más cercano a su nombre
  const unico = { deudor, ...elegido, nifParcial: elegido.nif || elegido.nifNoValido ? null : buscarNifParcial(base) };
  const deudores = varios.length > 1 ? varios : deudoresDe(unico);
  const [d1] = deudores;
  const todo = [...textos, ...(destinatarios ?? [])].join('\n');
  const dudas = buscarDudas(todo, deudores);
  if (!partes && noCoincide(destinatarios ?? [], deudores)) dudas.push('no_coincide');
  if (publicados.length < 2 || publicados.some((a) => !APARTADOS_CONOCIDOS.has(a.titulo))) dudas.push('formato');
  const de = (control: Deudor['control']) => (d1.control === control ? d1.nif : null);
  return {
    deudores,
    nifNoValido: de('no_valido'),
    nifParcial: de('parcial'),
    id,
    texto_completo: completo,
    informacion_adicional: adicional,
    apartados: publicados,
    dudas,
    otrosNumeros: otrosNumeros(todo, deudores),
    deudor: d1.nombre,
    nif: de('valido'),
    nifs: elegido.nifs,
    numero_concurso: numeroV1(completo),
    fecha_auto: fechaV1(completo),
    tipoResolucion: res?.[0] && !/:/.test(res[0]) ? res[0] : null,
    objetoPublicacion: objetoPublicacion(res),
    organoJudicial: organo?.[0] && !/:/.test(organo[0]) ? organo[0] : null,
    localidad: campo(organo, 'Localidad'),
    provincia: campo(organo, 'Provincia'),
    nig: campo(proc, 'NIG'),
    destinatarios: destinatarios?.length ? destinatarios.join(' ') : null,
  };
}

export { SIN_DATO_V1 };
