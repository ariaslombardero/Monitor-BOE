// Textos de la aplicación en castellano y gallego. La guía de uso va al final.
import type { EstadoDia } from './boe.js';
import type { Ambito } from './teju.js';
import type { ModoFechas } from './busqueda.js';
import { VERSION } from './version.js';

export type Idioma = 'gallego' | 'castellano';

const es = {
  titulo: 'Monitor de edictos concursales del BOE',
  subtitulo: 'Tablón Edictal Judicial Único · Diputación de Lugo',
  idiomaAria: 'Idioma',
  guia: 'Guía de uso',
  historial: 'Historial',
  miLista: 'Mi lista',
  cerrar: 'Cerrar',
  bienvenidaTitulo: '¿Qué hace esta aplicación?',
  bienvenidaTexto:
    'Busca en el Tablón Edictal Judicial Único del BOE los edictos de procedimientos concursales, extrae sus datos, estructura la información y genera informes descargables en TXT, PDF, Word, Markdown, Excel y JSON. Permite filtrar los edictos de Galicia, de la provincia de Lugo o de toda España, buscar por fecha concreta o rango de fechas, y guarda un historial de las últimas búsquedas.',

  queBuscar: 'Qué buscar',
  ambito: 'Ámbito',
  ambitos: { galicia: 'Galicia', lugo: 'Provincia de Lugo', espana: 'Toda España' } satisfies Record<Ambito, string>,
  ambitoAyuda: 'Galicia: los edictos que el BOE publica bajo las provincias de A Coruña, Lugo, Ourense y Pontevedra, sea cual sea el juzgado que los emite.',
  fechas: 'Fechas',
  modos: { ultimo: 'Último publicado', dia: 'Un día', rango: 'Desde – hasta', desdeUltima: 'Desde mi última consulta' } satisfies Record<ModoFechas, string>,
  modosAyuda: {
    ultimo: 'El último suplemento del Tablón Edictal Judicial Único publicado por el BOE.',
    dia: 'Un día concreto de los últimos 4 meses.',
    rango: 'Varios días seguidos, hasta un mes.',
    desdeUltima: 'Los días que faltan desde la última búsqueda hecha en este navegador.',
  } satisfies Record<ModoFechas, string>,
  sinUltima: 'Todavía no hay ninguna búsqueda en este navegador: se buscará el último publicado.',
  desdeUltimaTexto: (desde: string, hasta: string, n: number) => (n === 1 ? `Se consultará el ${desde}.` : `Se consultarán ${n} días: del ${desde} al ${hasta}.`),
  dia: 'Día',
  desde: 'Desde',
  hasta: 'Hasta',
  limite4meses: (f: string) => `Los edictos son libremente accesibles en el BOE durante 4 meses (desde el ${f}). Los anteriores solo se consultan con su código de verificación (CVE).`,
  buscar: 'Buscar edictos',
  cancelar: 'Cancelar',

  resultado: 'Resultados',
  buscando: 'Buscando…',
  leidos: (n: number, total: number) => `Leídos ${n} de ${total}`,
  encontrados: (n: number, ambito: string, total: number) =>
    `${n} ${n === 1 ? 'edicto encontrado' : 'edictos encontrados'} (${ambito}) de ${total} ${total === 1 ? 'edicto concursal total' : 'edictos concursales totales'}`,
  tiempo: (s: string) => `en ${s} s`,
  estadosDia: {
    ok: 'leído',
    sin_suplemento: 'sin suplemento del Tablón Edictal Judicial Único',
    fuera_de_plazo: 'más de 4 meses: ya no es libremente accesible',
    futuro: 'fecha futura',
    formato_desconocido: 'el BOE ha cambiado su página: avise al responsable de la aplicación',
    error: 'no se pudo leer el BOE; vuelva a intentarlo',
  } satisfies Record<EstadoDia, string>,
  numBoe: (n: string) => `BOE núm. ${n}`,
  ninguno: 'No se encontraron documentos concursales que coincidan con los criterios de búsqueda.',
  ningunoSinSuplemento: 'El BOE no publicó suplemento del Tablón Edictal Judicial Único en las fechas consultadas. Pruebe «Último publicado».',
  sinSuplementoResumen: 'Sin suplemento del Tablón Edictal Judicial Único en las fechas consultadas',
  canceladaAviso: (n: number, total: number): string =>
    `Búsqueda cancelada: se han leído ${n} de ${total} edictos. Los demás salen sin datos en las descargas; vuelva a buscar para completarlos.`,
  erroresAviso: (n: number): string =>
    `${n === 1 ? 'No se pudo leer 1 edicto' : `No se pudieron leer ${n} edictos`} en el BOE: en las descargas sale${n === 1 ? '' : 'n'} sin datos. Vuelva a buscar para intentarlo de nuevo.`,
  vacioTitulo: 'Todavía no ha buscado',
  vacioTexto: 'Elija ámbito y fechas y pulse «Buscar edictos». Los resultados aparecen aquí según llegan.',

  descargarTxt: 'Descargar TXT',
  descargarTxtAyuda: 'El TXT de siempre, para cruzarlo con la base de deudores.',
  otrosFormatos: 'Más',
  pdf: 'Informe en PDF',
  pdfPara: 'La búsqueda, los avisos y cada edicto con su referencia, su CVE y el enlace al PDF firmado. Para el expediente.',
  word: 'Informe en Word',
  wordPara: 'El mismo informe, para editarlo.',
  markdown: 'Informe en Markdown',
  markdownPara: 'El mismo informe en texto con formato, para otras herramientas.',
  informeLargo: (n: number) => `El informe tendrá ${n} edictos y muchas páginas. ¿Generarlo igualmente?`,
  excel: 'Excel',
  excelPara: 'Una fila por edicto, con provincia, órgano, resolución, objeto de la publicación y coincidencias, para filtrar y ordenar.',
  json: 'JSON',
  jsonPara: 'Los mismos datos para otro programa.',
  copiarTodo: 'Copiar el TXT',
  copiarTodoPara: 'Al portapapeles, para pegarlo en un correo o en otra aplicación.',
  filtrar: 'Buscar en los resultados: nombre, NIF, número…',
  soloCoincidencias: 'Solo coincidencias',
  coincidencias: (n: number) => `${n} ${n === 1 ? 'coincidencia' : 'coincidencias'} con su lista`,
  sinCoincidencias: 'Ninguna coincidencia con su lista',
  mostrando: (n: number, total: number) => `Se muestran ${n} de ${total}`,
  quitarFiltros: 'Quitar filtros',
  todosLosDias: 'Todos',
  verSoloDia: 'Ver solo los edictos de este día',
  descargarTxtFiltrado: (n: number, total: number) => `Descargar TXT (${n} de ${total})`,
  descargarTxtFiltradoAyuda: 'Solo los edictos que se muestran ahora. Quite los filtros para descargarlos todos.',

  deudor: 'Deudor',
  nif: 'CIF/DNI/NIE',
  nifParcial: 'CIF/DNI/NIE parcial',
  noDetectado: 'no detectado: ver la información adicional',
  numero: 'Nº concurso',
  fechaDe: (tipo: string | null) => (!tipo || /^auto$/i.test(tipo) ? 'Fecha auto' : `Fecha ${tipo.toLowerCase()}`),
  objetoAyuda: 'Resolución procesal y objeto de la publicación edictal, tal como figuran en el edicto.',
  infoAdicional: 'Información adicional',
  verTodo: 'Seguir leyendo',
  verMenos: 'Ver menos',
  verEdicto: 'Ver el edicto completo',
  ocultarEdicto: 'Ocultar el edicto completo',
  edictoCompleto: 'Edicto completo',
  edictoCompletoNota: 'Los demás apartados del edicto, tal como los publica el BOE. La información adicional está arriba.',
  textoCompleto: 'Texto completo del edicto',
  copiar: 'Copiar',
  copiado: 'Copiado',
  verPdf: 'Ver PDF firmado',
  verBoe: 'Ver en el BOE',
  nuevo: 'Nuevo',
  nuevoAyuda: 'No estaba en su búsqueda anterior.',
  revisarAmbito: 'Revisar el ámbito: el título apunta a Galicia pero el BOE lo agrupa en otra provincia.',
  cargandoEdicto: 'Leyendo el edicto…',
  errorEdicto: 'No se pudo leer este edicto. Ábralo en el BOE.',
  coincideNif: 'Coincide por NIF con su lista',
  coincideNifParcial: 'Coincide con el NIF parcial con su lista',
  coincideNifNumero: 'Coincide el número del NIF con su lista (el edicto publica otro control)',
  nifNoValido: (cif: boolean): string => (cif ? 'El carácter de control no corresponde al número: compruébelo en el PDF.' : 'La letra no corresponde al número: compruébelo en el PDF.'),
  nifNoValidoCorto: 'control no válido',
  coincideNombre: 'Coincide por nombre con su lista',

  listaTitulo: 'Mi lista de deudores',
  listaAyuda:
    'Pegue o importe NIF y nombres (uno por línea; también vale una hoja de cálculo o un CSV). Los edictos que coincidan saldrán primero y marcados. La lista se guarda solo en este navegador: no se envía a ningún servidor.',
  listaPegar: 'Pegue aquí: un NIF, un nombre o los dos por línea',
  listaImportar: 'Importar archivo',
  listaGuardar: 'Guardar lista',
  listaBorrar: 'Borrar lista',
  listaLeidos: (n: number, nifs: number) => `${n} ${n === 1 ? 'entrada' : 'entradas'} (${nifs} con NIF)`,
  listaVacia: 'No hay lista: el cruce está desactivado.',
  listaErrorArchivo: 'No se pudo leer el archivo.',

  visorTitulo: 'PDF firmado del edicto',
  visorAyuda: 'PDF firmado publicado por el BOE. En amarillo, las líneas con el deudor o su CIF/DNI/NIE.',
  visorLeyendaBase: 'Deudor o su CIF/DNI/NIE',
  visorLeyendaObjetivo: (dato: string) => `Dónde dice «${dato}»`,
  visorObjetivoNoEncontrado: (dato: string) => `No se ha encontrado «${dato}» en el PDF: búsquelo a mano.`,
  trazaAyuda: 'Ver dónde lo dice el PDF firmado del BOE',
  cveAyuda: 'Código de verificación electrónica del PDF firmado. Pasados 4 meses, es lo que permite encontrar el edicto en el BOE.',
  copiarCve: 'Copiar el CVE',
  resolucion: 'Resolución',
  objeto: 'Objeto de la publicación',
  visorDescargar: 'Descargar PDF',
  visorSinMarca: 'No se ha podido marcar el deudor en el PDF.',
  visorError: 'No se pudo abrir el PDF.',
  pagina: 'Página',
  de: 'de',

  historialTitulo: 'Últimas búsquedas',
  historialAyuda: 'Las 20 últimas búsquedas de este navegador. Pulse una para repetirla.',
  historialVacio: 'Todavía no hay búsquedas.',
  borrarHistorial: 'Borrar historial',
  edictosN: (n: number) => `${n} ${n === 1 ? 'edicto' : 'edictos'}`,

  errorDescarga: 'No se pudo generar la descarga.',
  avisoApoyo:
    'Herramienta de apoyo. El texto oficial es el del BOE: compruebe en el edicto o en su PDF firmado cualquier coincidencia antes de actuar.',
  pie: `Monitor BOE · Versión ${VERSION} · Diputación de Lugo · Desarrollado con IA generativa`,
};

export type Textos = typeof es;

const gl: Textos = {
  titulo: 'Monitor de edictos concursais do BOE',
  subtitulo: 'Tablón Edictal Judicial Único · Deputación de Lugo',
  idiomaAria: 'Idioma',
  guia: 'Guía de uso',
  historial: 'Historial',
  miLista: 'A miña lista',
  cerrar: 'Pechar',
  bienvenidaTitulo: 'Que fai esta aplicación?',
  bienvenidaTexto:
    'Busca no Tablón Edictal Judicial Único do BOE os edictos de procedementos concursais, extrae os seus datos, estrutura a información e xera informes descargables en TXT, PDF, Word, Markdown, Excel e JSON. Permite filtrar os edictos de Galicia, da provincia de Lugo ou de toda España, buscar por data concreta ou rango de datas, e garda un historial das últimas buscas.',

  queBuscar: 'Que buscar',
  ambito: 'Ámbito',
  ambitos: { galicia: 'Galicia', lugo: 'Provincia de Lugo', espana: 'Toda España' },
  ambitoAyuda: 'Galicia: os edictos que o BOE publica baixo as provincias da Coruña, Lugo, Ourense e Pontevedra, sexa cal sexa o xulgado que os emite.',
  fechas: 'Datas',
  modos: { ultimo: 'Último publicado', dia: 'Un día', rango: 'Desde – ata', desdeUltima: 'Desde a miña última consulta' },
  modosAyuda: {
    ultimo: 'O último suplemento do Tablón Edictal Judicial Único publicado polo BOE.',
    dia: 'Un día concreto dos últimos 4 meses.',
    rango: 'Varios días seguidos, ata un mes.',
    desdeUltima: 'Os días que faltan desde a última busca feita neste navegador.',
  },
  sinUltima: 'Aínda non hai ningunha busca neste navegador: buscarase o último publicado.',
  desdeUltimaTexto: (desde, hasta, n) => (n === 1 ? `Consultarase o ${desde}.` : `Consultaranse ${n} días: do ${desde} ao ${hasta}.`),
  dia: 'Día',
  desde: 'Desde',
  hasta: 'Ata',
  limite4meses: (f) => `Os edictos son libremente accesibles no BOE durante 4 meses (desde o ${f}). Os anteriores só se consultan co seu código de verificación (CVE).`,
  buscar: 'Buscar edictos',
  cancelar: 'Cancelar',

  resultado: 'Resultados',
  buscando: 'Buscando…',
  leidos: (n, total) => `Lidos ${n} de ${total}`,
  encontrados: (n, ambito, total) =>
    `${n} ${n === 1 ? 'edicto atopado' : 'edictos atopados'} (${ambito}) de ${total} ${total === 1 ? 'edicto concursal total' : 'edictos concursais totais'}`,
  tiempo: (s) => `en ${s} s`,
  estadosDia: {
    ok: 'lido',
    sin_suplemento: 'sen suplemento do Tablón Edictal Judicial Único',
    fuera_de_plazo: 'máis de 4 meses: xa non é libremente accesible',
    futuro: 'data futura',
    formato_desconocido: 'o BOE cambiou a súa páxina: avise ao responsable da aplicación',
    error: 'non se puido ler o BOE; volva intentalo',
  },
  numBoe: (n) => `BOE núm. ${n}`,
  ninguno: 'Non se atoparon documentos concursais que coincidan cos criterios de busca.',
  ningunoSinSuplemento: 'O BOE non publicou suplemento do Tablón Edictal Judicial Único nas datas consultadas. Probe «Último publicado».',
  sinSuplementoResumen: 'Sen suplemento do Tablón Edictal Judicial Único nas datas consultadas',
  canceladaAviso: (n: number, total: number): string =>
    `Busca cancelada: léronse ${n} de ${total} edictos. Os demais saen sen datos nas descargas; volva buscar para completalos.`,
  erroresAviso: (n: number): string =>
    `${n === 1 ? 'Non se puido ler 1 edicto' : `Non se puideron ler ${n} edictos`} no BOE: nas descargas sae${n === 1 ? '' : 'n'} sen datos. Volva buscar para intentalo de novo.`,
  vacioTitulo: 'Aínda non buscou',
  vacioTexto: 'Escolla ámbito e datas e prema «Buscar edictos». Os resultados aparecen aquí segundo chegan.',

  descargarTxt: 'Descargar TXT',
  descargarTxtAyuda: 'O TXT de sempre, para cruzalo coa base de debedores.',
  otrosFormatos: 'Máis',
  pdf: 'Informe en PDF',
  pdfPara: 'A busca, os avisos e cada edicto coa súa referencia, o seu CVE e a ligazón ao PDF asinado. Para o expediente.',
  word: 'Informe en Word',
  wordPara: 'O mesmo informe, para editalo.',
  markdown: 'Informe en Markdown',
  markdownPara: 'O mesmo informe en texto con formato, para outras ferramentas.',
  informeLargo: (n) => `O informe terá ${n} edictos e moitas páxinas. Xeralo igualmente?`,
  excel: 'Excel',
  excelPara: 'Unha fila por edicto, con provincia, órgano, resolución, obxecto da publicación e coincidencias, para filtrar e ordenar.',
  json: 'JSON',
  jsonPara: 'Os mesmos datos para outro programa.',
  copiarTodo: 'Copiar o TXT',
  copiarTodoPara: 'Ao portapapeis, para pegalo nun correo ou noutra aplicación.',
  filtrar: 'Buscar nos resultados: nome, NIF, número…',
  soloCoincidencias: 'Só coincidencias',
  coincidencias: (n) => `${n} ${n === 1 ? 'coincidencia' : 'coincidencias'} coa súa lista`,
  sinCoincidencias: 'Ningunha coincidencia coa súa lista',
  mostrando: (n, total) => `Amósanse ${n} de ${total}`,
  quitarFiltros: 'Quitar filtros',
  todosLosDias: 'Todos',
  verSoloDia: 'Ver só os edictos deste día',
  descargarTxtFiltrado: (n, total) => `Descargar TXT (${n} de ${total})`,
  descargarTxtFiltradoAyuda: 'Só os edictos que se amosan agora. Quite os filtros para descargalos todos.',

  deudor: 'Debedor',
  nif: 'CIF/DNI/NIE',
  nifParcial: 'CIF/DNI/NIE parcial',
  noDetectado: 'non detectado: ver a información adicional',
  numero: 'Nº concurso',
  fechaDe: (tipo) => (!tipo || /^auto$/i.test(tipo) ? 'Data auto' : `Data ${tipo.toLowerCase()}`),
  objetoAyuda: 'Resolución procesual e obxecto da publicación edictal, tal como figuran no edicto.',
  infoAdicional: 'Información adicional',
  verTodo: 'Seguir lendo',
  verMenos: 'Ver menos',
  verEdicto: 'Ver o edicto completo',
  ocultarEdicto: 'Ocultar o edicto completo',
  edictoCompleto: 'Edicto completo',
  edictoCompletoNota: 'Os demais apartados do edicto, tal como os publica o BOE. A información adicional está enriba.',
  textoCompleto: 'Texto completo do edicto',
  copiar: 'Copiar',
  copiado: 'Copiado',
  verPdf: 'Ver PDF asinado',
  verBoe: 'Ver no BOE',
  nuevo: 'Novo',
  nuevoAyuda: 'Non estaba na súa busca anterior.',
  revisarAmbito: 'Revisar o ámbito: o título apunta a Galicia pero o BOE agrúpao noutra provincia.',
  cargandoEdicto: 'Lendo o edicto…',
  errorEdicto: 'Non se puido ler este edicto. Ábrao no BOE.',
  coincideNif: 'Coincide por NIF coa súa lista',
  coincideNifParcial: 'Coincide co NIF parcial coa súa lista',
  coincideNifNumero: 'Coincide o número do NIF coa súa lista (o edicto publica outro control)',
  nifNoValido: (cif: boolean) => (cif ? 'O carácter de control non corresponde ao número: compróbeo no PDF.' : 'A letra non corresponde ao número: compróbeo no PDF.'),
  nifNoValidoCorto: 'control non válido',
  coincideNombre: 'Coincide por nome coa súa lista',

  listaTitulo: 'A miña lista de debedores',
  listaAyuda:
    'Pegue ou importe NIF e nomes (un por liña; tamén vale unha folla de cálculo ou un CSV). Os edictos que coincidan sairán primeiro e marcados. A lista gárdase só neste navegador: non se envía a ningún servidor.',
  listaPegar: 'Pegue aquí: un NIF, un nome ou os dous por liña',
  listaImportar: 'Importar ficheiro',
  listaGuardar: 'Gardar lista',
  listaBorrar: 'Borrar lista',
  listaLeidos: (n, nifs) => `${n} ${n === 1 ? 'entrada' : 'entradas'} (${nifs} con NIF)`,
  listaVacia: 'Non hai lista: o cruce está desactivado.',
  listaErrorArchivo: 'Non se puido ler o ficheiro.',

  visorTitulo: 'PDF asinado do edicto',
  visorAyuda: 'PDF asinado publicado polo BOE. En amarelo, as liñas co debedor ou o seu CIF/DNI/NIE.',
  visorLeyendaBase: 'Debedor ou o seu CIF/DNI/NIE',
  visorLeyendaObjetivo: (dato) => `Onde di «${dato}»`,
  visorObjetivoNoEncontrado: (dato) => `Non se atopou «${dato}» no PDF: búsqueo a man.`,
  trazaAyuda: 'Ver onde o di o PDF asinado do BOE',
  cveAyuda: 'Código de verificación electrónica do PDF asinado. Pasados 4 meses, é o que permite atopar o edicto no BOE.',
  copiarCve: 'Copiar o CVE',
  resolucion: 'Resolución',
  objeto: 'Obxecto da publicación',
  visorDescargar: 'Descargar PDF',
  visorSinMarca: 'Non se puido marcar o debedor no PDF.',
  visorError: 'Non se puido abrir o PDF.',
  pagina: 'Páxina',
  de: 'de',

  historialTitulo: 'Últimas buscas',
  historialAyuda: 'As 20 últimas buscas deste navegador. Prema unha para repetila.',
  historialVacio: 'Aínda non hai buscas.',
  borrarHistorial: 'Borrar historial',
  edictosN: (n) => `${n} ${n === 1 ? 'edicto' : 'edictos'}`,

  errorDescarga: 'Non se puido xerar a descarga.',
  avisoApoyo:
    'Ferramenta de apoio. O texto oficial é o do BOE: comprobe no edicto ou no seu PDF asinado calquera coincidencia antes de actuar.',
  pie: `Monitor BOE · Versión ${VERSION} · Deputación de Lugo · Desenvolvido con IA xerativa`,
};

export const textos = (idioma: Idioma): Textos => (idioma === 'gallego' ? gl : es);

// ── Guía de uso ──────────────────────────────────────────────────────────────
export interface SeccionGuia {
  titulo: string;
  puntos: string[];
}

const guiaEs: { recetas: SeccionGuia; secciones: SeccionGuia[]; glosario: SeccionGuia } = {
  recetas: {
    titulo: 'La consulta diaria',
    puntos: [
      'Deje «Galicia» y «Último publicado» y pulse «Buscar edictos». Después pulse «Descargar TXT».',
      'Si han pasado varios días sin consultar (por ejemplo, el lunes), elija «Desde mi última consulta».',
      'Para comprobar un caso, lea la «Información adicional» de la tarjeta y, si necesita el documento oficial, pulse «Ver PDF firmado».',
    ],
  },
  secciones: [
    {
      titulo: 'Qué hace la aplicación',
      puntos: [
        'Busca en el Tablón Edictal Judicial Único del BOE los edictos de procedimientos concursales, extrae sus datos, estructura la información y genera informes descargables en TXT, PDF, Word, Markdown, Excel y JSON.',
        'No busca sola ni avisa: cada búsqueda empieza al pulsar «Buscar edictos». Para no saltarse días, use «Desde mi última consulta».',
        'Un edicto es concursal cuando su título en el BOE dice «… en procedimiento concursal número …».',
        'No guarda edictos en ningún servidor: cada búsqueda lee el BOE en ese momento.',
      ],
    },
    {
      titulo: 'Ámbito y fechas',
      puntos: [
        'Galicia: los edictos que el BOE publica bajo las provincias de A Coruña, Lugo, Ourense y Pontevedra, sea cual sea el juzgado que los emite.',
        '«Provincia de Lugo» deja solo los publicados bajo Lugo; «Toda España» no filtra por provincia.',
        'Los edictos son libremente accesibles en el BOE durante 4 meses. Los anteriores solo se consultan con su código de verificación (CVE).',
      ],
    },
    {
      titulo: 'Qué datos se muestran',
      puntos: [
        'Deudor, CIF/DNI/NIE, Nº concurso y Fecha auto, como en el informe de siempre. Deudor y CIF/DNI/NIE se extraen del texto; el CIF/DNI/NIE solo se da si su letra o dígito de control es correcto.',
        'Si no se detectan, el TXT dice «(ver texto completo del edicto)». La «Información adicional» se muestra siempre completa: es con lo que se comprueba el caso.',
        'Resolución procesal (Auto, Providencia, Sentencia…) y objeto de la publicación edictal (Notificación, Emplazamiento…) se copian tal cual del edicto.',
        'Algunos juzgados publican el DNI con cifras tapadas (por ejemplo, 12XXXX78Z): se muestra como «parcial».',
        'Si el edicto publica un CIF/DNI/NIE cuya letra o carácter de control no corresponde al número, se muestra con un aviso y subrayado en naranja. No se corrige: el error puede estar en la letra o en el número. Compruébelo en el PDF firmado.',
        '«Ver el edicto completo» despliega los demás apartados (órgano judicial, procedimiento, resolución procesal y destinatarios) tal como los publica el BOE.',
        'Con una búsqueda de varios días, pulse un día de la barra de resultados para ver solo los edictos de ese día; «Todos» los vuelve a mostrar.',
      ],
    },
    {
      titulo: 'El TXT y las otras descargas',
      puntos: [
        'El TXT tiene el mismo formato de siempre: cabecera, un bloque «DOCUMENTO 001» por edicto y la información adicional completa.',
        'Excel y JSON añaden provincia, órgano, resolución, objeto de la publicación y coincidencias con su lista.',
        'Informe en PDF, Word o Markdown: la búsqueda, los suplementos consultados, los avisos y cada edicto con su referencia, su CVE, el enlace al PDF firmado y la información adicional.',
        'Las descargas recogen lo que se ve. Si hay un filtro (un día, un texto o solo coincidencias), el botón dice «Descargar TXT (9 de 115)» y el informe indica el filtro. «Quitar filtros» vuelve a mostrarlo todo.',
      ],
    },
    {
      titulo: 'Cruce con su lista (opcional)',
      puntos: [
        'En «Mi lista» pegue o importe CIF/DNI/NIE y nombres de su base de deudores. Vale una hoja de cálculo, un CSV o texto copiado.',
        'Las coincidencias salen primero y marcadas: por CIF/DNI/NIE (en cualquier formato), por número parcial o por nombre (sin tildes y en cualquier orden).',
        'La lista se queda en este navegador. Puede borrarla cuando quiera.',
      ],
    },
    {
      titulo: 'PDF firmado y trazabilidad',
      puntos: [
        '«Ver PDF firmado» abre el PDF firmado del edicto que publica el BOE, con las líneas del deudor o su CIF/DNI/NIE marcadas en amarillo. En una pantalla ancha ocupa la mitad derecha y los resultados siguen a la izquierda, para comparar.',
        'Pulse cualquier dato subrayado de la tarjeta (deudor, CIF/DNI/NIE, número, fecha, resolución u objeto) para ver en naranja dónde lo dice el PDF.',
        'Cada tarjeta lleva la referencia BOE-J y, cuando ya se ha leído, el CVE (código de verificación electrónica) del PDF firmado: en búsquedas de hasta 40 edictos, al terminar; en las mayores, al abrir el PDF o al generar el informe. Pasados 4 meses, el CVE es lo que permite encontrar el edicto en el BOE.',
      ],
    },
  ],
  glosario: {
    titulo: 'El Tablón Edictal Judicial Único',
    puntos: [
      'Desde el 1 de junio de 2021, las resoluciones y comunicaciones procesales que por ley debían fijarse en un tablón de anuncios o publicarse en un diario oficial se publican en el «Suplemento del Tablón Edictal Judicial Único» del BOE.',
      'Con carácter habitual, cada edición diaria del BOE incluye este suplemento, aunque algún día puede no haberlo. Tiene dos secciones: A) edictos judiciales de carácter general y B) edictos judiciales de carácter particular.',
      'Cada edicto se publica con los apartados ÓRGANO JUDICIAL, PROCEDIMIENTO, RESOLUCIÓN PROCESAL, DESTINATARIOS (no siempre) e INFORMACIÓN ADICIONAL, en PDF firmado y en HTML.',
      'Que el CIF/DNI/NIE figure, y bien escrito, depende del juzgado que emite el edicto.',
      'Fuente: BOE, «TEJU. Información y preguntas frecuentes» (boe.es/edictos_judiciales).',
    ],
  },
};

const guiaGl: typeof guiaEs = {
  recetas: {
    titulo: 'A consulta diaria',
    puntos: [
      'Deixe «Galicia» e «Último publicado» e prema «Buscar edictos». Despois prema «Descargar TXT».',
      'Se pasaron varios días sen consultar (por exemplo, o luns), escolla «Desde a miña última consulta».',
      'Para comprobar un caso, lea a «Información adicional» da tarxeta e, se precisa o documento oficial, prema «Ver PDF asinado».',
    ],
  },
  secciones: [
    {
      titulo: 'Que fai a aplicación',
      puntos: [
        'Busca no Tablón Edictal Judicial Único do BOE os edictos de procedementos concursais, extrae os seus datos, estrutura a información e xera informes descargables en TXT, PDF, Word, Markdown, Excel e JSON.',
        'Non busca soa nin avisa: cada busca comeza ao premer «Buscar edictos». Para non saltar días, use «Desde a miña última consulta».',
        'Un edicto é concursal cando o seu título no BOE di «… en procedimiento concursal número …».',
        'Non garda edictos en ningún servidor: cada busca le o BOE nese momento.',
      ],
    },
    {
      titulo: 'Ámbito e datas',
      puntos: [
        'Galicia: os edictos que o BOE publica baixo as provincias da Coruña, Lugo, Ourense e Pontevedra, sexa cal sexa o xulgado que os emite.',
        '«Provincia de Lugo» deixa só os publicados baixo Lugo; «Toda España» non filtra por provincia.',
        'Os edictos son libremente accesibles no BOE durante 4 meses. Os anteriores só se consultan co seu código de verificación (CVE).',
      ],
    },
    {
      titulo: 'Que datos se amosan',
      puntos: [
        'Debedor, CIF/DNI/NIE, Nº concurso e Data auto, como no informe de sempre. Debedor e CIF/DNI/NIE extráense do texto; o CIF/DNI/NIE só se dá se a súa letra ou díxito de control é correcto.',
        'Se non se detectan, o TXT di «(ver texto completo del edicto)». A «Información adicional» amósase sempre completa: é co que se comproba o caso.',
        'Resolución procesual (Auto, Providencia, Sentencia…) e obxecto da publicación edictal (Notificación, Emplazamiento…) cópianse tal cal do edicto.',
        'Algúns xulgados publican o DNI con cifras tapadas (por exemplo, 12XXXX78Z): amósase como «parcial».',
        'Se o edicto publica un CIF/DNI/NIE cuxa letra ou carácter de control non corresponde ao número, amósase cun aviso e subliñado en laranxa. Non se corrixe: o erro pode estar na letra ou no número. Compróbeo no PDF asinado.',
        '«Ver o edicto completo» desprega os demais apartados (órgano xudicial, procedemento, resolución procesual e destinatarios) tal como os publica o BOE.',
        'Cunha busca de varios días, prema un día da barra de resultados para ver só os edictos dese día; «Todos» vólveos amosar.',
      ],
    },
    {
      titulo: 'O TXT e as outras descargas',
      puntos: [
        'O TXT ten o mesmo formato de sempre: cabeceira, un bloque «DOCUMENTO 001» por edicto e a información adicional completa.',
        'Excel e JSON engaden provincia, órgano, resolución, obxecto da publicación e coincidencias coa súa lista.',
        'Informe en PDF, Word ou Markdown: a busca, os suplementos consultados, os avisos e cada edicto coa súa referencia, o seu CVE, a ligazón ao PDF asinado e a información adicional.',
        'As descargas recollen o que se ve. Se hai un filtro (un día, un texto ou só coincidencias), o botón di «Descargar TXT (9 de 115)» e o informe indica o filtro. «Quitar filtros» volve amosalo todo.',
      ],
    },
    {
      titulo: 'Cruce coa súa lista (opcional)',
      puntos: [
        'En «A miña lista» pegue ou importe CIF/DNI/NIE e nomes da súa base de debedores. Vale unha folla de cálculo, un CSV ou texto copiado.',
        'As coincidencias saen primeiro e marcadas: por CIF/DNI/NIE (en calquera formato), por número parcial ou por nome (sen til e en calquera orde).',
        'A lista queda neste navegador. Pode borrala cando queira.',
      ],
    },
    {
      titulo: 'PDF asinado e trazabilidade',
      puntos: [
        '«Ver PDF asinado» abre o PDF asinado do edicto que publica o BOE, coas liñas do debedor ou o seu CIF/DNI/NIE marcadas en amarelo. Nunha pantalla ancha ocupa a metade dereita e os resultados seguen á esquerda, para comparar.',
        'Prema calquera dato subliñado da tarxeta (debedor, CIF/DNI/NIE, número, data, resolución ou obxecto) para ver en laranxa onde o di o PDF.',
        'Cada tarxeta leva a referencia BOE-J e, cando xa se leu, o CVE (código de verificación electrónica) do PDF asinado: en buscas de ata 40 edictos, ao rematar; nas maiores, ao abrir o PDF ou ao xerar o informe. Pasados 4 meses, o CVE é o que permite atopar o edicto no BOE.',
      ],
    },
  ],
  glosario: {
    titulo: 'O Tablón Edictal Judicial Único',
    puntos: [
      'Desde o 1 de xuño de 2021, as resolucións e comunicacións procesuais que por lei debían fixarse nun taboleiro de anuncios ou publicarse nun diario oficial publícanse no «Suplemento del Tablón Edictal Judicial Único» do BOE.',
      'Con carácter habitual, cada edición diaria do BOE inclúe este suplemento, aínda que algún día pode non habelo. Ten dúas seccións: A) edictos judiciais de carácter xeral e B) edictos judiciais de carácter particular.',
      'Cada edicto publícase cos apartados ÓRGANO JUDICIAL, PROCEDIMIENTO, RESOLUCIÓN PROCESAL, DESTINATARIOS (non sempre) e INFORMACIÓN ADICIONAL, en PDF asinado e en HTML.',
      'Que o CIF/DNI/NIE figure, e ben escrito, depende do xulgado que emite o edicto.',
      'Fonte: BOE, «TEJU. Información y preguntas frecuentes» (boe.es/edictos_judiciales).',
    ],
  },
};

export const guia = (idioma: Idioma) => (idioma === 'gallego' ? guiaGl : guiaEs);
