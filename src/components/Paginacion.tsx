// Navegación por páginas de resultados. Arriba, en la barra fija, las flechas y un desplegable, que ocupan poco. Al final
// de la lista, los números a la vista: se sabe cuántas páginas hay y se salta a otra con un clic.
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { textos, type Idioma } from '../lib/i18n';
import { numerosDePagina } from '../lib/paginar';
import { cn } from '../lib/utils';

const claseBoton =
  'flex items-center justify-center gap-1 h-9 min-w-9 px-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer disabled:text-slate-300 disabled:border-slate-200 disabled:bg-white disabled:cursor-default';

interface Props {
  actual: number;
  paginas: number;
  onIr: (pagina: number) => void;
  idioma: Idioma;
  /** Con los números y los nombres junto a las flechas: para el final de la lista. */
  amplia?: boolean;
}

export function Paginacion({ actual, paginas, onIr, idioma, amplia = false }: Props) {
  const T = textos(idioma);
  if (paginas < 2) return null;
  const nombre = cn('hidden', amplia && '@min-[30rem]:inline');
  return (
    <nav aria-label={amplia ? T.paginasAbajo : T.navPaginas} className={cn('flex items-center shrink-0', amplia ? 'gap-1.5' : 'gap-2')}>
      <button type="button" onClick={() => onIr(actual - 1)} disabled={actual === 1} aria-label={T.paginaAnterior} title={T.paginaAnterior} className={claseBoton}>
        <ChevronLeft className="w-4 h-4" aria-hidden />
        <span className={nombre}>{T.anterior}</span>
      </button>
      {amplia ? (
        <>
          {/* En una pantalla estrecha no caben las páginas vecinas */}
          <Numeros actual={actual} paginas={paginas} onIr={onIr} pagina={T.pagina} vecinas={0} className="flex @min-[36rem]:hidden" />
          <Numeros actual={actual} paginas={paginas} onIr={onIr} pagina={T.pagina} vecinas={1} className="hidden @min-[36rem]:flex" />
        </>
      ) : (
        <label className="flex items-center gap-1.5 text-sm text-slate-700 tabular-nums whitespace-nowrap">
          <span className="sr-only">{T.pagina}</span>
          <select value={actual} onChange={(e) => onIr(Number(e.target.value))} title={T.irAPagina} className="h-9 pl-2 pr-1 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900 cursor-pointer">
            {Array.from({ length: paginas }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
          {T.dePaginas(paginas)}
        </label>
      )}
      <button type="button" onClick={() => onIr(actual + 1)} disabled={actual === paginas} aria-label={T.paginaSiguiente} title={T.paginaSiguiente} className={claseBoton}>
        <span className={nombre}>{T.siguiente}</span>
        <ChevronRight className="w-4 h-4" aria-hidden />
      </button>
    </nav>
  );
}

function Numeros({ actual, paginas, onIr, pagina, vecinas, className }: Pick<Props, 'actual' | 'paginas' | 'onIr'> & { pagina: string; vecinas: number; className: string }) {
  return (
    <ul className={cn('items-center gap-1 tabular-nums', className)}>
      {numerosDePagina(actual, paginas, vecinas).map((n, i) => (
        <li key={i}>
          {n === null ? (
            <span className="flex items-center justify-center h-9 w-9 text-sm text-slate-500" aria-hidden>
              …
            </span>
          ) : n === actual ? (
            <span aria-current="page" className="flex items-center justify-center h-9 min-w-9 px-2 rounded-lg border border-slate-900 bg-slate-900 text-sm font-bold text-white">
              <span className="sr-only">{pagina} </span>
              {n}
            </span>
          ) : (
            <button type="button" onClick={() => onIr(n)} className={claseBoton}>
              <span className="sr-only">{pagina} </span>
              {n}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
