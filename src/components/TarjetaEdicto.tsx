// Ficha de un edicto. En gris, la cabecera: lo que lo identifica y sus deudores. En blanco, el edicto en el mismo orden
// que el PDF firmado: un apartado por fila y, al final, la INFORMACIÓN ADICIONAL, que es con lo que se comprueba el caso.
// Cada dato detectado es un botón partido, con la lupa para verlo en el PDF y el icono gris para copiarlo, y está en su
// apartado. En el móvil, los apartados van plegados y esos datos se quedan en la cabecera.
import { AlertTriangle, Check, ChevronDown, Copy, ExternalLink, FileText, Info, Loader2, Sparkles, UserCheck } from 'lucide-react';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { apartados, datoDeLinea, motivosLeer, sinInformacionAdicional, type Apartado, type CampoSituado } from '../lib/apartados';
import { avisosEdicto, conPalabra, sinNumeroCompleto } from '../lib/avisos';
import { fechaEs, type DetalleEdicto, type Deudor, type EdictoIndice } from '../lib/boe';
import { SIN_DATO, datosParaCruce, deudoresDe } from '../lib/deudores';
import { textos, type Idioma } from '../lib/i18n';
import { esCif } from '../lib/nif';
import { ordenar, unirPar, type Bloque } from '../lib/ordenar';
import { trocear, trocearLectura, type Trozo } from '../lib/resaltar';
import type { CampoTraza, Objetivo } from '../lib/trazas';
import type { Coincidencia } from '../lib/vigilancia';
import { cn } from '../lib/utils';

export interface Resultado {
  indice: EdictoIndice;
  detalle: DetalleEdicto | null;
  error?: string;
  nuevo: boolean;
  coincidencias: Coincidencia[];
}

function Trozos({ trozos }: { trozos: Trozo[] }) {
  return trozos.map((t, i) => {
    const contenido =
      t.marca === 'nif' ? (
        <mark className="bg-amber-100 text-slate-900 font-semibold rounded px-0.5">{t.texto}</mark>
      ) : t.marca === 'nif_no_valido' ? (
        <mark className="bg-transparent text-amber-900 font-semibold underline decoration-amber-500 decoration-dashed decoration-2 underline-offset-2">{t.texto}</mark>
      ) : t.marca === 'filtro' ? (
        <mark className="bg-yellow-200 text-slate-900 rounded">{t.texto}</mark>
      ) : (
        t.texto
      );
    if (t.enlace)
      return (
        <a key={i} href={t.enlace} target="_blank" rel="noreferrer" className="text-slate-900 underline underline-offset-[3px] hover:text-marca-intenso">
          {contenido}
        </a>
      );
    return t.fuerte ? (
      <b key={i} className="font-semibold text-slate-900">
        {contenido}
      </b>
    ) : (
      <span key={i}>{contenido}</span>
    );
  });
}

const Resaltado = ({ texto, filtro }: { texto: string; filtro: string }) => <Trozos trozos={trocear(texto, filtro)} />;

/** Copia al portapapeles y recuerda un momento cómo ha ido, para decirlo junto al botón. */
function useCopiar(texto: string) {
  const [estado, setEstado] = useState<'copiado' | 'error' | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(reloj.current), []);
  const copiar = async () => {
    let res: 'copiado' | 'error' = 'copiado';
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      res = 'error';
    }
    setEstado(res);
    clearTimeout(reloj.current);
    reloj.current = setTimeout(() => setEstado(null), 1600);
  };
  return { estado, copiar };
}

const claseAccion = 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-slate-900/[0.07] cursor-pointer';

function BotonCopiar({ texto, etiqueta, hecho, fallo }: { texto: string; etiqueta: string; hecho: string; fallo: string }) {
  const { estado, copiar } = useCopiar(texto);
  return (
    <button type="button" onClick={copiar} className={claseAccion}>
      {estado === 'copiado' ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
      <span role="status">{estado === 'copiado' ? hecho : estado === 'error' ? fallo : etiqueta}</span>
    </button>
  );
}

const claseDato = 'inline-flex items-stretch max-w-full bg-white border border-[#bcc4cf] rounded-[7px] shadow-[0_1px_1px_#0f172a14] text-slate-900 font-semibold tabular-nums';
const claseDatoActivo = 'bg-orange-100 border-orange-500';

interface PropsDato {
  campo: CampoTraza;
  valor: string;
  T: ReturnType<typeof textos>;
  activo: boolean;
  onVer: (o: Objetivo) => void;
}

/** Documento con lupa: «ver en el PDF». Como el de lucide, con la lupa más grande para que se distinga a este tamaño. */
const Lupa = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-[15px] h-[15px] shrink-0 text-marca-intenso" aria-hidden>
    <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    <path d="M4.3 21.2A2 2 0 0 0 6 22h12a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v3" />
    <circle cx="7" cy="14" r="3" />
    <path d="m11 18-1.8-1.8" />
  </svg>
);

/** Dato que solo se puede ver en el PDF: resolución y objeto de la publicación. */
function Traza({ campo, valor, T, activo, onVer }: PropsDato) {
  return (
    <button
      type="button"
      onClick={() => onVer({ campo, valor })}
      title={T.trazaAyuda}
      className={cn(claseDato, 'items-center gap-1.5 px-2 py-0.5 text-xs text-left cursor-pointer transition-colors hover:border-marca-intenso', activo && claseDatoActivo)}
    >
      <span className="min-w-0 break-words">{valor}</span>
      <Lupa />
    </button>
  );
}

/** Botón partido: el dato y la lupa abren el PDF firmado con su línea marcada en naranja; el icono gris lo copia. */
function Dato({ campo, valor, etiqueta, filtro, T, activo, onVer }: PropsDato & { etiqueta: string; filtro: string }) {
  const { estado, copiar } = useCopiar(valor);
  const fondo = activo ? 'hover:bg-orange-200' : 'hover:bg-[#eef0f3]';
  return (
    <span className={cn(claseDato, activo && claseDatoActivo, campo !== 'deudor' && valor.length <= 20 && 'whitespace-nowrap')}>
      <button
        type="button"
        onClick={() => onVer({ campo, valor })}
        title={T.trazaAyuda}
        className={cn('inline-flex items-center gap-2 min-w-0 pl-2.5 pr-2 py-1 @max-[28.75rem]:min-h-10 rounded-l-md text-left cursor-pointer transition-colors', fondo)}
      >
        <span className="min-w-0 break-words">
          {/* Sin el amarillo de los CIF/DNI/NIE: aquí el dato ya está solo. Lo buscado sí se resalta */}
          <Trozos trozos={trocear(valor, filtro).map((t) => (t.marca === 'nif' ? { ...t, marca: null } : t))} />
        </span>
        <Lupa />
      </button>
      <button
        type="button"
        onClick={copiar}
        title={T.copiarDato(etiqueta)}
        aria-label={T.copiarDato(etiqueta)}
        className={cn(
          'relative inline-flex items-center shrink-0 px-2 @max-[28.75rem]:px-3 @max-[19rem]:px-2 rounded-r-md border-l text-slate-500 hover:text-slate-900 cursor-pointer transition-colors',
          activo ? 'border-orange-300' : 'border-[#dfe3e9]',
          fondo,
        )}
      >
        {estado === 'copiado' ? <Check className="w-[15px] h-[15px] text-emerald-700" strokeWidth={2.5} aria-hidden /> : <Copy className="w-[15px] h-[15px]" aria-hidden />}
        {estado && (
          <span className="absolute right-0 bottom-[calc(100%+7px)] z-10 px-2.5 py-0.5 rounded-md bg-slate-900 text-white text-[13px] font-medium whitespace-nowrap" aria-hidden>
            {estado === 'copiado' ? T.copiado : T.noCopiado}
          </span>
        )}
      </button>
      <span className="sr-only" role="status">
        {estado === 'copiado' ? `${T.copiado}: ${valor}` : estado === 'error' ? T.noCopiado : ''}
      </span>
    </span>
  );
}

/** Qué hace cada icono de las fichas. Se muestra una vez, encima de los resultados. */
export function LeyendaDatos({ idioma }: { idioma: Idioma }) {
  const T = textos(idioma);
  return (
    <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
      <span className="inline-flex items-center gap-1.5">
        <Lupa />
        {T.leyendaVer}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Copy className="w-[15px] h-[15px] shrink-0 text-slate-500" aria-hidden />
        {T.leyendaCopiar}
      </span>
    </p>
  );
}

const clasePares = 'grid grid-cols-[minmax(7rem,10.5rem)_minmax(0,1fr)] gap-x-3.5 gap-y-1';

/** La información adicional, colocada por puntos, importes y datos. Las palabras son las del edicto. */
function Bloques({ bloques, pintar, dentro = false }: { bloques: Bloque[]; pintar: (t: string) => React.ReactNode; dentro?: boolean }) {
  return bloques.map((b, i) => {
    switch (b.tipo) {
      case 'parrafo':
        return <p key={i}>{pintar(b.texto)}</p>;
      case 'datos':
        // Uno suelto se lee mejor seguido que en dos columnas
        if (b.pares.length === 1) return <p key={i}>{pintar(unirPar(b.pares[0]))}</p>;
        return (
          <dl key={i} className={clasePares}>
            {b.pares.map(([a, v], j) => (
              <div key={j} className="contents">
                <dt className="text-slate-600">{a}</dt>
                <dd className="text-slate-900">{pintar(v)}</dd>
              </div>
            ))}
          </dl>
        );
      case 'importes':
        return (
          <table key={i} className="w-full max-w-[32rem] border-collapse">
            <tbody>
              {b.filas.map(([a, v], j) => (
                <tr key={j} className="border-b border-slate-200">
                  <td className="py-1 pr-4">{pintar(a)}</td>
                  <td className="py-1 text-right align-top whitespace-nowrap tabular-nums text-slate-900">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      case 'punto':
        return (
          <div key={i} className="grid grid-cols-[2.125rem_minmax(0,1fr)]">
            <span className={cn('font-semibold tabular-nums', dentro ? 'text-slate-900' : 'text-marca-oscuro')}>{b.numero}</span>
            <div className="min-w-0 space-y-2">
              <Bloques bloques={b.bloques} pintar={pintar} dentro />
            </div>
          </div>
        );
      case 'firma':
        return (
          <p key={i} className="pt-2.5 border-t border-slate-200 text-xs leading-normal text-slate-600">
            {pintar(b.texto)}
          </p>
        );
    }
  });
}

const enFrase = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();

/** El dato que publica esa línea, como botón, y lo que la línea diga además. */
type EnSuSitio = (linea: string) => React.ReactNode;

/** Un apartado del edicto en una fila: su nombre a la izquierda y, a la derecha, sus datos seguidos o su texto. */
function ApartadoEdicto({ titulo, lineas, filtro, deudores, enSuSitio }: { titulo: string; lineas: string[]; filtro: string; deudores: string[]; enSuSitio?: EnSuSitio }) {
  return (
    <section className="min-w-0 py-2.5 first:pt-0 last:pb-0 border-b last:border-b-0 border-slate-200 @min-[28.75rem]:grid @min-[28.75rem]:grid-cols-[8.5rem_minmax(0,1fr)] @min-[51rem]:grid-cols-[10.5rem_minmax(0,1fr)] gap-x-4 items-baseline">
      <h4 className="font-semibold text-slate-900">{enFrase(titulo)}</h4>
      <div className={cn('min-w-0', titulo === 'DESTINATARIOS' ? 'space-y-1' : 'flex flex-wrap items-center gap-x-5 gap-y-1.5')}>
        {lineas.map((l, i) => {
          const boton = enSuSitio?.(l);
          const m = /^([^:]{2,60}):\s(.+)$/.exec(l);
          if (m && !/^https?$/i.test(m[1]) && l.length < 160)
            return (
              <dl key={i} className="min-w-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <dt className="text-slate-600">{m[1]}</dt>
                <dd className="min-w-0 text-slate-900">{boton ?? <Trozos trozos={trocearLectura(m[2], filtro, deudores)} />}</dd>
              </dl>
            );
          if (boton) return <span key={i}>{boton}</span>;
          return (
            // El nombre del juzgado, en su propia línea
            <p key={i} className={cn('min-w-0', titulo === 'ÓRGANO JUDICIAL' && 'basis-full text-slate-900')}>
              <Trozos trozos={trocearLectura(l, filtro, deudores)} />
            </p>
          );
        })}
      </div>
    </section>
  );
}

/** Ancho de la ficha, en px, desde el que se pliega menos. Es el mismo 51rem de las clases «@min-[51rem]». */
const ANCHA = 816;
/** Alto de la información adicional plegada, en px. */
const ALTO_PLEGADO = { ancha: 330, estrecha: 192 };

/** Si la información adicional no cabe plegada, para ofrecer «Seguir leyendo» solo cuando hace falta. */
function useLargo(hayTexto: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [tope, setTope] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const ficha = el?.closest('article');
    if (!el || !ficha) return;
    const medir = () => {
      const alto = ficha.clientWidth >= ANCHA ? ALTO_PLEGADO.ancha : ALTO_PLEGADO.estrecha;
      // Por unas pocas líneas no compensa plegar
      setTope(el.offsetHeight > alto + 72 ? alto : null);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    ro.observe(ficha);
    return () => ro.disconnect();
  }, [hayTexto]);
  return { ref, tope };
}

export const TarjetaEdicto = memo(function TarjetaEdicto({
  r,
  idioma,
  filtro,
  onVerPdf,
  activo = false,
  objetivo = null,
  cve = null,
}: {
  r: Resultado;
  idioma: Idioma;
  filtro: string;
  onVerPdf: (r: Resultado, objetivo?: Objetivo | null) => void;
  /** Es la que se ve ahora en el visor. */
  activo?: boolean;
  /** Dato marcado ahora en el visor. */
  objetivo?: Objetivo | null;
  /** Código de verificación del PDF firmado, si ya se conoce. */
  cve?: string | null;
}) {
  const T = textos(idioma);
  const ver = (o: Objetivo) => onVerPdf(r, o);
  const esActivo = (campo: CampoTraza, valor?: string) => activo && objetivo?.campo === campo && (valor === undefined || objetivo.valor === valor);
  const { indice: e, detalle: d } = r;
  const [completo, setCompleto] = useState(false);
  const [verEdicto, setVerEdicto] = useState(false);
  const bloques = useMemo(() => ordenar(d?.informacion_adicional ?? ''), [d]);
  const todos = useMemo(() => (d ? apartados(d.texto_completo) : []), [d]);
  const otros = useMemo(() => todos.filter((a) => a.titulo !== 'INFORMACIÓN ADICIONAL'), [todos]);
  const sinInfo = sinInformacionAdicional(todos);
  /** Sin información adicional, plegar el edicto dejaría la tarjeta vacía. */
  const abierto = verEdicto || sinInfo;
  // Los datos que el edicto publica en su apartado se pulsan allí; si alguno no encaja, se queda en la cabecera.
  // Con varias resoluciones, los detectados son los de la primera.
  const primero = (a: Apartado) => otros.find((x) => x.titulo === a.titulo) === a;
  const situados = new Set(d ? otros.filter(primero).flatMap((a) => a.lineas.map((l) => datoDeLinea(a.titulo, l, d)?.campo)) : []);
  const conOrgano = otros.some((a) => a.titulo === 'ÓRGANO JUDICIAL' && a.lineas.length > 0);
  /** En la cabecera, un dato que ya está en su apartado solo se ve mientras los apartados están plegados (móvil). */
  const soloPlegado = (enSitio: boolean) => enSitio && (abierto ? 'hidden @max-[28.75rem]:hidden' : '@min-[28.75rem]:hidden');
  const { ref: refInfo, tope } = useLargo(!!d);
  const info = d?.informacion_adicional ?? '';
  const dudas = d?.dudas ?? [];
  const motivos = d ? motivosLeer(d, T) : [];
  /** Deudor y número no van a las descargas: se marcan junto al propio dato, que aquí se puede copiar. */
  const dudoso = dudas.some((x) => x !== 'control');
  const cruce = datosParaCruce(d);
  const deudores = useMemo(() => (d ? deudoresDe(d) : []), [d]);
  const nombres = useMemo(() => deudores.flatMap((x) => x.nombre ?? []), [deudores]);
  const varios = deudores.length > 1;
  const coincide = r.coincidencias.length > 0;
  const copiable = d
    ? [e.titulo, e.urlHtml, `${varios ? T.deudores : T.deudor}: ${(cruce.deudor ?? SIN_DATO).split(SIN_DATO).join(T.verTexto)}`, `${T.nif}: ${(cruce.nif ?? SIN_DATO).split(SIN_DATO).join(T.verTexto)}`, `${T.numero}: ${d.numero_concurso ?? '—'}`, ...conPalabra(avisosEdicto(r, T), T), '', ...(sinInfo ? otros.flatMap((a) => [`${a.titulo}:`, ...a.lineas, '']) : [`${T.infoAdicional.toUpperCase()}:`, info])].join('\n').trimEnd()
    : e.titulo;

  const dato = { T, onVer: ver };
  const pintar = (t: string) => <Trozos trozos={trocearLectura(t, filtro, nombres)} />;
  const boton: Record<CampoSituado, React.ReactNode> = {
    numero: d?.numero_concurso && <Dato campo="numero" valor={d.numero_concurso} etiqueta={T.numero} filtro={filtro} activo={esActivo('numero')} {...dato} />,
    fecha: d?.fecha_auto && <Dato campo="fecha" valor={d.fecha_auto} etiqueta={T.fechaDe(d.tipoResolucion)} filtro={filtro} activo={esActivo('fecha')} {...dato} />,
    resolucion: d?.tipoResolucion && <Traza campo="resolucion" valor={d.tipoResolucion} activo={esActivo('resolucion')} {...dato} />,
    objeto: d?.objetoPublicacion && <Traza campo="objeto" valor={d.objetoPublicacion} activo={esActivo('objeto')} {...dato} />,
  };
  const enSuSitio =
    (titulo: string): EnSuSitio =>
    (linea) => {
      const x = d && datoDeLinea(titulo, linea, d);
      if (!x) return null;
      return x.resto ? (
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {boton[x.campo]} {pintar(x.resto)}
        </span>
      ) : (
        boton[x.campo]
      );
    };
  const numeroDe = ({ nif, control }: Deudor) => {
    if (!nif) return <span className={cn(varios && 'leading-[1.875rem]')}>—</span>;
    if (control === 'parcial') return <span className="font-semibold text-slate-900">{nif}</span>;
    return (
      <>
        <Dato campo="nif" valor={nif} etiqueta={T.nif} filtro={filtro} activo={esActivo('nif', nif)} {...dato} />
        {control === 'no_valido' && (
          <p className="mt-1.5 flex items-start gap-1 text-xs leading-snug text-[#7c2d12] [contain:inline-size]">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden />
            {T.nifNoValido(esCif(nif))}
          </p>
        )}
      </>
    );
  };
  // En una ficha estrecha (móvil), el deudor va a todo el ancho y los demás, uno por fila con su etiqueta al lado
  const celda = 'min-w-0 @max-[28.75rem]:grid @max-[28.75rem]:grid-cols-[5rem_minmax(0,1fr)] @max-[28.75rem]:items-center';
  const etiquetaDato = 'text-xs leading-snug text-slate-600 mb-1';
  const etiquetaFila = cn(etiquetaDato, '@max-[28.75rem]:mb-0');

  const marcaDudoso = dudoso && <span className="ml-1.5 px-1.5 rounded bg-orange-100 border border-orange-300 font-semibold text-[#7c2d12] whitespace-nowrap">{T.dudoso}</span>;

  return (
    <article
      data-edicto={e.id}
      className={cn(
        '@container bg-white rounded-xl border shadow-[0_1px_2px_#0f172a0d,0_6px_16px_-8px_#0f172a1f] overflow-hidden scroll-mt-48 text-sm text-slate-700',
        coincide ? 'border-marca ring-2 ring-marca/20' : 'border-[#c9ced6]',
        activo && 'outline-4 outline-offset-2 outline-orange-400',
      )}
      aria-label={e.titulo}
      aria-current={activo || undefined}
    >
      {coincide && (
        <div className="px-4 @min-[28.75rem]:px-6 py-2 bg-marca text-white text-sm font-semibold flex flex-wrap items-center gap-x-3 gap-y-1" role="status">
          <UserCheck className="w-4 h-4" />
          {r.coincidencias.map((c, i) => (
            <span key={i}>
              {c.tipo === 'nif' ? T.coincideNif : c.tipo === 'nif_numero' ? T.coincideNifNumero : c.tipo === 'nif_parcial' ? T.coincideNifParcial : T.coincideNombre}: <span className="font-normal">{c.vigilado.original}</span>
            </span>
          ))}
        </div>
      )}

      {/* Cabecera: título, provincia, fecha y referencia, y los deudores */}
      <header className="bg-[#e2e5ea] border-b border-[#cfd4dc] px-4 @min-[28.75rem]:px-6 py-4 space-y-3.5">
        <div className="space-y-1">
          <h3 className="text-base font-semibold leading-snug text-slate-900 text-pretty">
            <Resaltado texto={e.titulo} filtro={filtro} />
            {r.nuevo && (
              <span className="inline-flex items-center gap-1 align-[2px] ml-2 px-1.5 rounded-md bg-emerald-50 border border-emerald-300 text-xs leading-5 font-medium text-emerald-800" title={T.nuevoAyuda}>
                <Sparkles className="w-3 h-3" aria-hidden />
                {T.nuevo}
              </span>
            )}
          </h3>
          {e.organo && <p className={cn(soloPlegado(conOrgano))}>{d?.organoJudicial ?? e.organo}</p>}
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 pt-1 text-xs text-slate-600 tabular-nums">
            {d && (d.tipoResolucion || d.objetoPublicacion) && (
              <span className={cn('flex flex-wrap gap-1.5', soloPlegado((situados.has('resolucion') || !d.tipoResolucion) && (situados.has('objeto') || !d.objetoPublicacion)))} title={T.objetoAyuda}>
                {boton.resolucion && <span className={cn(soloPlegado(situados.has('resolucion')))}>{boton.resolucion}</span>}
                {boton.objeto && <span className={cn(soloPlegado(situados.has('objeto')))}>{boton.objeto}</span>}
              </span>
            )}
            {(e.provincia ?? d?.provincia) && <span className="font-semibold text-slate-800">{e.provincia ?? d?.provincia}</span>}
            <span>
              BOE {fechaEs(e.fecha)} · {e.id}
            </span>
            {cve && (
              <span className="truncate max-w-[16rem]" title={T.cveAyuda}>
                CVE {cve}
              </span>
            )}
          </div>
        </div>

        {d && (
          <dl className="grid gap-x-5 gap-y-2 @min-[28.75rem]:gap-y-3.5 @min-[28.75rem]:grid-cols-2 @min-[51rem]:grid-cols-[fit-content(60%)_auto_auto_auto] @min-[51rem]:justify-start @min-[51rem]:gap-x-10">
            {/* Con varios deudores, cada nombre y su número quedan en la misma línea; en una ficha estrecha, el número va debajo del nombre */}
            <div className={cn('min-w-0', varios && '@max-[51rem]:col-span-full')}>
              <dt className={etiquetaDato}>
                {varios ? T.deudores : T.deudor}
                {marcaDudoso}
              </dt>
              {deudores.map((x, i) => (
                <dd key={i} className={cn(varios && 'min-h-[1.875rem] @max-[51rem]:flex @max-[51rem]:flex-wrap @max-[51rem]:gap-x-2.5 @max-[51rem]:gap-y-1.5', i > 0 && 'mt-1.5 @max-[28.75rem]:mt-3')}>
                  {x.nombre ? <Dato campo="deudor" valor={x.nombre} etiqueta={T.deudor} filtro={filtro} activo={esActivo('deudor', x.nombre)} {...dato} /> : <span className="text-slate-600">{sinInfo ? T.noDetectadoSinInfo : T.noDetectado}</span>}
                  {varios && x.nif && <span className="@min-[51rem]:hidden">{numeroDe(x)}</span>}
                </dd>
              ))}
            </div>
            <div className={varios ? 'min-w-0 @max-[51rem]:hidden' : celda}>
              <dt className={etiquetaFila}>
                {deudores.some((x) => x.control && x.control !== 'parcial') || !deudores[0].nif ? T.nif : T.nifParcial}
                {marcaDudoso}
              </dt>
              {deudores.map((x, i) => (
                <dd key={i} className={cn(varios && 'min-h-[1.875rem]', i > 0 && 'mt-1.5')}>
                  {numeroDe(x)}
                </dd>
              ))}
            </div>
            <div className={cn(celda, soloPlegado(situados.has('numero')))}>
              <dt className={etiquetaFila}>{T.numero}</dt>
              <dd>{boton.numero || '—'}</dd>
            </div>
            <div className={cn(celda, soloPlegado(situados.has('fecha')))}>
              <dt className={etiquetaFila}>{T.fechaDe(d.tipoResolucion)}</dt>
              <dd>{boton.fecha || '—'}</dd>
            </div>
          </dl>
        )}
        {/* En uno de cada cinco edictos falta: el cruce solo por número no lo encontraría */}
        {sinNumeroCompleto(d) && (
          <p className="flex items-start gap-1.5 text-xs leading-snug font-medium text-[#7c2d12]" data-sin-numero>
            <Info className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden />
            {T.sinNumero}
          </p>
        )}
        {!!d?.otrosNumeros?.length && (
          <p className="flex items-start gap-1.5 text-xs leading-snug font-medium text-[#7c2d12]" data-otro-numero>
            <Info className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden />
            {T.otroNumero(d.otrosNumeros.join(', '))}
          </p>
        )}
      </header>

      {(e.revisarAmbito || !d || motivos.length > 0) && (
        <div className="px-4 @min-[28.75rem]:px-6 pt-4 space-y-3">
          {e.revisarAmbito && (
            <p className="flex items-start gap-1.5 text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-md px-2.5 py-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
              {T.revisarAmbito}
            </p>
          )}
          {motivos.length > 0 && (
            <div className="flex items-start gap-2 text-sm leading-snug text-[#7c2d12] bg-orange-50 border border-orange-300 rounded-md px-3 py-2" data-dudas>
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-orange-700" aria-hidden />
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold">{T.avisoLeer}</p>
                {motivos.map((x) => (
                  <p key={x}>
                    <Trozos trozos={trocearLectura(x, '')} />
                  </p>
                ))}
                {dudas.length > 0 && <p className="text-xs">{T.dudaDescargas}</p>}
              </div>
            </div>
          )}
          {!d && !r.error && (
            <p className="flex items-center gap-2 pb-4 text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
              {T.cargandoEdicto}
            </p>
          )}
          {!d && r.error && (
            <p className="flex items-center gap-2 pb-4 text-red-800">
              <AlertTriangle className="w-4 h-4" aria-hidden />
              {T.errorEdicto}
            </p>
          )}
        </div>
      )}

      {d && (
        <div className="p-3 @min-[28.75rem]:px-6 @min-[28.75rem]:py-4 space-y-4">
          {/* El edicto, en el orden del PDF. Plegado en el móvil, para que la información adicional no quede lejos */}
          {otros.length > 0 && (
            <div className="px-1 @min-[28.75rem]:px-0 text-[13px] leading-[1.55] break-words">
              {!sinInfo && (
                <button type="button" onClick={() => setVerEdicto(!verEdicto)} aria-expanded={verEdicto} className={cn(claseAccion, '-ml-2.5 @min-[28.75rem]:hidden', verEdicto && 'mb-2')}>
                  <ChevronDown className={cn('w-4 h-4 transition-transform', verEdicto && 'rotate-180')} aria-hidden />
                  {verEdicto ? T.ocultarEdicto : T.verEdicto}
                </button>
              )}
              <div className={cn(!abierto && '@max-[28.75rem]:hidden')} data-apartados>
                {otros.map((a, i) => (
                  <ApartadoEdicto key={i} titulo={a.titulo} lineas={a.lineas} filtro={filtro} deudores={nombres} enSuSitio={primero(a) ? enSuSitio(a.titulo) : undefined} />
                ))}
              </div>
            </div>
          )}

          {/* Información adicional: el dato clave. Si el edicto no la trae, se dice sin la caja granate */}
          {sinInfo ? (
            <p className="flex items-start gap-1.5 px-1 @min-[28.75rem]:px-0 pt-3 border-t border-slate-200 text-[13px] leading-normal text-slate-600" data-sin-info>
              <Info className="w-4 h-4 shrink-0 mt-px" aria-hidden />
              {T.sinInfoAdicional}
            </p>
          ) : (
            <section className="min-w-0 bg-white rounded-[10px] border border-marca-oscuro overflow-hidden">
              <h4 className="px-4 @min-[28.75rem]:px-6 py-2 bg-marca-oscuro text-white text-sm font-semibold">{T.infoAdicional}</h4>
              <div className="p-4 @min-[28.75rem]:px-6 @min-[28.75rem]:py-4">
                <div
                  data-info
                  className={cn('overflow-hidden', tope && !completo && '[mask-image:linear-gradient(to_bottom,#000_70%,transparent)]')}
                  style={tope && !completo ? { maxHeight: tope } : undefined}
                >
                  <div ref={refInfo} className="max-w-[64rem] space-y-2 text-sm leading-[1.6] text-slate-800 break-words">
                    <Bloques bloques={bloques} pintar={pintar} />
                  </div>
                </div>
                {tope && (
                  <button type="button" onClick={() => setCompleto(!completo)} className="mt-2 flex items-center gap-1 text-[13px] font-semibold text-marca-intenso hover:underline cursor-pointer" aria-expanded={completo}>
                    <ChevronDown className={cn('w-4 h-4 transition-transform', completo && 'rotate-180')} aria-hidden />
                    {completo ? T.verMenos : T.verTodo}
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Un edicto sin los apartados habituales: su texto, plegado */}
          {otros.length === 0 && verEdicto && (
            <p className="text-[13px] leading-[1.55] break-words whitespace-pre-line">
              <Trozos trozos={trocearLectura(d.texto_completo, filtro)} />
            </p>
          )}
        </div>
      )}

      {/* Acciones */}
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-3 @min-[28.75rem]:px-6 py-2 border-t border-slate-200">
        <button type="button" onClick={() => onVerPdf(r, null)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium bg-slate-900 text-white hover:bg-slate-800 cursor-pointer">
          <FileText className="w-4 h-4" aria-hidden />
          {T.verPdf}
          {e.pdfInfo && <span className="font-normal text-slate-300">· {e.pdfInfo}</span>}
        </button>
        {d && otros.length === 0 && (
          <button type="button" onClick={() => setVerEdicto(!verEdicto)} aria-expanded={verEdicto} className={claseAccion}>
            <ChevronDown className={cn('w-4 h-4 transition-transform', verEdicto && 'rotate-180')} aria-hidden />
            {verEdicto ? T.ocultarEdicto : T.verEdicto}
          </button>
        )}
        {d && <BotonCopiar texto={copiable} etiqueta={T.copiar} hecho={T.copiado} fallo={T.noCopiado} />}
        <a href={e.urlHtml} target="_blank" rel="noreferrer" className={claseAccion}>
          <ExternalLink className="w-4 h-4" aria-hidden />
          {T.verBoe}
        </a>
      </div>
    </article>
  );
});
