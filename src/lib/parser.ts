// Lectura de un edicto del Tablón Edictal Judicial Único (página txt.php del BOE). Solo se usa en el servidor
// (api/edicto.ts) y en las pruebas.
//
// Dos partes:
// 1. Lo que ya hacía bien la versión 1 se porta sin cambios, para que la INFORMACIÓN ADICIONAL, el número y la
//    fecha salgan exactamente iguales (lo comprueban las pruebas de paridad con scripts/referencia_v1.py).
// 2. El deudor y su NIF se buscan de nuevo: por la estructura del edicto y con la letra de control comprobada.
import { parse, type HTMLElement, type Node } from 'node-html-parser';
import type { DetalleEdicto } from './boe.js';
import { buscarNifs, type NifEncontrado } from './nif.js';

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

const campo = (lineas: string[] | undefined, etiqueta: string) => {
  const re = new RegExp(`^${etiqueta}\\s*:\\s*(.+)$`, 'iu');
  for (const l of lineas ?? []) {
    const m = re.exec(l);
    if (m) return m[1].trim();
  }
  return null;
};

// Tratamientos que preceden al nombre: «D.», «Dª.», «D.ª», «Dña.», «Doña», «señor/a D.», «Sra.»
const TRATAMIENTO = String.raw`(?:(?:se[ñn]or(?:/a|a)?|Sra?\.)\s+)?(?:(?:D\.?\s?/\s?D(?:\.?\s?ª|\.?\s?ña)\.?|D\.?\s?ª\.?|D\.\s?ña\.?|D\.)\s*|(?:Doña|DOÑA|Dña|DÑA|Don|DON)(?!\p{L})\.?\s*)?`;
// Formas de sociedad que pueden ir tras una coma («FICTICIA DO MAR, S.L.», «Exemplo Dixital SL»). Sin la
// marca «i»: «SA» o «SL» sueltos solo en mayúsculas, para no confundirlos con el final de «LUISA» o «días a».
const SOCIEDAD = String.raw`(?:,?\s*(?<![\p{L}\p{N}])(?:[Ss]\.\s?[Ll]\.\s?[UuPp]\.?|[Ss]\.\s?[Ll]\.?|[Ss]\.\s?[Aa]\.\s?[Uu]\.?|[Ss]\.\s?[Aa]\.?|SLU|SLP|SL|SAU|SA|[Ss]\.?\s?[Cc]oop\.?(?:\s*[Gg]alega)?|C\.\s?B\.?|CB|SOCIEDAD LIMITADA(?: UNIPERSONAL)?|SOCIEDAD ANÓNIMA|[Ss]ociedad [Ll]imitada)(?!\p{L}))`;
// Lo que nunca forma parte del nombre: «con DNI», «mayor de edad», «y acreedores», « - NIF», un número de DNI…
const CORTE_FUERTE = new RegExp(
  String.raw`\s+(?:con|provist[oa]|titular|mayor|vecin[oa]|domicilia\p{L}*|y\s+(?:los\s+|sus\s+|a\s+los\s+)?acreedores|y\s+(?:demás|otros|se)|en\s+(?:situación|el|la|calidad)|que|al|por|sobre|seguid[oa]|se|ha|han|el\s+cual|la\s+cual|quien|NIF|N\.I\.F|CIF|C\.I\.F|DNI|D\.N\.I|NIE|N\.I\.E)(?!\p{L})|\s+(?:NIF|CIF|DNI|NIE)(?=n?º|\d)|\s+-\s|\s*\(|\s+(?=[XYZ]?\d{7,8}[\s.\-]?[A-Z](?!\p{L})|\d{1,2}\.\d{3}\.\d{3})`,
  'iu',
);
// Fin de frase: «… LEMA. Con todos», «… CANTALAPIEDRA . 2.-»
const FIN_FRASE = /\.\s+(?=\p{Lu}\p{Ll}|\d)|\s\.(?:\s|$)/u;

/** Corta un nombre en lo primero que ya no es nombre. Devuelve null si lo que queda no parece un nombre. */
function cortarNombre(bruto: string): string | null {
  let s = bruto.replace(/\s+/g, ' ').trim().replace(new RegExp(`^${TRATAMIENTO}`, 'iu'), '');
  s = s.split(CORTE_FUERTE)[0].split(FIN_FRASE)[0];
  const soc = new RegExp(`^(.+?${SOCIEDAD})`, 'u').exec(s);
  // Con forma de sociedad se conserva el punto final («S.L.»)
  s = soc ? soc[1].trim() : s.split(/\s*[,;:]\s*/)[0].replace(/[.\s\-–]+$/u, '').trim();
  if (!s || s.length < 4 || s.length > 120) return null;
  if (!/^[\p{Lu}\p{N}]/u.test(s)) return null;
  // «1.- Abrir la fase de liquidación»: un apartado numerado, no un nombre
  if (/^\d+\s*(?:[.ºª)]|\.?-)/u.test(s)) return null;
  if (/(?<!\p{L})(acreedor|deudor|concurs|administraci|letrad|juzgado|tribunal|procedimiento|pasivo|euros|interesad|notificaci|sentencia|auto\b|edicto|resoluci|destinatari|indeterminad|plazo|dentro)/iu.test(s)) return null;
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
  // «figura como concursado/a TALLERES … S.A., CIF …»
  String.raw`como\s+concursad[oa](?:/[oa])?\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // «EXONERACIÓN DEL PASIVO INSATISFECHO a Dña. …»
  String.raw`pasivo\s+insatisfecho\s+(?:a|de|en\s+favor\s+de)\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // «concurso (voluntario|consecutivo…) de (la mercantil|persona natural no empresaria) …»
  String.raw`concurso\s+(?:de\s+acreedores\s+)?(?:(?:voluntario|necesario|consecutivo|sin\s+masa|abreviado|ordinario)\s*,?\s+)*(?:(?:y\s+)?art(?:\.|[íi]culo)?\s*\d+(?:\s+(?:bis|ter))?(?:\s+(?:del\s+)?(?:TRLCo?|LC)\.?)?\s*,?\s+)*(?:(?:n[úu]m(?:ero)?\.?|n\.?\s?º)\s*)?(?:\d+\s*\/\s*\d+\s*,?\s+)?(?:de|del|a)\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
  // «se ha declarado en concurso voluntario, que se tramitará por el procedimiento express, a D./Dña. …»
  String.raw`declarad[oa]\s+en\s+(?:situaci[oó]n\s+de\s+)?concurso[^.;]{0,90}?\s+a\s+${ANTES_NOMBRE}${TRATAMIENTO}${NOMBRE}`,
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

/** Deudor: primero en la información adicional y después en los destinatarios, por este orden de pistas. */
export function buscarDeudor(textos: string[], destinatarios: string[] | undefined): string | null {
  for (const texto of textos) {
    for (const re of RE_DEUDOR) {
      for (const m of texto.matchAll(re)) {
        const n = cortarNombre(m[1]);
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
  return null;
}

/** Separa lo que el juzgado dejó pegado: «SLB27000017» → «SL B27000017». */
export const separarPegados = (t: string) => t.replace(/(?<=(?<!\p{L})(?:SLU|SLL|SLP|SL|SAU|SA))(?=[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J](?![\p{L}\p{N}]))/gu, ' ');

/** Palabras que, justo antes de un NIF, indican que no es el del deudor. */
const RE_NO_DEUDOR = /(administrador|administraci[oó]n\s+concursal|letrad[oa]|procurador|mediador|abogad[oa]|experto)[^.]{0,120}$/iu;

/** DNI tapado por el juzgado («12XXXX78Z»): no sirve para validar, pero ayuda en el cruce manual. */
export function buscarNifParcial(texto: string): string | null {
  for (const m of texto.matchAll(/(?<![\p{L}\p{N}*])[0-9Xx*]{6,9}(?:[\s-]?[A-Z*])?(?![\p{L}\p{N}])/gu)) {
    const t = m[0].replace(/[\s-]/g, '').toUpperCase();
    if ((t.match(/[X*]/g) ?? []).length >= 2 && (t.match(/\d/g) ?? []).length >= 3) return t;
  }
  return null;
}

/** NIF del deudor: el primero válido que no pertenece al administrador ni a otros intervinientes. */
export function buscarNifDeudor(texto: string, deudor: string | null): { nif: string | null; nifs: string[]; nifNoValido: string | null } {
  const todos = buscarNifs(texto);
  const encontrados = todos.filter((n) => n.valido);
  const nifs = [...new Set(encontrados.map((n) => n.nif))];
  // Lo que precede al NIF en el mismo párrafo
  const antes = (i: number) => texto.slice(Math.max(0, i - 160, texto.lastIndexOf('\n', i - 1) + 1), i);
  const pos = deudor ? texto.toUpperCase().indexOf(deudor.toUpperCase()) : -1;
  /** El más cercano después del nombre del deudor o, si no, el primero que no es de otro interviniente. */
  const elegir = (lista: NifEncontrado[]) => {
    const propios = lista.filter((n) => !RE_NO_DEUDOR.test(antes(n.inicio)));
    const tras = pos >= 0 ? propios.find((n) => n.inicio > pos && n.inicio - pos < 400) : undefined;
    return (tras ?? propios[0])?.nif ?? null;
  };
  const nif = elegir(encontrados);
  return { nif, nifs, nifNoValido: nif ? null : elegir(todos.filter((n) => !n.valido)) };
}

/** «Objeto de la publicación edictal: Notificación» (en la misma línea o en la siguiente), sin el plazo. */
function objetoPublicacion(res: string[] | undefined): string | null {
  const i = res?.findIndex((x) => /^Objeto de la publicaci[oó]n edictal/i.test(x)) ?? -1;
  if (!res || i < 0) return null;
  const valor = res[i].replace(/^Objeto de la publicaci[oó]n edictal\s*:?\s*/i, '') || res[i + 1] || '';
  return valor.split(/\.\s*Plazo\s*:/i)[0].replace(/[.\s]+$/, '').trim() || null;
}

/** Lee la página de un edicto (txt.php) y devuelve sus datos. */
export function leerEdicto(html: string, id: string): DetalleEdicto {
  const raiz = analizar(html);
  const texto = (textoDeRaiz(raiz) ?? '').replace(/\r\n/g, '\n');
  const completo = recorteV1(texto);
  const adicional = informacionAdicionalV1(completo);
  const sec = secciones(raiz);
  const organo = sec['ÓRGANO JUDICIAL'];
  const proc = sec['PROCEDIMIENTO'];
  const res = sec['RESOLUCIÓN PROCESAL'];
  const destinatarios = sec['DESTINATARIOS']?.map(separarPegados);
  // Para el deudor y el NIF se lee el apartado completo de información adicional (el recorte de la versión 1 a
  // veces se queda en «hago saber que:») y los destinatarios
  const adicionalCompleta = (sec['INFORMACIÓN ADICIONAL'] ?? sec[TRAS_AVISO] ?? []).join('\n');
  const textos = [adicional === 'Información adicional no disponible' ? '' : adicional, adicionalCompleta].map(separarPegados);
  const base = [...textos, ...(destinatarios ?? [])].join('\n');
  const deudor = buscarDeudor([...textos, ...(destinatarios ?? [])], destinatarios);
  const { nif, nifs, nifNoValido } = buscarNifDeudor(base, deudor);
  return {
    nifNoValido,
    nifParcial: nif || nifNoValido ? null : buscarNifParcial(base),
    id,
    texto_completo: completo,
    informacion_adicional: adicional,
    deudor,
    nif,
    nifs,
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
