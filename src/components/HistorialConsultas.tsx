// Ventana con las últimas búsquedas de este navegador. Al pulsar una, se repite con las mismas fechas y ámbito.
import { History, Trash2, UserCheck } from 'lucide-react';
import { fechaEs } from '../lib/boe';
import type { EntradaHistorial } from '../lib/historial';
import { textos, type Idioma } from '../lib/i18n';
import { Ventana } from './Ventana';

export function HistorialConsultas({
  abierta,
  onCambiar,
  entradas,
  idioma,
  onAbrir,
  onBorrar,
}: {
  abierta: boolean;
  onCambiar: (v: boolean) => void;
  entradas: EntradaHistorial[];
  idioma: Idioma;
  onAbrir: (e: EntradaHistorial) => void;
  onBorrar: () => void;
}) {
  const T = textos(idioma);
  const cuando = (iso: string) => new Date(iso).toLocaleString(idioma === 'gallego' ? 'gl-ES' : 'es-ES', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid' });
  return (
    <Ventana abierta={abierta} onCambiar={onCambiar} titulo={T.historialTitulo} icono={<History className="w-5 h-5 text-[#da291c]" />} cerrar={T.cerrar}>
      <p className="text-sm text-slate-500 mb-4">{T.historialAyuda}</p>
      {entradas.length === 0 ? (
        <p className="text-sm text-slate-400 py-6 text-center">{T.historialVacio}</p>
      ) : (
        <>
          <ul className="space-y-2">
            {entradas.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onAbrir(e)}
                  className="w-full text-left flex items-center gap-3 px-3 py-2.5 border border-slate-200 rounded-lg hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-slate-800 truncate">
                      {T.ambitos[e.ambito]} · {e.desde === e.hasta ? fechaEs(e.desde) : `${fechaEs(e.desde)} – ${fechaEs(e.hasta)}`}
                    </span>
                    <span className="block text-xs text-slate-500">{cuando(e.cuando)}</span>
                  </span>
                  {e.coincidencias > 0 && (
                    <span className="flex items-center gap-1 text-xs font-bold text-[#da291c]">
                      <UserCheck className="w-3.5 h-3.5" />
                      {e.coincidencias}
                    </span>
                  )}
                  <span className="text-sm font-bold text-slate-900 tabular-nums">{T.edictosN(e.total)}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onBorrar} className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-red-700 cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" />
            {T.borrarHistorial}
          </button>
        </>
      )}
    </Ventana>
  );
}
