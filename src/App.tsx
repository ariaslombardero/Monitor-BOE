// Monitor BOE · Edictos concursales. La identidad (logotipo, colores, pie) está en ./marca.
// Misma estructura visual que la Calculadora LCSP: cabecera fija con logotipo, guía, historial e idioma; tarjeta de
// bienvenida; tarjeta «Qué buscar» y, debajo, los resultados según llegan, con la barra de descarga fija arriba.
import { AlertTriangle, CheckCircle2, FileDown, HelpCircle, History, Inbox, Info, Loader2, RotateCcw, Search, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BuscarEdictos } from './components/BuscarEdictos';
import { GuiaUso } from './components/GuiaUso';
import { HistorialConsultas } from './components/HistorialConsultas';
import { ListaVigilancia } from './components/ListaVigilancia';
import { MenuDescargar } from './components/MenuDescargar';
import { Paginacion } from './components/Paginacion';
import { claseCampo } from './components/Segmentado';
import { LeyendaDatos, TarjetaEdicto, type Resultado } from './components/TarjetaEdicto';
import { VisorEdicto } from './components/VisorEdicto';
import { fechaEs, hoy, type DetalleEdicto, type EdictoIndice, type Fecha, type IndiceDia } from './lib/boe';
import { formatoSospechoso } from './lib/apartados';
import { hayQueLeer, sinNumeroCompleto } from './lib/avisos';
import { deudoresDe } from './lib/deudores';
import { buscar, type PeticionBusqueda } from './lib/busqueda';
import { excelBlob, jsonTexto } from './lib/excel';
import { anotarVistos, borrarHistorial, cargarHistorial, cargarPreferencias, cargarVistos, guardarEnHistorial, guardarPreferencias, peticionDe, type EntradaHistorial } from './lib/historial';
import { textos, type Idioma } from './lib/i18n';
import { MARCA } from './marca';
import { Pie } from './marca/Pie';
import { paginar, POR_PAGINA } from './lib/paginar';
import { coincideFiltro } from './lib/resaltar';
import { informeMarkdown, informeMarkdownDescarga, tituloInforme, type DatosInforme } from './lib/informe';
import { generarTxt, nombreTxt } from './lib/txt';
import { cn } from './lib/utils';
import type { CampoTraza, Objetivo } from './lib/trazas';
import { cargarLista, cruzar, guardarLista, prepararLista, type Vigilado } from './lib/vigilancia';

interface Fila {
  indice: EdictoIndice;
  detalle: DetalleEdicto | null;
  error?: string;
  nuevo: boolean;
}

interface Busqueda {
  peticion: PeticionBusqueda;
  dias: Fecha[];
  /** El último suplemento no tenía edictos del ámbito y se ha ido hacia atrás hasta encontrarlos. */
  retrocedido: boolean;
  indices: Record<Fecha, IndiceDia>;
  filas: Record<string, Fila>;
  orden: string[];
  inicio: number;
  fin: number | null;
  extraccion: Date | null;
  cancelada: boolean;
}

function descargar(contenido: Blob | string, nombre: string, tipo = 'text/plain;charset=utf-8') {
  const blob = typeof contenido === 'string' ? new Blob([contenido], { type: tipo }) : contenido;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Los navegadores no siempre traen los nombres en gallego: se ponen aquí
const DIAS = { castellano: ['dom.', 'lun.', 'mar.', 'mié.', 'jue.', 'vie.', 'sáb.'], gallego: ['dom.', 'luns', 'mar.', 'mér.', 'xov.', 'ven.', 'sáb.'] };
/** Edictos como mucho para leer sus CVE sin que se pida: un día de Galicia suele tener entre 2 y 20. */
const MAX_CVE_AUTOMATICO = 40;
const diaSemana = (f: Fecha, idioma: Idioma) => DIAS[idioma][new Date(`${f}T12:00:00Z`).getUTCDay()];

export default function App() {
  const preferencias = useMemo(cargarPreferencias, []);
  const [idioma, setIdioma] = useState<Idioma>(preferencias.idioma ?? 'gallego');
  const T = textos(idioma);
  const [peticion, setPeticion] = useState<PeticionBusqueda>({ ambito: preferencias.ambito ?? 'galicia', modo: 'ultimo' });
  const [busqueda, setBusqueda] = useState<Busqueda | null>(null);
  const [buscando, setBuscando] = useState(false);
  const control = useRef<AbortController | null>(null);
  const [lista, setLista] = useState<Vigilado[]>(cargarLista);
  const [filtro, setFiltro] = useState('');
  const [soloCoincidencias, setSoloCoincidencias] = useState(false);
  const [soloDudas, setSoloDudas] = useState(false);
  /** Día elegido en las chips de días; null = todos. */
  const [dia, setDia] = useState<Fecha | null>(null);
  /** Edicto abierto en el visor y dato pulsado en su tarjeta. */
  const [visorId, setVisorId] = useState<string | null>(null);
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null);
  /** Al abrir o cerrar el visor, las fichas cambian de ancho y de alto: se guarda dónde estaba la que se miraba. */
  const ancla = useRef<{ el: HTMLElement; y: number } | null>(null);
  const barra = useRef<HTMLDivElement>(null);
  /** Con el PDF al lado, la mitad izquierda se desplaza sola, con su propia barra; si no, se desplaza la ventana. */
  const panel = useRef<HTMLDivElement>(null);
  const desplazable = () => (panel.current && getComputedStyle(panel.current).overflowY === 'auto' ? panel.current : window);
  const [pagina, setPagina] = useState(1);
  const tarjetas = useRef<HTMLDivElement>(null);
  /** Se ha cambiado de página: hay que volver al principio de la lista. */
  const alPrincipio = useRef(false);
  const recordarPosicion = useCallback((id: string | null) => {
    const fichas = [...document.querySelectorAll<HTMLElement>('[data-edicto]')];
    const seVe = (f: HTMLElement) => f.getBoundingClientRect().bottom > 200 && f.getBoundingClientRect().top < window.innerHeight;
    const ficha = fichas.find((f) => f.dataset.edicto === id && seVe(f)) ?? fichas.find(seVe);
    if (!ficha) return;
    // Mejor el botón pulsado que la ficha entera: así no se mueve bajo el ratón
    const foco = document.activeElement;
    const el = foco instanceof HTMLElement && ficha.contains(foco) && foco.getBoundingClientRect().bottom > 0 && foco.getBoundingClientRect().top < window.innerHeight ? foco : ficha;
    ancla.current = { el, y: el.getBoundingClientRect().top };
  }, []);
  const abrirVisor = useCallback((r: Resultado, o: Objetivo | null = null) => {
    recordarPosicion(r.indice.id);
    setVisorId(r.indice.id);
    setObjetivo(o);
  }, [recordarPosicion]);
  const cerrarVisor = useCallback(() => {
    recordarPosicion(visorId);
    setVisorId(null);
  }, [recordarPosicion, visorId]);
  /** CVE de cada edicto, cuando ya se conoce (del visor o de /api/cve). */
  const [cves, setCves] = useState<Record<string, string>>({});
  const anotarCve = useCallback((id: string, cve: string) => setCves((c) => (c[id] === cve ? c : { ...c, [id]: cve })), []);
  const [verGuia, setVerGuia] = useState(false);
  const [verLista, setVerLista] = useState(false);
  const [verHistorial, setVerHistorial] = useState(false);
  const [historial, setHistorial] = useState<EntradaHistorial[]>(cargarHistorial);
  const [error, setError] = useState<string | null>(null);
  const cabecera = useRef<HTMLElement>(null);
  const [altoCabecera, setAltoCabecera] = useState(80);

  useEffect(() => {
    document.documentElement.lang = idioma === 'gallego' ? 'gl' : 'es';
    document.title = `${T.titulo} — ${MARCA.tituloPestana[idioma]}`;
    guardarPreferencias({ idioma });
  }, [idioma, T.titulo]);
  useEffect(() => guardarPreferencias({ ambito: peticion.ambito }), [peticion.ambito]);

  useLayoutEffect(() => {
    const el = cabecera.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAltoCabecera(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const listaPreparada = useMemo(() => prepararLista(lista), [lista]);

  /**
   * Resultados en el orden del BOE, con sus coincidencias. Cada resultado conserva el mismo objeto mientras su fila
   * no cambie, para que las tarjetas ya pintadas no se vuelvan a pintar cuando llega otro edicto.
   */
  const resultadosRef = useRef<Resultado[]>([]);
  const cache = useRef(new Map<string, { fila: Fila; lista: unknown; r: Resultado }>());
  const resultados: Resultado[] = useMemo(() => {
    if (!busqueda) return [];
    const nueva = new Map<string, { fila: Fila; lista: unknown; r: Resultado }>();
    const res = busqueda.orden
      .map((id) => busqueda.filas[id])
      .filter(Boolean)
      .map((f) => {
        const previo = cache.current.get(f.indice.id);
        const r = previo && previo.fila === f && previo.lista === listaPreparada ? previo.r : { ...f, coincidencias: f.detalle && lista.length ? cruzar(f.detalle, listaPreparada) : [] };
        nueva.set(f.indice.id, { fila: f, lista: listaPreparada, r });
        return r;
      });
    cache.current = nueva;
    return res;
  }, [busqueda, lista.length, listaPreparada]);

  resultadosRef.current = resultados;
  const numLeer = resultados.filter((r) => (r.detalle || !buscando) && hayQueLeer(r.detalle, T)).length;
  const numSinNumero = resultados.filter((r) => sinNumeroCompleto(r.detalle)).length;
  const numCoincidencias = resultados.filter((r) => r.coincidencias.length).length;
  const visor = visorId ? (resultados.find((r) => r.indice.id === visorId) ?? null) : null;
  const visorAbierto = !!visor;
  /** Alto que tapan la cabecera y la barra de resultados, si están fijas. */
  const altoFijo = () => (cabecera.current?.offsetHeight ?? 0) + (barra.current && getComputedStyle(barra.current).position === 'sticky' ? barra.current.offsetHeight : 0);
  useLayoutEffect(() => {
    if (alPrincipio.current && tarjetas.current) {
      alPrincipio.current = false;
      ancla.current = null;
      desplazable().scrollBy({ top: tarjetas.current.getBoundingClientRect().top - altoFijo() - 8, behavior: 'instant' });
      // El teclado y los lectores de pantalla siguen desde el primer edicto, no desde el final de la lista
      if (tarjetas.current.contains(document.activeElement)) tarjetas.current.focus({ preventScroll: true });
      return;
    }
    const a = ancla.current;
    ancla.current = null;
    if (!a?.el.isConnected) return;
    const colocar = () => {
      const y = a.el.getBoundingClientRect().top;
      // Si lo que se pulsó era un dato, que quede entero entre la barra fija, que al estrecharse ocupa más, y el borde de abajo
      const fija = altoFijo() + 32;
      const destino = a.el.tagName === 'ARTICLE' ? a.y : Math.max(fija, Math.min(a.y, window.innerHeight - a.el.offsetHeight - 24));
      if (Math.abs(y - destino) >= 1) desplazable().scrollBy({ top: y - destino, behavior: 'instant' });
    };
    colocar();
    // Al cambiar de ancho, las fichas de encima vuelven a medir cuánto texto cabe y cambian de alto: se recoloca
    let quedan = 6;
    let cuadro = requestAnimationFrame(function otra() {
      colocar();
      if (--quedan) cuadro = requestAnimationFrame(otra);
    });
    const parar = () => cancelAnimationFrame(cuadro);
    for (const t of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(t, parar, { once: true, passive: true });
    return () => {
      parar();
      for (const t of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.removeEventListener(t, parar);
    };
  }, [visorAbierto, pagina]);
  const etiquetaCampo = (campo: CampoTraza): string =>
    ({ deudor: T.deudor, nif: T.nif, numero: T.numero, fecha: T.fechaDe(visor?.detalle?.tipoResolucion ?? null), resolucion: T.resolucion, objeto: T.objeto })[campo];
  const visibles = useMemo(() => {
    const v = resultados.filter(
      (r) =>
        (!soloCoincidencias || r.coincidencias.length > 0) &&
        (!soloDudas || hayQueLeer(r.detalle, T)) &&
        (!dia || r.indice.fecha === dia) &&
        coincideFiltro([r.indice.titulo, r.indice.id, ...(r.detalle ? deudoresDe(r.detalle).flatMap((x) => [x.nombre, x.nif]) : []), r.detalle?.informacion_adicional, r.detalle?.destinatarios], filtro),
    );
    // Las coincidencias con la lista, primero
    return [...v.filter((r) => r.coincidencias.length), ...v.filter((r) => !r.coincidencias.length)];
  }, [resultados, soloCoincidencias, soloDudas, filtro, dia, T]);
  const hayFiltro = visibles.length !== resultados.length;
  const pag = paginar(visibles.length, pagina);
  const enPagina = visibles.slice((pag.actual - 1) * POR_PAGINA, pag.actual * POR_PAGINA);
  useEffect(() => setPagina(1), [filtro, soloCoincidencias, soloDudas, dia]);
  const irAPagina = (n: number) => {
    alPrincipio.current = true;
    setPagina(n);
    // El PDF abierto es de una ficha que deja de verse: se cierra para no leerlo junto a las de otros deudores
    setVisorId(null);
  };
  const quitarFiltros = () => {
    setFiltro('');
    setSoloCoincidencias(false);
    setSoloDudas(false);
    setDia(null);
  };

  const lanzar = useCallback(
    (p: PeticionBusqueda) => {
      control.current?.abort();
      const c = new AbortController();
      control.current = c;
      const vistos = cargarVistos();
      const hayVistos = Object.keys(vistos).length > 0;
      const inicial: Busqueda = { peticion: p, dias: [], retrocedido: false, indices: {}, filas: {}, orden: [], inicio: performance.now(), fin: null, extraccion: null, cancelada: false };
      setBusqueda(inicial);
      setBuscando(true);
      setError(null);
      setFiltro('');
      setSoloCoincidencias(false);
      setSoloDudas(false);
      setDia(null);
      setPagina(1);
      setVisorId(null);
      setCves({});
      // Los índices llegan en cualquier orden: el orden final es el de los días y, dentro de cada día, el del BOE
      const porDia: Record<Fecha, string[]> = {};
      let dias: Fecha[] = [];
      const ordenar = () => dias.flatMap((d) => porDia[d] ?? []);
      // Los detalles se pintan en tandas (cada 100 ms), no uno a uno: con cientos de edictos va mucho más rápido
      let tanda: Record<string, { detalle: DetalleEdicto | null; error?: string }> = {};
      let programada: ReturnType<typeof setTimeout> | null = null;
      const volcar = () => {
        programada = null;
        const t = tanda;
        tanda = {};
        if (!Object.keys(t).length) return;
        setBusqueda((b) => {
          if (!b || b.inicio !== inicial.inicio) return b;
          const filas = { ...b.filas };
          for (const [id, x] of Object.entries(t)) if (filas[id]) filas[id] = { ...filas[id], detalle: x.detalle, error: x.error };
          return { ...b, filas };
        });
      };

      buscar(
        p,
        {
          onDias: (d, retrocedido) => {
            dias = d;
            setBusqueda((b) => (b && b.inicio === inicial.inicio ? { ...b, dias: d, retrocedido } : b));
          },
          onIndice: (dia, delAmbito) => {
            porDia[dia.fecha] = delAmbito.map((e) => e.id);
            setBusqueda((b) => {
              if (!b || b.inicio !== inicial.inicio) return b;
              const filas = { ...b.filas };
              for (const e of delAmbito) filas[e.id] = { indice: e, detalle: null, nuevo: hayVistos && !(e.id in vistos) };
              return { ...b, indices: { ...b.indices, [dia.fecha]: dia }, filas, orden: ordenar() };
            });
          },
          onDetalle: (id, detalle, err) => {
            tanda[id] = { detalle, error: err };
            programada ??= setTimeout(volcar, 100);
          },
          onDescartado: (id) => {
            for (const d of dias) porDia[d] = (porDia[d] ?? []).filter((x) => x !== id);
            setBusqueda((b) => {
              if (!b || b.inicio !== inicial.inicio) return b;
              const filas = { ...b.filas };
              delete filas[id];
              return { ...b, filas, orden: ordenar() };
            });
          },
        },
        c.signal,
      )
        .catch((e) => !c.signal.aborted && setError(e instanceof Error ? e.message : String(e)))
        .finally(() => {
          if (programada) clearTimeout(programada);
          volcar();
          if (control.current !== c) return;
          control.current = null;
          setBuscando(false);
          setBusqueda((b) => {
            if (!b || b.inicio !== inicial.inicio) return b;
            const fin = { ...b, fin: performance.now(), extraccion: new Date(), cancelada: c.signal.aborted };
            if (!c.signal.aborted && b.dias.length) {
              const filas = Object.values(b.filas);
              anotarVistos(filas.map((f) => f.indice), hoy());
              const lp = prepararLista(cargarLista());
              setHistorial(
                guardarEnHistorial({
                  ambito: p.ambito,
                  desde: b.dias[0],
                  hasta: b.dias[b.dias.length - 1],
                  total: filas.length,
                  coincidencias: lp.lista.length ? filas.filter((f) => f.detalle && cruzar(f.detalle, lp).length).length : 0,
                }),
              );
            }
            return fin;
          });
        });
      requestAnimationFrame(() => document.getElementById('resultados')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    },
    [],
  );

  const cancelar = () => control.current?.abort();
  /** Vacía la pantalla y vuelve arriba, con «Último publicado» y el mismo ámbito. La anterior queda en el Historial. */
  const nuevaBusqueda = () => {
    const c = control.current;
    control.current = null;
    c?.abort();
    setBuscando(false);
    setBusqueda(null);
    setError(null);
    quitarFiltros();
    setPagina(1);
    setVisorId(null);
    setCves({});
    setPeticion((p) => ({ ambito: p.ambito, modo: 'ultimo' }));
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.getElementById('que-buscar')?.focus({ preventScroll: true });
  };

  // CVE: si la búsqueda tiene pocos edictos (lo normal en Galicia o Lugo) se lee al terminar; si no, solo al abrir el
  // visor o al exportar, para no descargar cientos de PDF
  const cvesRef = useRef(cves);
  cvesRef.current = cves;
  const pedirCves = useCallback(async (filas: Resultado[], signal?: AbortSignal): Promise<Record<string, string>> => {
    const faltan = filas.filter((r) => !cvesRef.current[r.indice.id]);
    const nuevos: Record<string, string> = {};
    let i = 0;
    const trabajar = async () => {
      while (i < faltan.length && !signal?.aborted) {
        const r = faltan[i++];
        try {
          const res = await fetch(`/api/cve?id=${r.indice.id}&fecha=${r.indice.fecha}`, { signal });
          const j = res.ok ? await res.json() : null;
          if (j?.cve) {
            nuevos[r.indice.id] = j.cve;
            anotarCve(r.indice.id, j.cve);
          }
        } catch {
          // Sin CVE: el informe lo dirá
        }
      }
    };
    await Promise.all(Array.from({ length: 8 }, trabajar));
    return { ...cvesRef.current, ...nuevos };
  }, [anotarCve]);
  useEffect(() => {
    if (buscando || !busqueda?.fin || busqueda.cancelada) return;
    const conDetalle = resultadosRef.current.filter((r) => r.detalle);
    if (!conDetalle.length || conDetalle.length > MAX_CVE_AUTOMATICO) return;
    const c = new AbortController();
    pedirCves(conDetalle, c.signal);
    return () => c.abort();
  }, [buscando, busqueda?.fin, busqueda?.cancelada, pedirCves]);


  // ── Descargas ──────────────────────────────────────────────────────────────
  // Las descargas llevan lo que se ve (si hay filtros, solo eso), siempre en el orden del BOE, como el TXT de siempre
  const aDescargar = useMemo(() => {
    const ver = new Set(visibles);
    return resultados.filter((r) => ver.has(r));
  }, [resultados, visibles]);
  /** Lo que una descarga debe decir si no lleva todo: filtro, días sin leer o búsqueda cancelada. */
  const contexto = () => ({ total: resultados.length, dias: diasLeidos, cancelada: busqueda?.cancelada });
  const txt = () =>
    busqueda
      ? generarTxt(
          aDescargar.map((r) => ({ indice: r.indice, detalle: r.detalle })),
          {
            extraccion: busqueda.extraccion ?? new Date(),
            desde: dia ?? busqueda.dias[0] ?? null,
            hasta: dia ?? busqueda.dias[busqueda.dias.length - 1] ?? null,
            ms: (busqueda.fin ?? performance.now()) - busqueda.inicio,
            ...contexto(),
          },
        )
      : '';
  const nombreBase = () => nombreTxt(busqueda?.extraccion ?? new Date()).replace(/\.txt$/, '');
  /** Datos del informe (PDF, Word, Markdown): lo que se ve, con los CVE que falten leídos antes. */
  const datosInforme = async (): Promise<DatosInforme | null> => {
    if (!busqueda) return null;
    if (aDescargar.length > 60 && !window.confirm(T.informeLargo(aDescargar.length))) return null;
    const cvesActuales = await pedirCves(aDescargar);
    return {
      idioma,
      ambito: T.ambitos[busqueda.peticion.ambito],
      dias: diasLeidos,
      filas: aDescargar,
      total: resultados.length,
      porDia: Object.fromEntries(diasLeidos.map((x) => [x.fecha, resultados.filter((r) => r.indice.fecha === x.fecha).length])),
      totalEspana: totalEspaña,
      filtro: hayFiltro ? { dia, texto: filtro.trim(), soloCoincidencias, soloDudas } : null,
      extraccion: busqueda.extraccion ?? new Date(),
      cancelada: busqueda.cancelada,
      cves: cvesActuales,
    };
  };
  const onErrorDescarga = (e: unknown) => setError(`${T.errorDescarga} ${e instanceof Error ? e.message : ''}`.trim());

  // ── Resumen ────────────────────────────────────────────────────────────────
  const totalEspaña = busqueda ? Object.values(busqueda.indices).reduce((s, d) => s + d.edictos.length, 0) : 0;
  const leidos = resultados.filter((r) => r.detalle || r.error).length;
  const conError = resultados.filter((r) => r.error).length;
  const segundos = busqueda?.fin ? ((busqueda.fin - busqueda.inicio) / 1000).toFixed(1).replace('.', ',') : null;
  const diasLeidos = busqueda ? busqueda.dias.map((d) => busqueda.indices[d]).filter(Boolean) : [];
  const todosSinSuplemento = diasLeidos.length > 0 && diasLeidos.every((d) => d.estado !== 'ok');

  /** Día con edictos que se muestra en lugar del último suplemento, que no los tenía. */
  const fechaCompleta = (f: Fecha) => `${diaSemana(f, idioma)} ${fechaEs(f)}`;
  const ultimoDia = diasLeidos[diasLeidos.length - 1]?.fecha;
  const diaMostrado = busqueda?.retrocedido ? resultados.reduce<Fecha | null>((m, r) => (!m || r.indice.fecha > m ? r.indice.fecha : m), null) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Con el visor abierto, la app ocupa la mitad izquierda: todo se adapta al ancho que le queda (consultas de
          contenedor), no al de la ventana */}
      <div ref={panel} className={cn('@container relative', visor && 'lg:w-[50vw] lg:h-screen lg:overflow-y-auto')}>
      {/* Cabecera */}
      <header ref={cabecera} className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 @min-[40rem]:px-6 @min-[64rem]:px-8 py-3 @min-[64rem]:h-20 flex flex-col @min-[64rem]:flex-row items-center justify-between gap-3 @min-[64rem]:gap-6">
          <div className="flex items-center gap-3 @min-[40rem]:gap-6 w-full @min-[64rem]:w-auto min-w-0">
            <a href={MARCA.enlace} target="_blank" rel="noreferrer" className="shrink-0" aria-label={MARCA.nombre}>
              <img src={MARCA.logo} alt={MARCA.logoAlt} className={cn('w-auto', MARCA.logoClase)} />
            </a>
            <div className="border-l border-slate-200 pl-2 @min-[40rem]:pl-6 min-w-0">
              <h1 className="font-bold text-[11px] @min-[40rem]:text-lg leading-tight text-slate-900 @min-[40rem]:truncate">{T.titulo}</h1>
              <p className="text-[8px] @min-[40rem]:text-xs text-slate-500 font-medium @min-[40rem]:truncate">{T.subtitulo}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full @min-[64rem]:w-auto justify-end">
            <button type="button" onClick={() => setVerLista(true)} aria-label={T.miLista} className="flex items-center gap-1.5 px-2 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer text-xs font-semibold shrink-0">
              <UserCheck className="w-4 h-4" />
              <span className="hidden @min-[40rem]:inline">{T.miLista}</span>
              {lista.length > 0 && <span className="ml-0.5 px-1.5 rounded-full bg-slate-200 text-[10px] text-slate-700">{lista.length}</span>}
            </button>
            <button type="button" onClick={() => setVerHistorial(true)} aria-label={T.historial} className="flex items-center gap-1.5 px-2 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer text-xs font-semibold shrink-0">
              <History className="w-4 h-4" />
              <span className="hidden @min-[40rem]:inline">{T.historial}</span>
              {historial.length > 0 && <span className="ml-0.5 px-1.5 rounded-full bg-slate-200 text-[10px] text-slate-700">{historial.length}</span>}
            </button>
            <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 w-full @min-[40rem]:w-auto" role="radiogroup" aria-label={T.idiomaAria}>
              {(
                [
                  ['gallego', 'Galego'],
                  ['castellano', 'Castellano'],
                ] as const
              ).map(([id, texto]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={idioma === id}
                  onClick={() => setIdioma(id)}
                  className={`flex-1 @min-[40rem]:flex-none px-3 py-1.5 text-xs @min-[40rem]:text-sm font-medium rounded-md transition-all cursor-pointer ${idioma === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  {texto}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 @min-[40rem]:px-6 @min-[64rem]:px-8 py-8">
        {/* Bienvenida */}
        <div className="mb-8 flex flex-col @min-[48rem]:flex-row items-start @min-[48rem]:items-center justify-between gap-6 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="bg-marca-suave p-2 rounded-lg shrink-0">
              <HelpCircle className="w-6 h-6 text-marca" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">{T.bienvenidaTitulo}</h2>
              <p className="text-sm text-slate-600 mt-1 max-w-3xl">{T.bienvenidaTexto}</p>
            </div>
          </div>
          <button type="button" onClick={() => setVerGuia(true)} className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all shadow-sm cursor-pointer shrink-0">
            <HelpCircle className="w-4 h-4" />
            {T.guia}
          </button>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700" role="alert">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        <div className="space-y-4">
          <BuscarEdictos peticion={peticion} onCambiar={setPeticion} onBuscar={() => lanzar(peticion)} onCancelar={cancelar} buscando={buscando} idioma={idioma} />

          {/* Resultados */}
          <section id="resultados" className="scroll-mt-24" aria-live="polite">
            {!busqueda ? (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 py-12 text-center">
                <Search className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-700 mt-3">{T.vacioTitulo}</p>
                <p className="text-sm text-slate-500 mt-1">{T.vacioTexto}</p>
              </div>
            ) : (
              <>
                {/* Resumen y barra de descarga, fijos bajo la cabecera */}
                <div ref={barra} className="@min-[40rem]:sticky z-20 @min-[40rem]:pt-2 pb-3 @min-[40rem]:bg-slate-50/95 @min-[40rem]:backdrop-blur" style={{ top: altoCabecera }}>
                  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3 @min-[40rem]:p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <div className="flex-1 min-w-[14rem]">
                        <p className="font-semibold text-slate-900">
                          {buscando ? <Loader2 className="inline w-4 h-4 mr-2 -mt-0.5 animate-spin text-marca" /> : <CheckCircle2 className="inline w-4 h-4 mr-2 -mt-0.5 text-emerald-600" />}
                          {!buscando && todosSinSuplemento
                            ? T.sinSuplementoResumen
                            : busqueda.orden.length || !buscando
                              ? T.encontrados(resultados.length, T.ambitos[busqueda.peticion.ambito], totalEspaña)
                              : T.buscando}
                          {segundos && <span className="ml-2 text-sm font-normal text-slate-500 whitespace-nowrap">{T.tiempo(segundos)}</span>}
                        </p>
                        {diaMostrado && diaMostrado !== ultimoDia && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-700 bg-slate-100 border border-slate-200 rounded-md px-2 py-1.5">
                            <Info className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden />
                            {T.retrocedidoAviso(fechaCompleta(ultimoDia), T.ambitos[busqueda.peticion.ambito], fechaCompleta(diaMostrado))}
                          </p>
                        )}
                        {busqueda.cancelada && leidos < resultados.length && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1.5" role="alert">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                            {T.canceladaAviso(leidos, resultados.length)}
                          </p>
                        )}
                        {!buscando && formatoSospechoso(resultados.flatMap((r) => r.detalle ?? [])) && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-red-800 bg-red-50 border border-red-300 rounded-md px-2.5 py-2" role="alert" data-formato>
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
                            {T.formatoSospechoso}
                          </p>
                        )}
                        {!buscando && conError > 0 && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1.5" role="alert">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                            {T.erroresAviso(conError)}
                          </p>
                        )}
                        {resultados.length > 0 && buscando && (
                          <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-600">
                            <div className="h-1.5 w-40 bg-slate-200 rounded-full overflow-hidden">
                              <div className="h-full bg-marca transition-all" style={{ width: `${(leidos / resultados.length) * 100}%` }} />
                            </div>
                            {T.leidos(leidos, resultados.length)}
                          </div>
                        )}
                        {numLeer > 0 && !buscando && (
                          <p className="mt-1 text-sm font-semibold flex items-start gap-1.5 text-[#9a3412]" data-hay-que-leer>
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
                            {T.conDudas(numLeer)}
                          </p>
                        )}
                        {numSinNumero > 0 && !buscando && (
                          <p className="mt-1 text-sm flex items-start gap-1.5 text-[#9a3412]" data-con-sin-numero>
                            <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
                            {T.conSinNumero(numSinNumero)}
                          </p>
                        )}
                        {lista.length > 0 && !buscando && resultados.length > 0 && (
                          <p className={cn('mt-1 text-sm font-semibold flex items-center gap-1.5', numCoincidencias ? 'text-marca' : 'text-slate-500')}>
                            <UserCheck className="w-4 h-4" />
                            {numCoincidencias ? T.coincidencias(numCoincidencias) : T.sinCoincidencias}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {!buscando && (
                          <button
                            type="button"
                            onClick={nuevaBusqueda}
                            title={busqueda.cancelada ? T.nuevaBusquedaAyudaCancelada : T.nuevaBusquedaAyuda}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <RotateCcw className="w-4 h-4" aria-hidden />
                            {T.nuevaBusqueda}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => descargar(txt(), nombreTxt(busqueda.extraccion ?? new Date()))}
                          disabled={buscando || aDescargar.length === 0}
                          title={hayFiltro ? T.descargarTxtFiltradoAyuda : T.descargarTxtAyuda}
                          className="flex items-center gap-2 px-4 py-2 bg-marca text-white rounded-xl text-sm font-bold hover:bg-marca-hover transition-colors shadow-sm cursor-pointer disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                        >
                          <FileDown className="w-4 h-4" />
                          {hayFiltro ? T.descargarTxtFiltrado(aDescargar.length, resultados.length) : T.descargarTxt}
                        </button>
                        {!buscando && resultados.length > 0 && (
                          <MenuDescargar
                            etiqueta={T.otrosFormatos}
                            onError={onErrorDescarga}
                            opciones={[
                              {
                                id: 'pdf',
                                etiqueta: T.pdf,
                                para: T.pdfPara,
                                accion: async () => {
                                  const datos = await datosInforme();
                                  if (!datos) return;
                                  const { exportToPdf } = await import('./lib/pdfExporter');
                                  descargar(await exportToPdf(informeMarkdown(datos), { titulo: tituloInforme(datos), idioma }), `${nombreBase()}.pdf`);
                                },
                              },
                              {
                                id: 'word',
                                etiqueta: T.word,
                                para: T.wordPara,
                                accion: async () => {
                                  const datos = await datosInforme();
                                  if (!datos) return;
                                  const { exportToDocx } = await import('./lib/docxExporter');
                                  descargar(await exportToDocx(informeMarkdown(datos), { titulo: tituloInforme(datos), idioma }), `${nombreBase()}.docx`);
                                },
                              },
                              {
                                id: 'md',
                                etiqueta: T.markdown,
                                para: T.markdownPara,
                                accion: async () => {
                                  const datos = await datosInforme();
                                  if (datos) descargar(informeMarkdownDescarga(datos), `${nombreBase()}.md`, 'text/markdown;charset=utf-8');
                                },
                              },
                              { id: 'excel', etiqueta: T.excel, para: T.excelPara, accion: async () => descargar(await excelBlob(aDescargar, contexto()), `${nombreBase()}.xlsx`) },
                              {
                                id: 'json',
                                etiqueta: T.json,
                                para: T.jsonPara,
                                accion: () =>
                                  descargar(
                                    jsonTexto(aDescargar, {
                                      ambito: busqueda.peticion.ambito,
                                      desde: busqueda.dias[0],
                                      hasta: busqueda.dias[busqueda.dias.length - 1],
                                      extraccion: busqueda.extraccion?.toISOString(),
                                      ...(hayFiltro ? { filtro: { dia, texto: filtro || null, soloCoincidencias, soloDudas }, mostrados: aDescargar.length, total: resultados.length } : {}),
                                    }, contexto()),
                                    `${nombreBase()}.json`,
                                    'application/json',
                                  ),
                              },
                              { id: 'copiar', etiqueta: T.copiarTodo, para: T.copiarTodoPara, accion: () => navigator.clipboard.writeText(txt()) },
                            ]}
                          />
                        )}
                      </div>
                    </div>

                    {/* Días consultados */}
                    {diasLeidos.length > 0 && (diasLeidos.length > 1 || diasLeidos[0].estado !== 'ok') && (
                      <div className="flex flex-wrap gap-1.5 text-[11px]" role="group" aria-label={T.verSoloDia}>
                        {diasLeidos.length > 1 && (
                          <button
                            type="button"
                            aria-pressed={!dia}
                            onClick={() => setDia(null)}
                            className={cn('px-2 py-0.5 rounded-full border font-semibold cursor-pointer', !dia ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100')}
                          >
                            {T.todosLosDias} · {resultados.length}
                          </button>
                        )}
                        {diasLeidos.map((d) => {
                          const n = resultados.filter((r) => r.indice.fecha === d.fecha).length;
                          const elegible = d.estado === 'ok' && n > 0 && diasLeidos.length > 1;
                          const elegido = dia === d.fecha;
                          return (
                            <button
                              key={d.fecha}
                              type="button"
                              disabled={!elegible}
                              aria-pressed={elegible ? elegido : undefined}
                              onClick={() => setDia(elegido ? null : d.fecha)}
                              className={cn(
                                'px-2 py-0.5 rounded-full border',
                                elegido
                                  ? 'bg-slate-900 border-slate-900 text-white font-semibold'
                                  : d.estado === 'ok'
                                    ? cn('bg-slate-50 border-slate-200 text-slate-700', elegible ? 'hover:bg-slate-100 cursor-pointer' : 'cursor-default')
                                    : d.estado === 'sin_suplemento'
                                      ? 'bg-slate-50 border-dashed border-slate-300 text-slate-400 cursor-default'
                                      : 'bg-amber-50 border-amber-200 text-amber-800 cursor-default',
                              )}
                              title={elegible ? T.verSoloDia : T.estadosDia[d.estado]}
                            >
                              {diaSemana(d.fecha, idioma)} {fechaEs(d.fecha).slice(0, 5)} · {d.estado === 'ok' ? T.edictosN(n) : T.estadosDia[d.estado]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {diasLeidos.length === 1 && diasLeidos[0].estado === 'ok' && (
                      <p className="text-xs text-slate-500">
                        {diaSemana(diasLeidos[0].fecha, idioma)} {fechaEs(diasLeidos[0].fecha)}
                        {diasLeidos[0].numeroBoe && ` · ${T.numBoe(diasLeidos[0].numeroBoe)}`}
                      </p>
                    )}

                    {resultados.length > 0 && (
                      <div className="flex flex-wrap items-center gap-3">
                        <input type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder={T.filtrar} aria-label={T.filtrar} className={cn(claseCampo, 'flex-1 min-w-[12rem] py-1.5')} />
                        {lista.length > 0 && numCoincidencias > 0 && (
                          <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer">
                            <input type="checkbox" checked={soloCoincidencias} onChange={(e) => setSoloCoincidencias(e.target.checked)} className="w-4 h-4 accent-marca" />
                            {T.soloCoincidencias}
                          </label>
                        )}
                        {numLeer > 0 && (
                          <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer">
                            <input type="checkbox" checked={soloDudas} onChange={(e) => setSoloDudas(e.target.checked)} className="w-4 h-4 accent-marca" />
                            {T.soloDudas}
                          </label>
                        )}
                        {hayFiltro && (
                          <span className="flex items-center gap-2 text-xs text-slate-600">
                            {T.mostrando(visibles.length, resultados.length)}
                            <button type="button" onClick={quitarFiltros} className="font-semibold text-marca hover:underline cursor-pointer">
                              {T.quitarFiltros}
                            </button>
                          </span>
                        )}
                        <Paginacion actual={pag.actual} paginas={pag.paginas} onIr={irAPagina} idioma={idioma} />
                      </div>
                    )}
                  </div>
                </div>

                {/* Tarjetas */}
                <div ref={tarjetas} tabIndex={-1} className="space-y-5 mt-1 outline-none">
                  {/* Siempre: la detección puede fallar sin que ninguna tarjeta lo avise */}
                  {enPagina.some((r) => r.detalle) && (
                    <p className="mb-3 flex items-start gap-1.5 text-[13px] leading-snug text-slate-700" data-aviso-general>
                      <Info className="w-4 h-4 shrink-0 mt-px" aria-hidden />
                      {T.avisoGeneral}
                    </p>
                  )}
                  {enPagina.some((r) => r.detalle) && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
                      <LeyendaDatos idioma={idioma} />
                      {pag.paginas > 1 && (
                        <p className="text-xs text-slate-600 tabular-nums">
                          <span className="font-semibold text-slate-800">{T.rangoEdictos(pag.desde, pag.hasta, visibles.length)}</span> · {T.descargaTodas}
                        </p>
                      )}
                    </div>
                  )}
                  {enPagina.map((r) => (
                    <TarjetaEdicto
                      key={r.indice.id}
                      r={r}
                      idioma={idioma}
                      filtro={filtro}
                      onVerPdf={abrirVisor}
                      activo={visorId === r.indice.id}
                      objetivo={visorId === r.indice.id ? objetivo : null}
                      cve={cves[r.indice.id] ?? null}
                    />
                  ))}
                  {pag.paginas > 1 && (
                    <div className="flex justify-center pt-2">
                      <Paginacion actual={pag.actual} paginas={pag.paginas} onIr={irAPagina} idioma={idioma} amplia />
                    </div>
                  )}
                  {!buscando && resultados.length === 0 && (
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 py-10 text-center">
                      <Inbox className="w-10 h-10 text-slate-300 mx-auto" />
                      <p className="text-sm text-slate-600 mt-3 max-w-md mx-auto">{todosSinSuplemento ? T.ningunoSinSuplemento : T.ninguno}</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>

      <footer className="mt-16 border-t border-slate-200 py-6 text-center text-xs text-slate-400 space-y-1">
        <Pie idioma={idioma} />
        <p>{T.avisoApoyo}</p>
      </footer>
      </div>

      {visor && (
        <VisorEdicto r={visor} objetivo={objetivo} etiquetaObjetivo={objetivo ? etiquetaCampo(objetivo.campo) : null} idioma={idioma} onCerrar={cerrarVisor} onCve={anotarCve} />
      )}

      <GuiaUso abierta={verGuia} onCambiar={setVerGuia} idioma={idioma} />
      <ListaVigilancia
        abierta={verLista}
        onCambiar={setVerLista}
        lista={lista}
        idioma={idioma}
        onGuardar={(l) => {
          setLista(l);
          guardarLista(l);
        }}
      />
      <HistorialConsultas
        abierta={verHistorial}
        onCambiar={setVerHistorial}
        entradas={historial}
        idioma={idioma}
        onAbrir={(e) => {
          setVerHistorial(false);
          const p = peticionDe(e);
          setPeticion(p);
          lanzar(p);
        }}
        onBorrar={() => setHistorial(borrarHistorial())}
      />
    </div>
  );
}
