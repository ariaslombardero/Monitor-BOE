// Índice diario del Tablón Edictal Judicial Único: qué edictos concursales hay y de qué provincia es cada uno.
// Solo se usa en el servidor (api/teju.ts) y en las pruebas; el navegador recibe el resultado ya en JSON.
//
// Criterio de Galicia (comprobado sobre los 106 suplementos del 19/08 al 19/12/2026, 1.604 edictos gallegos):
// 1. Principal: el encabezado de provincia (h5) con el que el BOE agrupa los edictos. Recoge todos los partidos
//    judiciales, también los que la versión 1 no conocía (O Porriño, Noia).
// 2. Red de seguridad: la lista de ciudades de la versión 1, ampliada con O Porriño, aplicada a la ciudad del
//    título. Si el título parece gallego pero el encabezado dice otra provincia (o no hay encabezado), el edicto
//    entra igualmente y se marca «revisar ámbito».
// 3. Lo completa el navegador: si un edicto no tiene encabezado, se mira el campo «Provincia:» del propio edicto.
import { parse, type HTMLElement, type Node } from 'node-html-parser';
import { PROVINCIAS_GALICIA, urlHtml, urlPdf, type EdictoIndice, type Fecha, type IndiceDia } from './boe.js';

export type Ambito = 'galicia' | 'lugo' | 'espana';

/** Ciudades de la versión 1 (app_boe_monitor.py, l. 74) más O Porriño. */
const RE_CIUDAD_GALLEGA = /CORUÑA|LUGO|SANTIAGO|FERROL|VIGO|OURENSE|ORENSE|PONTEVEDRA|PORRIÑO/i;
const RE_CONCURSAL = /procedimiento\s+concursal/i;
const RE_FUERA_DE_PLAZO = /dejado de estar libremente accesible/i;

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const GALICIA = new Set(PROVINCIAS_GALICIA.map(normalizar));

export const esProvinciaGallega = (p: string | null | undefined) => !!p && GALICIA.has(normalizar(p));
export const esProvinciaLugo = (p: string | null | undefined) => !!p && normalizar(p) === 'lugo';

/** Ciudad con la que empieza el título: «A CORUÑA. Edicto de …» → «A CORUÑA». */
export const ciudadDelTitulo = (titulo: string) => titulo.split(/\.\s+Edicto\b/i)[0] ?? titulo;

const limpio = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Lee el índice de un día. */
export function leerIndice(html: string, fecha: Fecha): IndiceDia {
  if (RE_FUERA_DE_PLAZO.test(html)) {
    return { fecha, estado: 'fuera_de_plazo', numeroBoe: null, edictos: [] };
  }
  const raiz = parse(html, { comment: false, blockTextElements: { script: true, style: true, template: true } });
  let numeroBoe: string | null = null;
  let seccion: string | null = null;
  let organo: string | null = null;
  let provincia: string | null = null;
  let avisos = 0;
  const edictos: EdictoIndice[] = [];
  const vistos = new Set<string>();

  const recorrer = (n: Node) => {
    if (n.nodeType !== 1) return;
    const e = n as HTMLElement;
    const tag = e.rawTagName?.toLowerCase();
    if (tag === 'h2') {
      const m = /Núm\.?\s*(\d+)/i.exec(e.text);
      if (m && /Bolet[ií]n/i.test(e.text)) numeroBoe = m[1];
      return;
    }
    if (tag === 'h3') {
      seccion = limpio(e.text);
      organo = null;
      provincia = null;
      return;
    }
    if (tag === 'h4') {
      organo = limpio(e.text);
      provincia = null;
      return;
    }
    if (tag === 'h5') {
      provincia = limpio(e.text);
      return;
    }
    if (tag === 'li' && e.classList.contains('notif')) {
      avisos++;
      const p = e.querySelector('p');
      const titulo = p ? limpio(p.text) : '';
      if (!RE_CONCURSAL.test(titulo)) return;
      const html = e.querySelector('a[href*="txt.php"]');
      const id = /id=(BOE-J-\d{4}-\d+)/.exec(html?.getAttribute('href') ?? '')?.[1];
      if (!id || vistos.has(id)) return;
      vistos.add(id);
      const pdf = e.querySelector('li.puntoPDF a');
      const pdfInfo = pdf ? /-\s*(\d+\s*p[áa]gs?\.?\s*-\s*[\d.,]+\s*KB)/i.exec(limpio(pdf.text))?.[1] ?? null : null;
      const porProvincia = esProvinciaGallega(provincia);
      const porTitulo = RE_CIUDAD_GALLEGA.test(ciudadDelTitulo(titulo));
      edictos.push({
        id,
        fecha,
        titulo,
        seccion,
        organo,
        provincia,
        gallega: porProvincia || porTitulo,
        revisarAmbito: porTitulo && !porProvincia,
        urlHtml: urlHtml(id),
        urlPdf: urlPdf(fecha, id),
        pdfInfo,
      });
      return;
    }
    for (const h of e.childNodes) recorrer(h);
  };
  recorrer(raiz);
  // Si ese día hubo dos números, no va en el título sino en la pestaña elegida
  numeroBoe ??= /\d+/.exec(raiz.querySelector('.solapasMultiplesBOES li.current')?.text ?? '')?.[0] ?? null;

  // Una página sin cabecera del boletín ni edictos no es un índice que se sepa leer
  if (!numeroBoe && avisos === 0) {
    return { fecha, estado: 'formato_desconocido', numeroBoe: null, edictos: [], mensaje: 'La página del BOE no tiene la estructura esperada.' };
  }
  return { fecha, estado: 'ok', numeroBoe, edictos };
}

/**
 * Si un día hubo también un BOE extraordinario, el BOE lleva al sumario de ese número, que no tiene Tablón Edictal.
 * Devuelve los demás números de ese día, que son donde puede estar, o null si la página no es un sumario del BOE.
 */
export function otrosNumerosDelDia(html: string): string[] | null {
  const raiz = parse(html);
  if (!raiz.querySelector('#indiceSumario')) return null;
  return raiz
    .querySelectorAll('.solapasMultiplesBOES a')
    .map((a) => /[?&]d=(\d+)/.exec(a.getAttribute('href') ?? '')?.[1])
    .filter((n): n is string => !!n);
}

/** ¿Entra el edicto en el ámbito? `provinciaEdicto` es el campo «Provincia:» del edicto, cuando ya se ha leído. */
export function enAmbito(e: EdictoIndice, ambito: Ambito, provinciaEdicto?: string | null): boolean {
  if (ambito === 'espana') return true;
  const provincia = e.provincia ?? provinciaEdicto ?? null;
  if (ambito === 'lugo') return esProvinciaLugo(provincia) || (!e.provincia && /LUGO/i.test(ciudadDelTitulo(e.titulo)));
  return e.gallega || esProvinciaGallega(provinciaEdicto);
}

export const filtrar = (edictos: EdictoIndice[], ambito: Ambito) => edictos.filter((e) => enAmbito(e, ambito));
