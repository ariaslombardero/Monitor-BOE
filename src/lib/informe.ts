// Informe de una búsqueda en Markdown, como el justificante de la Calculadora LCSP: de él salen el PDF, el Word y la
// descarga en Markdown. Lleva lo que se ve en pantalla (con los filtros aplicados, que se dicen), los suplementos
// consultados, los avisos y, de cada edicto, sus datos con su referencia, su CVE y el enlace al PDF firmado, para
// poder comprobarlo todo en el BOE. Las tablas tienen dos columnas para que el PDF las maquete bien.
import { fechaEs, urlIndice, type DetalleEdicto, type EdictoIndice, type Fecha, type IndiceDia } from './boe.js';
import { textos, type Idioma } from './i18n.js';
import { informacionPara } from './apartados.js';
import { avisosEdicto, avisosGenerales, hayQueLeer, sinNumeroCompleto } from './avisos.js';
import { SIN_DATO, datosParaCruce, deudoresDe } from './deudores.js';
import { MARCA } from '../marca/index.js';
import { FILA_AVISO } from './marca.js';
import type { Coincidencia } from './vigilancia.js';

export interface FilaInforme {
  indice: EdictoIndice;
  detalle: DetalleEdicto | null;
  coincidencias?: Coincidencia[];
}

export interface DatosInforme {
  idioma: Idioma;
  ambito: string;
  /** Días consultados, con su estado. */
  dias: IndiceDia[];
  /** Edictos del informe (los que se ven), en el orden del BOE. */
  filas: FilaInforme[];
  /** Edictos encontrados en la búsqueda, sin filtros. */
  total: number;
  /** Edictos encontrados cada día, sin filtros. */
  porDia: Record<Fecha, number>;
  /** Edictos concursales de toda España en esos días. */
  totalEspana: number;
  filtro: { dia: Fecha | null; texto: string; soloCoincidencias: boolean; soloDudas?: boolean } | null;
  extraccion: Date;
  /** Se detuvo antes de terminar. */
  cancelada?: boolean;
  cves: Record<string, string>;
}

// La fila «Aviso» sale en naranja en el PDF y en el Word (marca.ts)
const L = {
  castellano: {
    titulo: 'Edictos concursales',
    busqueda: 'Búsqueda',
    dato: 'Dato',
    valor: 'Valor',
    ambito: 'Ámbito',
    fechas: 'Fechas consultadas',
    filtro: 'Filtro aplicado',
    soloDia: (f: string) => `solo el ${f}`,
    texto: (t: string) => `texto «${t}»`,
    soloCoincidencias: 'solo coincidencias con mi lista',
    soloDudas: 'solo los que hay que leer completos',
    aviso: FILA_AVISO,
    enInforme: 'Edictos en el informe',
    deTotal: (n: number, total: number, amb: string, esp: number) => `${n} de ${total} encontrados (${amb}) · ${esp} edictos concursales en toda España`,
    consulta: 'Consulta',
    fuente: 'Fuente',
    fuenteValor: 'Tablón Edictal Judicial Único, suplemento del Boletín Oficial del Estado',
    suplementos: 'Suplementos consultados',
    dia: 'Día',
    resultado: 'Resultado',
    edictosN: (n: number) => `${n} ${n === 1 ? 'edicto' : 'edictos'}`,
    avisos: 'Avisos',
    avisoControl: 'CIF/DNI/NIE publicado con la letra o el carácter de control equivocados (no se corrige; compruébelo en el PDF firmado)',
    avisoSinCve: 'No se ha podido leer el CVE del PDF firmado',
    edictos: 'Edictos',
    referencia: 'Referencia',
    cve: 'CVE',
    noDisponible: 'No disponible',
    organo: 'Órgano',
    provincia: 'Provincia',
    resolucion: 'Resolución y objeto',
    coincidencia: 'Coincidencia con mi lista',
    pdf: 'PDF firmado',
    html: 'Texto en el BOE',
    infoAdicional: 'Información adicional',
    sinDetalle: 'No se pudo leer el edicto: consúltelo en el BOE.',
    ninguno: 'No hay edictos que mostrar con estos criterios.',
    final: (fecha: string) =>
      `Herramienta de apoyo: el texto oficial es el del BOE. Los datos se extraen de forma automática de cada edicto; compruébelos en su PDF firmado antes de actuar. El informe contiene datos personales publicados en el Tablón Edictal Judicial Único. Consulta del ${fecha} · Monitor de edictos concursales del BOE · ${MARCA.nombre}.`,
  },
  gallego: {
    titulo: 'Edictos concursais',
    busqueda: 'Busca',
    dato: 'Dato',
    valor: 'Valor',
    ambito: 'Ámbito',
    fechas: 'Datas consultadas',
    filtro: 'Filtro aplicado',
    soloDia: (f: string) => `só o ${f}`,
    texto: (t: string) => `texto «${t}»`,
    soloCoincidencias: 'só coincidencias coa miña lista',
    soloDudas: 'só os que hai que ler completos',
    aviso: FILA_AVISO,
    enInforme: 'Edictos no informe',
    deTotal: (n: number, total: number, amb: string, esp: number) => `${n} de ${total} atopados (${amb}) · ${esp} edictos concursais en toda España`,
    consulta: 'Consulta',
    fuente: 'Fonte',
    fuenteValor: 'Tablón Edictal Judicial Único, suplemento do Boletín Oficial del Estado',
    suplementos: 'Suplementos consultados',
    dia: 'Día',
    resultado: 'Resultado',
    edictosN: (n: number) => `${n} ${n === 1 ? 'edicto' : 'edictos'}`,
    avisos: 'Avisos',
    avisoControl: 'CIF/DNI/NIE publicado coa letra ou o carácter de control equivocados (non se corrixe; compróbeo no PDF asinado)',
    avisoSinCve: 'Non se puido ler o CVE do PDF asinado',
    edictos: 'Edictos',
    referencia: 'Referencia',
    cve: 'CVE',
    noDisponible: 'Non dispoñible',
    organo: 'Órgano',
    provincia: 'Provincia',
    resolucion: 'Resolución e obxecto',
    coincidencia: 'Coincidencia coa miña lista',
    pdf: 'PDF asinado',
    html: 'Texto no BOE',
    infoAdicional: 'Información adicional',
    sinDetalle: 'Non se puido ler o edicto: consúlteo no BOE.',
    ninguno: 'Non hai edictos que amosar con estes criterios.',
    final: (fecha: string) =>
      `Ferramenta de apoio: o texto oficial é o do BOE. Os datos extráense de forma automática de cada edicto; compróbeos no seu PDF asinado antes de actuar. O informe contén datos persoais publicados no Tablón Edictal Judicial Único. Consulta do ${fecha} · Monitor de edictos concursais do BOE · ${MARCA.nombre}.`,
  },
} satisfies Record<Idioma, unknown>;

/** Texto suelto: que no se lea como Markdown. */
export const escapar = (s: string) => s.replace(/([\\`*_[\]#<>|~])/g, '\\$1').replace(/\s*\n\s*/g, ' ');
/** Celda de tabla. */
const celda = (s: string) => escapar(s).trim() || '—';
/** Un apartado del edicto: su título en negrita y una línea por dato, como en el BOE. */
const apartadoEnLista = (bloque: string) => {
  const lineas = bloque.split('\n').filter((x) => x.trim());
  const titulo = /:$/.test(lineas[0] ?? '') ? lineas.shift() : null;
  // «1. Que…» o «- Que…» al principio de una línea son texto del juzgado, no otra lista
  const lista = lineas.map((x) => `- ${escapar(x.trim()).replace(/^(\d+)([.)])/, '$1\\$2').replace(/^([-+])/, '\\$1')}`).join('\n');
  return [titulo && `**${escapar(titulo)}**`, lista].filter(Boolean).join('\n\n');
};
const enlace = (texto: string, url: string) => `[${escapar(texto)}](${url})`;
const tabla = (l: (typeof L)['castellano'], filas: Array<[string, string]>) =>
  [`| ${l.dato} | ${l.valor} |`, '| --- | --- |', ...filas.map(([a, b]) => `| ${escapar(a)} | ${b} |`)].join('\n');

const fechaLarga = (d: Date, idioma: Idioma) =>
  d.toLocaleString(idioma === 'gallego' ? 'gl-ES' : 'es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const tituloInforme = (d: Pick<DatosInforme, 'idioma' | 'ambito'>) => `${L[d.idioma].titulo} · ${d.ambito}`;

export function informeMarkdown(d: DatosInforme): string {
  const l = L[d.idioma];
  const T = textos(d.idioma);
  const s: string[] = [];
  const desde = d.dias[0]?.fecha;
  const hasta = d.dias[d.dias.length - 1]?.fecha;

  // ── Búsqueda ──
  const filtro = d.filtro
    ? [d.filtro.dia && l.soloDia(fechaEs(d.filtro.dia)), d.filtro.texto && l.texto(d.filtro.texto), d.filtro.soloCoincidencias && l.soloCoincidencias, d.filtro.soloDudas && l.soloDudas].filter(Boolean).join('; ')
    : '';
  s.push(`## ${l.busqueda}`);
  s.push(
    tabla(l, [
      [l.ambito, celda(d.ambito)],
      [l.fechas, celda(!desde ? '—' : desde === hasta ? fechaEs(desde) : `${fechaEs(desde)} – ${fechaEs(hasta!)}`)],
      ...(filtro ? [[l.filtro, celda(filtro)] as [string, string]] : []),
      [l.enInforme, celda(l.deTotal(d.filas.length, d.total, d.ambito, d.totalEspana))],
      [l.consulta, celda(fechaLarga(d.extraccion, d.idioma))],
      [l.fuente, celda(l.fuenteValor)],
    ]),
  );

  // ── Suplementos ──
  if (d.dias.length) {
    s.push(`## ${l.suplementos}`);
    s.push(
      [
        `| ${l.dia} | ${l.resultado} |`,
        '| --- | --- |',
        ...d.dias.map((x) => {
          const n = d.porDia[x.fecha] ?? 0;
          const res = x.estado === 'ok' ? `${x.numeroBoe ? `${escapar(T.numBoe(x.numeroBoe))} · ` : ''}${l.edictosN(n)}` : escapar(T.estadosDia[x.estado]);
          // La fecha enlaza con el índice del día en el BOE
          return `| ${enlace(fechaEs(x.fecha), urlIndice(x.fecha))} | ${res} |`;
        }),
      ].join('\n'),
    );
  }

  // ── Avisos ──
  const ref = (f: FilaInforme) => f.indice.id;
  const avisos: Array<[string, FilaInforme[]]> = [
    [l.avisoControl, d.filas.filter((f) => f.detalle && deudoresDe(f.detalle).some((x) => x.control === 'no_valido'))],
    [T.avisoLeer, d.filas.filter((f) => f.detalle && hayQueLeer(f.detalle, T))],
    [T.sinNumero, d.filas.filter((f) => sinNumeroCompleto(f.detalle))],
    [T.avisoNoLeido, d.filas.filter((f) => !f.detalle)],
    [T.revisarAmbito, d.filas.filter((f) => f.indice.revisarAmbito)],
    [l.avisoSinCve, d.filas.filter((f) => !d.cves[f.indice.id])],
  ];
  const conAvisos = avisos.filter(([, f]) => f.length);
  // Primero, lo que vale para todo el informe: la detección puede fallar sin que ningún edicto lleve aviso
  const generales = avisosGenerales(d.filas, { total: d.total, dias: d.dias, cancelada: d.cancelada }, T);
  s.push(`## ${l.avisos}`);
  s.push([...generales.map((t) => `- ${escapar(t)}`), ...conAvisos.map(([t, f]) => `- **${escapar(t.replace(/\.$/, ''))}:** ${f.map(ref).join(', ')}`)].join('\n'));

  // ── Edictos ──
  s.push(`## ${l.edictos}`);
  if (!d.filas.length) s.push(l.ninguno);
  d.filas.forEach((f, i) => {
    const e = f.indice;
    const x = f.detalle;
    s.push(`### ${i + 1}. ${escapar(e.titulo)}`);
    const datos: Array<[string, string]> = [
      [l.referencia, `${escapar(e.id)} · BOE ${fechaEs(e.fecha)}`],
      [l.cve, celda(d.cves[e.id] ?? l.noDisponible)],
      [l.organo, celda(x?.organoJudicial ?? e.organo ?? '—')],
      [l.provincia, celda(e.provincia ?? x?.provincia ?? '—')],
    ];
    // Antes de los datos, para verlo antes de copiarlos
    datos.push(...avisosEdicto(f, T).map((a): [string, string] => [l.aviso, `**${celda(a)}**`]));
    if (x) {
      const { deudor, nif } = datosParaCruce(x);
      const dato = (v: string | null) => celda((v ?? SIN_DATO).split(SIN_DATO).join(T.verTexto));
      const varios = deudoresDe(x).length > 1;
      datos.push(
        [l.resolucion, celda([x.tipoResolucion, x.objetoPublicacion].filter(Boolean).join(' · '))],
        [varios ? T.deudores : T.deudor, dato(deudor)],
        [T.nif, dato(nif)],
        [T.numero, celda(x.numero_concurso ?? '—')],
        [T.fechaDe(x.tipoResolucion), celda(x.fecha_auto ?? '—')],
      );
    }
    if (f.coincidencias?.length) datos.push([l.coincidencia, celda(f.coincidencias.map((c) => c.vigilado.original).join('; '))]);
    datos.push([l.pdf, enlace(e.urlPdf, e.urlPdf)], [l.html, enlace(e.urlHtml, e.urlHtml)]);
    s.push(tabla(l, datos));
    if (x) {
      s.push(`**${l.infoAdicional}**`);
      const { info, completo } = informacionPara(x, T);
      s.push(escapar(info));
      if (completo) s.push(`**${T.textoCompletoTitulo}**`, ...completo.split('\n\n').map(apartadoEnLista));
    } else s.push(`*${l.sinDetalle}*`);
  });

  s.push(`*${escapar(l.final(fechaLarga(d.extraccion, d.idioma)))}*`);
  return `${s.join('\n\n')}\n`;
}

/** Markdown descargable: con título, porque el PDF y el Word lo llevan en la banda. */
export const informeMarkdownDescarga = (d: DatosInforme) => `# ${tituloInforme(d)}\n\n${informeMarkdown(d)}`;
