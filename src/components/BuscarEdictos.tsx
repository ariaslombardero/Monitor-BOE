// Tarjeta «Qué buscar»: ámbito, fechas y el botón principal. Los valores por defecto (Galicia, último publicado)
// sirven a quien no sabe nada: basta con pulsar «Buscar edictos».
import { CalendarRange, Loader2, MapPin, Search, Square } from 'lucide-react';
import { fechaEs, fechaMinima, hoy, MAX_DIAS_RANGO, sumarDias, type Fecha } from '../lib/boe';
import { diasDesdeUltima, ultimaFechaConsultada, type ModoFechas, type PeticionBusqueda } from '../lib/busqueda';
import { textos, type Idioma } from '../lib/i18n';
import type { Ambito } from '../lib/teju';
import { cn } from '../lib/utils';
import { Ayuda } from './Ayuda';
import { claseBotonPrincipal, claseCampo, claseEtiqueta, Segmentado } from './Segmentado';

export function BuscarEdictos({
  peticion,
  onCambiar,
  onBuscar,
  onCancelar,
  buscando,
  idioma,
}: {
  peticion: PeticionBusqueda;
  onCambiar: (p: PeticionBusqueda) => void;
  onBuscar: () => void;
  onCancelar: () => void;
  buscando: boolean;
  idioma: Idioma;
}) {
  const T = textos(idioma);
  const h = hoy();
  const minimo = fechaMinima(h);
  const ultima = ultimaFechaConsultada();
  const diasUltima = peticion.modo === 'desdeUltima' ? diasDesdeUltima(ultima, h) : null;
  const cambiar = (p: Partial<PeticionBusqueda>) => onCambiar({ ...peticion, ...p });
  const elegirModo = (modo: ModoFechas) => {
    const desde = peticion.desde ?? h;
    cambiar({ modo, desde, hasta: modo === 'rango' ? (peticion.hasta ?? h) : peticion.hasta });
  };
  const rangoLargo = peticion.modo === 'rango' && peticion.desde && peticion.hasta && peticion.hasta > sumarDias(peticion.desde, MAX_DIAS_RANGO - 1);
  const fueraDePlazo = (peticion.modo === 'dia' || peticion.modo === 'rango') && !!peticion.desde && peticion.desde < minimo;
  const incompleto = (peticion.modo === 'dia' && !peticion.desde) || (peticion.modo === 'rango' && (!peticion.desde || !peticion.hasta));

  return (
    <section className="bg-white rounded-xl shadow-sm border border-slate-200">
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 rounded-t-xl flex items-center gap-2 min-h-[3.25rem]">
        <Search className="w-4 h-4 text-[#da291c]" />
        <h2 id="que-buscar" tabIndex={-1} className="font-semibold text-slate-800 outline-none">{T.queBuscar}</h2>
      </div>
      <form
        className="p-4 grid grid-cols-1 @min-[64rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto] gap-5 items-start"
        onSubmit={(e) => {
          e.preventDefault();
          if (!buscando) onBuscar();
        }}
      >
        <div>
          <span className={cn(claseEtiqueta, 'flex items-center gap-1.5')}>
            <MapPin className="w-3.5 h-3.5" />
            {T.ambito}
            <Ayuda etiqueta={`?: ${T.ambito}`}>{T.ambitoAyuda}</Ayuda>
          </span>
          <Segmentado<Ambito>
            etiqueta={T.ambito}
            valor={peticion.ambito}
            onCambiar={(ambito) => cambiar({ ambito })}
            opciones={(['galicia', 'lugo', 'espana'] as const).map((id) => ({ id, texto: T.ambitos[id] }))}
            className="[&>button]:py-2"
          />
        </div>

        <div>
          <span className={cn(claseEtiqueta, 'flex items-center gap-1.5')}>
            <CalendarRange className="w-3.5 h-3.5" />
            {T.fechas}
          </span>
          <div role="radiogroup" aria-label={T.fechas} className="grid grid-cols-2 @min-[40rem]:grid-cols-4 gap-1 p-0.5 bg-slate-200/70 rounded-lg">
            {(['ultimo', 'dia', 'rango', 'desdeUltima'] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={peticion.modo === id}
                title={T.modosAyuda[id]}
                onClick={() => elegirModo(id)}
                className={cn(
                  'px-2 py-2 rounded-md text-sm font-semibold leading-tight transition-colors cursor-pointer',
                  peticion.modo === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
                )}
              >
                {T.modos[id]}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">{T.modosAyuda[peticion.modo]}</p>

          {peticion.modo === 'dia' && (
            <label className="block mt-3 max-w-xs">
              <span className={claseEtiqueta}>{T.dia}</span>
              <input type="date" className={claseCampo} min={minimo} max={h} value={peticion.desde ?? ''} onChange={(e) => cambiar({ desde: e.target.value as Fecha })} required />
            </label>
          )}
          {peticion.modo === 'rango' && (
            <div className="grid grid-cols-2 gap-3 mt-3 max-w-md">
              <label>
                <span className={claseEtiqueta}>{T.desde}</span>
                <input type="date" className={claseCampo} min={minimo} max={h} value={peticion.desde ?? ''} onChange={(e) => cambiar({ desde: e.target.value as Fecha })} required />
              </label>
              <label>
                <span className={claseEtiqueta}>{T.hasta}</span>
                <input type="date" className={claseCampo} min={peticion.desde ?? minimo} max={h} value={peticion.hasta ?? ''} onChange={(e) => cambiar({ hasta: e.target.value as Fecha })} required />
              </label>
            </div>
          )}
          {peticion.modo === 'desdeUltima' && (
            <p className="text-sm text-slate-700 mt-3">
              {diasUltima ? T.desdeUltimaTexto(fechaEs(diasUltima[0]), fechaEs(diasUltima[diasUltima.length - 1]), diasUltima.length) : T.sinUltima}
            </p>
          )}
          {(fueraDePlazo || rangoLargo) && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1.5 mt-2" role="alert">
              {fueraDePlazo ? T.limite4meses(fechaEs(minimo)) : T.modosAyuda.rango}
            </p>
          )}
        </div>

        <div className="flex @min-[64rem]:flex-col gap-2 @min-[64rem]:pt-5">
          {buscando ? (
            <>
              <button type="button" disabled className={cn(claseBotonPrincipal, 'flex-1 @min-[64rem]:w-48')}>
                <Loader2 className="w-4 h-4 animate-spin" />
                {T.buscando}
              </button>
              <button type="button" onClick={onCancelar} className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Square className="w-3.5 h-3.5" />
                {T.cancelar}
              </button>
            </>
          ) : (
            <button type="submit" disabled={incompleto || fueraDePlazo || !!rangoLargo} className={cn(claseBotonPrincipal, 'w-full @min-[64rem]:w-48 py-3 text-base')}>
              <Search className="w-4 h-4" />
              {T.buscar}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
