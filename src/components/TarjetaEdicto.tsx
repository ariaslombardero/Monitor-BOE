// Tarjeta de un edicto. Lo primero que se ve es la INFORMACIÓN ADICIONAL, que es con lo que se comprueba el caso;
// encima, deudor y NIF detectados y, si hay lista, la coincidencia. Debajo, el PDF firmado y el enlace al BOE.
import { AlertTriangle, Check, ChevronDown, Copy, ExternalLink, FileText, Loader2, Sparkles, UserCheck } from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import { apartados } from '../lib/apartados';
import { fechaEs, type DetalleEdicto, type EdictoIndice } from '../lib/boe';
import { textos, type Idioma } from '../lib/i18n';
import { esCif } from '../lib/nif';
import { trocear } from '../lib/resaltar';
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

export function Resaltado({ texto, filtro }: { texto: string; filtro: string }) {
  return (
    <>
      {trocear(texto, filtro).map((t, i) =>
        t.marca === 'nif' ? (
          <mark key={i} className="bg-amber-100 text-slate-900 font-semibold rounded px-0.5">
            {t.texto}
          </mark>
        ) : t.marca === 'nif_no_valido' ? (
          <mark key={i} className="bg-transparent text-amber-900 font-semibold underline decoration-amber-500 decoration-dashed decoration-2 underline-offset-2">
            {t.texto}
          </mark>
        ) : t.marca === 'filtro' ? (
          <mark key={i} className="bg-yellow-200 text-slate-900 rounded">
            {t.texto}
          </mark>
        ) : (
          <span key={i}>{t.texto}</span>
        ),
      )}
    </>
  );
}

function BotonCopiar({ texto, etiqueta, hecho, className }: { texto: string; etiqueta: string; hecho: string; className?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 1500);
      }}
      className={cn('flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer', className)}
      aria-label={etiqueta}
    >
      {copiado ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      {copiado ? hecho : etiqueta}
    </button>
  );
}

/** Un dato de la tarjeta que, al pulsarlo, abre el PDF firmado con su línea marcada en naranja. */
function Traza({ campo, valor, ayuda, activo, onVer, className, children }: { campo: CampoTraza; valor: string; ayuda: string; activo: boolean; onVer: (o: Objetivo) => void; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => onVer({ campo, valor })}
      title={ayuda}
      className={cn(
        'text-left underline decoration-dotted decoration-slate-400 underline-offset-[3px] hover:decoration-[#da291c] hover:decoration-solid cursor-pointer rounded-sm',
        activo && 'bg-orange-100 decoration-orange-500 decoration-solid',
        className,
      )}
    >
      {children}
    </button>
  );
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
  const esActivo = (campo: CampoTraza) => activo && objetivo?.campo === campo;
  const { indice: e, detalle: d } = r;
  const [completo, setCompleto] = useState(false);
  const [verEdicto, setVerEdicto] = useState(false);
  const otros = useMemo(() => (verEdicto && d ? apartados(d.texto_completo).filter((a) => a.titulo !== 'INFORMACIÓN ADICIONAL') : []), [verEdicto, d]);
  const info = d?.informacion_adicional ?? '';
  const largo = info.length > 700;
  const coincide = r.coincidencias.length > 0;
  const nif = d?.nif ?? d?.nifNoValido ?? d?.nifParcial ?? null;
  const noValido = !d?.nif && !!d?.nifNoValido;
  const copiable = d
    ? [e.titulo, e.urlHtml, `${T.deudor}: ${d.deudor ?? '—'}`, `${T.nif}: ${nif ?? '—'}${noValido ? ` (${T.nifNoValidoCorto})` : ''}`, `${T.numero}: ${d.numero_concurso ?? '—'}`, '', `${T.infoAdicional.toUpperCase()}:`, info].join('\n')
    : e.titulo;

  return (
    <article
      data-edicto={e.id}
      className={cn(
        '@container bg-white rounded-xl border shadow-sm overflow-hidden scroll-mt-48',
        coincide ? 'border-[#da291c] ring-2 ring-[#da291c]/20' : 'border-slate-200',
        activo && 'outline-4 outline-offset-2 outline-orange-400',
      )}
      aria-label={e.titulo}
      aria-current={activo || undefined}
    >
      {coincide && (
        <div className="px-4 py-2 bg-[#da291c] text-white text-sm font-semibold flex flex-wrap items-center gap-x-3 gap-y-1" role="status">
          <UserCheck className="w-4 h-4" />
          {r.coincidencias.map((c, i) => (
            <span key={i}>
              {c.tipo === 'nif' ? T.coincideNif : c.tipo === 'nif_numero' ? T.coincideNifNumero : c.tipo === 'nif_parcial' ? T.coincideNifParcial : T.coincideNombre}: <span className="font-normal">{c.vigilado.original}</span>
            </span>
          ))}
        </div>
      )}

      <div className="p-4 @min-[40rem]:p-5 space-y-3">
        {/* Cabecera: provincia, resolución y objeto (tal como los publica el edicto), fecha y referencia */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          {(e.provincia ?? d?.provincia) && <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white">{e.provincia ?? d?.provincia}</span>}
          {d && (d.tipoResolucion || d.objetoPublicacion) && (
            <span className="px-2 py-0.5 rounded-full border bg-slate-50 text-slate-700 border-slate-200" title={T.objetoAyuda}>
              {d.tipoResolucion && (
                <Traza campo="resolucion" valor={d.tipoResolucion} ayuda={T.trazaAyuda} activo={esActivo('resolucion')} onVer={ver}>
                  {d.tipoResolucion}
                </Traza>
              )}
              {d.tipoResolucion && d.objetoPublicacion && ' · '}
              {d.objetoPublicacion && (
                <Traza campo="objeto" valor={d.objetoPublicacion} ayuda={T.trazaAyuda} activo={esActivo('objeto')} onVer={ver}>
                  {d.objetoPublicacion}
                </Traza>
              )}
            </span>
          )}
          {r.nuevo && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1" title={T.nuevoAyuda}>
              <Sparkles className="w-3 h-3" />
              {T.nuevo}
            </span>
          )}
          <span className="text-slate-500 font-medium ml-auto tabular-nums text-right">
            BOE {fechaEs(e.fecha)} · {e.id}
            {cve && (
              <span className="block font-normal font-mono text-[10px] text-slate-400 truncate max-w-[16rem]" title={T.cveAyuda}>
                CVE {cve}
              </span>
            )}
          </span>
        </div>

        <h3 className="font-semibold text-slate-900 leading-snug">
          <Resaltado texto={e.titulo} filtro={filtro} />
        </h3>
        {e.organo && <p className="text-xs text-slate-500 -mt-2">{d?.organoJudicial ?? e.organo}</p>}

        {e.revisarAmbito && (
          <p className="flex items-start gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
            {T.revisarAmbito}
          </p>
        )}

        {!d && !r.error && (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            {T.cargandoEdicto}
          </p>
        )}
        {r.error && (
          <p className="flex items-center gap-2 text-sm text-red-700">
            <AlertTriangle className="w-4 h-4" />
            {T.errorEdicto}
          </p>
        )}

        {d && (
          <>
            {/* Datos detectados */}
            <dl className="grid grid-cols-2 @lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto_auto] gap-x-4 gap-y-2 text-sm">
              <div className="col-span-2 @lg:col-span-1 min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{T.deudor}</dt>
                <dd className={cn('font-semibold', d.deudor ? 'text-slate-900' : 'text-slate-400 font-normal italic text-xs')}>
                  {d.deudor ? (
                    <Traza campo="deudor" valor={d.deudor} ayuda={T.trazaAyuda} activo={esActivo('deudor')} onVer={ver}>
                      <Resaltado texto={d.deudor} filtro={filtro} />
                    </Traza>
                  ) : (
                    T.noDetectado
                  )}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{d.nif || d.nifNoValido || !d.nifParcial ? T.nif : T.nifParcial}</dt>
                <dd className={cn('font-mono', noValido ? 'text-amber-800 font-semibold' : nif ? 'text-slate-900 font-semibold' : 'text-slate-400 italic text-xs font-sans')}>
                  {nif && (d.nif || d.nifNoValido) ? (
                    <Traza campo="nif" valor={nif} ayuda={T.trazaAyuda} activo={esActivo('nif')} onVer={ver}>
                      {nif}
                    </Traza>
                  ) : (
                    (nif ?? '—')
                  )}
                </dd>
                {noValido && (
                  <p className="mt-0.5 flex items-start gap-1 text-[11px] leading-snug text-amber-800">
                    <AlertTriangle className="w-3 h-3 shrink-0 mt-px" />
                    {T.nifNoValido(esCif(d.nifNoValido!))}
                  </p>
                )}
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{T.numero}</dt>
                <dd className="tabular-nums text-slate-800">
                  {d.numero_concurso ? (
                    <Traza campo="numero" valor={d.numero_concurso} ayuda={T.trazaAyuda} activo={esActivo('numero')} onVer={ver}>
                      {d.numero_concurso}
                    </Traza>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{T.fechaDe(d.tipoResolucion)}</dt>
                <dd className="tabular-nums text-slate-800">
                  {d.fecha_auto ? (
                    <Traza campo="fecha" valor={d.fecha_auto} ayuda={T.trazaAyuda} activo={esActivo('fecha')} onVer={ver}>
                      {d.fecha_auto}
                    </Traza>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
            </dl>

            {/* Información adicional: el dato clave */}
            <section className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-[#da291c] mb-1.5">{T.infoAdicional}</h4>
              <p className={cn('text-sm text-slate-700 leading-relaxed whitespace-pre-line', largo && !completo && 'line-clamp-[8]')}>
                <Resaltado texto={info} filtro={filtro} />
              </p>
              {largo && (
                <button type="button" onClick={() => setCompleto(!completo)} className="mt-1 text-xs font-semibold text-[#da291c] hover:underline cursor-pointer" aria-expanded={completo}>
                  {completo ? T.verMenos : T.verTodo}
                </button>
              )}
            </section>

            {/* El resto del edicto, plegado: ÓRGANO, PROCEDIMIENTO, RESOLUCIÓN Y DESTINATARIOS */}
            {verEdicto && (
              <section className="rounded-lg border border-slate-200 p-3 space-y-2.5" aria-label={T.edictoCompleto}>
                <p className="text-[11px] text-slate-500">{T.edictoCompletoNota}</p>
                {otros.length ? (
                  otros.map((a) => (
                    <div key={a.titulo}>
                      <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">{a.titulo}</h4>
                      {a.lineas.map((l, i) => {
                        const m = /^([^:]{2,60}):\s(.+)$/.exec(l);
                        return (
                          <p key={i} className="text-sm text-slate-700 leading-relaxed">
                            {m && !/^https?$/i.test(m[1]) ? (
                              <>
                                <span className="text-slate-500">{m[1]}:</span> <Resaltado texto={m[2]} filtro={filtro} />
                              </>
                            ) : (
                              <Resaltado texto={l} filtro={filtro} />
                            )}
                          </p>
                        );
                      })}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    <Resaltado texto={d.texto_completo} filtro={filtro} />
                  </p>
                )}
              </section>
            )}
          </>
        )}

        {/* Acciones */}
        <div className="flex flex-wrap items-center gap-1 pt-1">
          <button
            type="button"
            onClick={() => onVerPdf(r, null)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            {T.verPdf}
            {e.pdfInfo && <span className="font-normal text-slate-300">· {e.pdfInfo}</span>}
          </button>
          {d && (
            <button
              type="button"
              onClick={() => setVerEdicto(!verEdicto)}
              aria-expanded={verEdicto}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', verEdicto && 'rotate-180')} />
              {verEdicto ? T.ocultarEdicto : T.verEdicto}
            </button>
          )}
          {d && <BotonCopiar texto={copiable} etiqueta={T.copiar} hecho={T.copiado} />}
          <a href={e.urlHtml} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100">
            <ExternalLink className="w-3.5 h-3.5" />
            {T.verBoe}
          </a>
        </div>
      </div>
    </article>
  );
});
