// Visor del PDF firmado del edicto, con el mismo sistema que el visor de la ley de la Calculadora LCSP: pdf.js
// cargado solo al abrirlo por primera vez y marcas sobre las líneas. En pantallas anchas ocupa la mitad derecha y
// los resultados siguen a la izquierda, para comparar; en el móvil, la pantalla entera.
// Marcas: en amarillo, el deudor y su CIF/DNI/NIE; en naranja, el dato que se ha pulsado en la tarjeta.
// El PDF llega por /api/pdf porque el BOE no deja leerlo desde otra web.
import { AlertTriangle, Check, Copy, Download, ExternalLink, FileText, Loader2, X } from 'lucide-react';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fechaEs } from '../lib/boe';
import { deudoresDe } from '../lib/deudores';
import { textos, type Idioma } from '../lib/i18n';
import { lineasMarcadas, type DatosBase, type Objetivo, type TipoMarca } from '../lib/trazas';
import { cn } from '../lib/utils';
import type { Resultado } from './TarjetaEdicto';

const SEPARACION = 12;

let pdfjsCargado: Promise<typeof import('pdfjs-dist')> | null = null;
function pdfjs() {
  if (!pdfjsCargado)
    pdfjsCargado = (async () => {
      const lib = await import('pdfjs-dist');
      const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      lib.GlobalWorkerOptions.workerSrc = worker.default;
      return lib;
    })();
  return pdfjsCargado;
}

interface Marca {
  x: number;
  y: number;
  w: number;
  h: number;
  tipo: TipoMarca;
}

/** Trozos de texto de la página agrupados en líneas, y la marca de cada trozo. */
function marcasDeItems(items: Array<{ str?: string; hasEOL?: boolean }>, base: DatosBase, objetivo: Objetivo | null): Map<number, TipoMarca> {
  const lineas: number[][] = [];
  let actual: number[] = [];
  items.forEach((it, i) => {
    if (typeof it.str !== 'string') return;
    actual.push(i);
    if (it.hasEOL) {
      lineas.push(actual);
      actual = [];
    }
  });
  if (actual.length) lineas.push(actual);
  const textoLineas = lineas.map((l) => l.map((i) => items[i].str).join(''));
  const res = new Map<number, TipoMarca>();
  for (const [n, tipo] of lineasMarcadas(textoLineas, base, objetivo)) for (const i of lineas[n]) res.set(i, tipo);
  return res;
}

const PaginaPdf = memo(function PaginaPdf({
  pdf,
  numero,
  escala,
  base,
  objetivo,
  onMarcas,
}: {
  pdf: any;
  numero: number;
  escala: number;
  base: DatosBase;
  objetivo: Objetivo | null;
  onMarcas: (n: number, tipos: Set<TipoMarca>) => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [tam, setTam] = useState<[number, number] | null>(null);
  const [marcas, setMarcas] = useState<Marca[]>([]);

  // Dibujo de la página: solo cambia con la escala
  useEffect(() => {
    let cancelado = false;
    let tarea: any = null;
    (async () => {
      const p = await pdf.getPage(numero);
      if (cancelado) return;
      const vista = p.getViewport({ scale: escala });
      setTam([vista.width, vista.height]);
      const c = lienzo.current;
      if (!c) return;
      const ppp = window.devicePixelRatio || 1;
      c.width = Math.floor(vista.width * ppp);
      c.height = Math.floor(vista.height * ppp);
      tarea = p.render({ canvasContext: c.getContext('2d')!, viewport: vista, transform: ppp !== 1 ? [ppp, 0, 0, ppp, 0, 0] : undefined, canvas: c } as any);
      await tarea.promise;
    })().catch(() => {
      // Un dibujo cancelado al cerrar el visor no es un error
    });
    return () => {
      cancelado = true;
      tarea?.cancel?.();
    };
  }, [pdf, numero, escala]);

  // Marcas: cambian al pulsar otro dato, sin volver a dibujar la página
  const claveBase = [...base.deudores, ...base.nifs].join('|');
  const claveObjetivo = objetivo ? `${objetivo.campo}|${objetivo.valor}` : '';
  useEffect(() => {
    let cancelado = false;
    (async () => {
      const p = await pdf.getPage(numero);
      const vista = p.getViewport({ scale: escala });
      const contenido = await p.getTextContent();
      if (cancelado) return;
      const marcados = marcasDeItems(contenido.items as any[], base, objetivo);
      const nuevas: Marca[] = [];
      (contenido.items as any[]).forEach((it, i) => {
        const tipo = marcados.get(i);
        if (!tipo || typeof it.str !== 'string' || !it.str.trim()) return;
        const [, , , d, x, y] = it.transform;
        const h = it.height || Math.abs(d) || 10;
        const [x1, y1, x2, y2] = vista.convertToViewportRectangle([x, y - h * 0.2, x + it.width, y + h]);
        nuevas.push({ x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), tipo });
      });
      setMarcas(nuevas);
      onMarcas(numero, new Set(nuevas.map((m) => m.tipo)));
    })().catch(() => {});
    return () => {
      cancelado = true;
    };
    // base y objetivo se comparan por su contenido
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdf, numero, escala, claveBase, claveObjetivo, onMarcas]);

  return (
    <div data-pagina={numero} className="relative mx-auto bg-white shadow" style={{ width: tam?.[0], height: tam?.[1], marginBottom: SEPARACION }}>
      <canvas ref={lienzo} className="block" style={{ width: tam?.[0], height: tam?.[1] }} />
      {marcas.map((m, i) => (
        <div
          key={i}
          data-marca={m.tipo}
          className={cn(
            'absolute mix-blend-multiply rounded-sm pointer-events-none',
            m.tipo === 'objetivo' ? 'bg-orange-400/50 ring-2 ring-orange-500' : 'bg-yellow-300/45 ring-1 ring-yellow-500/60',
          )}
          style={{ left: m.x - 1, top: m.y - 1, width: m.w + 2, height: m.h + 2 }}
        />
      ))}
    </div>
  );
});

function CopiarCve({ cve, etiqueta }: { cve: string; etiqueta: string }) {
  const [hecho, setHecho] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(cve);
        setHecho(true);
        setTimeout(() => setHecho(false), 1500);
      }}
      className="p-1 rounded hover:bg-slate-100 cursor-pointer"
      aria-label={etiqueta}
      title={etiqueta}
    >
      {hecho ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-slate-500" />}
    </button>
  );
}

export function VisorEdicto({
  r,
  objetivo,
  etiquetaObjetivo,
  idioma,
  onCerrar,
  onCve,
}: {
  r: Resultado;
  objetivo: Objetivo | null;
  /** Nombre del dato pulsado («Nº concurso»), para la leyenda. */
  etiquetaObjetivo: string | null;
  idioma: Idioma;
  onCerrar: () => void;
  onCve: (id: string, cve: string) => void;
}) {
  const T = textos(idioma);
  const { indice: e, detalle: d } = r;
  const url = `/api/pdf?id=${e.id}&fecha=${e.fecha}`;
  const [pdf, setPdf] = useState<any>(null);
  const [paginas, setPaginas] = useState(0);
  const [ancho, setAncho] = useState(0);
  const [anchoPagina, setAnchoPagina] = useState(595);
  const [error, setError] = useState<string | null>(null);
  const [cve, setCve] = useState<string | null>(null);
  const [tiposPorPagina, setTiposPorPagina] = useState<Record<number, Set<TipoMarca>>>({});
  const caja = useRef<HTMLDivElement>(null);
  const saltado = useRef(false);

  const deudores = d ? deudoresDe(d) : [];
  const base: DatosBase = {
    deudores: deudores.flatMap((x) => x.nombre ?? []),
    nifs: deudores.flatMap((x) => (x.nif && x.control !== 'parcial' ? x.nif : [])),
  };
  const conBase = base.deudores.length + base.nifs.length > 0;

  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => ev.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => setAncho(el.clientWidth);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelado = false;
    let doc: any = null;
    setPdf(null);
    setError(null);
    setCve(null);
    setTiposPorPagina({});
    pdfjs()
      .then((lib) => lib.getDocument({ url }).promise)
      .then(async (p) => {
        doc = p;
        const v = (await p.getPage(1)).getViewport({ scale: 1 });
        if (cancelado) return;
        setAnchoPagina(v.width);
        setPaginas(p.numPages);
        setPdf(p);
        // El CVE va en los metadatos del PDF firmado («Subject»)
        const meta: any = await p.getMetadata().catch(() => null);
        const encontrado = /BOE-J-\d{4}-[0-9a-f]{16,64}/.exec(`${meta?.info?.Subject ?? ''} ${meta?.info?.Title ?? ''}`)?.[0];
        if (encontrado && !cancelado) {
          setCve(encontrado);
          onCve(e.id, encontrado);
        }
      })
      .catch((err) => !cancelado && setError(err instanceof Error ? err.message : String(err)));
    return () => {
      cancelado = true;
      doc?.destroy?.();
    };
    // onCve no cambia el PDF que se carga
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  // Al abrir o al pulsar otro dato, se salta a la primera marca (la naranja, si la hay)
  const claveObjetivo = objetivo ? `${objetivo.campo}|${objetivo.valor}` : '';
  useEffect(() => {
    saltado.current = false;
    setTiposPorPagina({});
  }, [claveObjetivo, url]);

  const onMarcas = useRef((n: number, tipos: Set<TipoMarca>) => setTiposPorPagina((s) => ({ ...s, [n]: tipos }))).current;

  const dibujadas = Object.keys(tiposPorPagina).length;
  const hayObjetivo = Object.values(tiposPorPagina).some((s) => s.has('objetivo'));
  const hayBase = Object.values(tiposPorPagina).some((s) => s.has('base'));
  const completas = pdf && dibujadas >= paginas;

  useEffect(() => {
    if (saltado.current || !completas) return;
    const tipo = objetivo && hayObjetivo ? 'objetivo' : hayBase ? 'base' : null;
    if (!tipo) return;
    saltado.current = true;
    setTimeout(() => caja.current?.querySelector<HTMLElement>(`[data-marca="${tipo}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  }, [completas, hayObjetivo, hayBase, objetivo]);

  const escala = ancho ? Math.max(0.4, (ancho - 32) / anchoPagina) : 1;

  return (
    <aside className="fixed top-0 right-0 z-40 h-full w-full lg:w-[50vw] bg-slate-100 border-l border-slate-300 shadow-2xl flex flex-col" aria-label={T.visorTitulo}>
      <div className="bg-white border-b border-slate-200 px-4 py-3 space-y-2">
        <div className="flex items-start gap-2">
          <FileText className="w-4 h-4 text-[#da291c] shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-slate-800 line-clamp-2">{e.titulo}</p>
            <p className="text-[11px] text-slate-500">
              {T.visorTitulo} · BOE {fechaEs(e.fecha)} · {e.id}
            </p>
            {cve && (
              <p className="text-[11px] text-slate-500 flex items-center gap-1 min-w-0" title={T.cveAyuda}>
                <span className="font-semibold">CVE</span>
                <span className="font-mono truncate">{cve}</span>
                <CopiarCve cve={cve} etiqueta={T.copiarCve} />
              </p>
            )}
          </div>
          <a href={url} download={`${e.id}.pdf`} className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold text-slate-600 hover:bg-slate-100 shrink-0" title={T.visorDescargar}>
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PDF</span>
          </a>
          <a href={e.urlPdf} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold text-slate-600 hover:bg-slate-100 shrink-0">
            BOE
            <ExternalLink className="w-3 h-3" />
          </a>
          <button type="button" onClick={onCerrar} className="p-1.5 rounded-md hover:bg-slate-100 cursor-pointer" aria-label={T.cerrar}>
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        {/* Leyenda de las marcas */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
          {conBase && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-yellow-300/70 ring-1 ring-yellow-500/60" aria-hidden />
              {deudores.length > 1 ? T.visorLeyendaBaseVarios : T.visorLeyendaBase}
            </span>
          )}
          {objetivo && etiquetaObjetivo && (
            <span className="flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-sm bg-orange-400/70 ring-2 ring-orange-500" aria-hidden />
              {T.visorLeyendaObjetivo(`${etiquetaObjetivo}: ${objetivo.valor}`)}
            </span>
          )}
          <span className="flex items-center gap-1.5 text-slate-500 ml-auto">
            {!pdf && !error && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
            {pdf && `${paginas} ${paginas === 1 ? T.pagina.toLowerCase() : `${T.pagina.toLowerCase()}s`}`}
          </span>
        </div>
        {completas && objetivo && !hayObjetivo && <p className="text-xs text-orange-700">{T.visorObjetivoNoEncontrado(objetivo.valor)}</p>}
        {completas && !objetivo && !hayBase && conBase && <p className="text-xs text-orange-700">{T.visorSinMarca}</p>}
      </div>

      <div ref={caja} className="relative flex-1 overflow-auto p-4">
        {pdf &&
          ancho > 0 &&
          Array.from({ length: paginas }, (_, i) => <PaginaPdf key={i} pdf={pdf} numero={i + 1} escala={escala} base={base} objetivo={objetivo} onMarcas={onMarcas} />)}
        {error && (
          <p className="flex items-start gap-2 text-sm text-red-700 bg-white border border-red-200 rounded-lg p-3">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {T.visorError}{' '}
              <a href={e.urlPdf} target="_blank" rel="noreferrer" className="underline">
                {T.verBoe}
              </a>
            </span>
          </p>
        )}
      </div>
    </aside>
  );
}
