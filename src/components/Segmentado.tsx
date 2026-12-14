// Control segmentado (pestañas o elección única), con el estilo del Analizador.
import type { ReactNode } from 'react';
import { cn } from '../lib/utils';
import { Ayuda } from './Ayuda';

export function Segmentado<T extends string>({
  valor,
  onCambiar,
  opciones,
  etiqueta,
  className,
}: {
  valor: T;
  onCambiar: (v: T) => void;
  opciones: Array<{ id: T; texto: ReactNode }>;
  etiqueta: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={cn('grid gap-1 p-0.5 bg-slate-200/70 rounded-lg', className)} style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}>
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={valor === o.id}
          onClick={() => onCambiar(o.id)}
          className={cn(
            'px-3 py-1 rounded-md text-sm font-semibold transition-colors cursor-pointer',
            valor === o.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** Casilla con texto de ayuda debajo y, si se indica, una explicación más larga detrás de un «?». */
export function Casilla({
  marcada,
  onCambiar,
  texto,
  ayuda,
  masAyuda,
  etiquetaAyuda = '?',
}: {
  marcada: boolean;
  onCambiar: (v: boolean) => void;
  texto: string;
  ayuda?: ReactNode;
  masAyuda?: ReactNode;
  etiquetaAyuda?: string;
}) {
  return (
    <label className="flex items-start gap-2 cursor-pointer">
      <input type="checkbox" checked={marcada} onChange={(e) => onCambiar(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#da291c] cursor-pointer shrink-0" />
      <span>
        <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          {texto}
          {masAyuda && <Ayuda etiqueta={`${etiquetaAyuda}: ${texto}`}>{masAyuda}</Ayuda>}
        </span>
        {ayuda && <span className="block text-xs text-slate-500">{ayuda}</span>}
      </span>
    </label>
  );
}

export const claseCampo =
  'w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#da291c]/30 focus:border-[#da291c]';

export const claseEtiqueta = 'block text-xs font-semibold text-slate-600 mb-1';

export const claseBotonPrincipal =
  'flex items-center justify-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all shadow-sm cursor-pointer disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed disabled:shadow-none';
