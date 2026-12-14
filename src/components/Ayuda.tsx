// Botón «?» con una explicación que se abre al pulsarlo. Sirve a quien no es especialista sin llenar la pantalla
// de párrafos fijos que estorban a quien ya lo sabe. Se cierra al pulsar fuera o con Escape.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '../lib/utils';

export function Ayuda({ children, etiqueta, className }: { children: ReactNode; etiqueta: string; className?: string }) {
  const [abierta, setAbierta] = useState(false);
  const caja = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierta(false);
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAbierta(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierta]);

  return (
    <span ref={caja} className={cn('relative inline-flex align-middle', className)}>
      <button
        type="button"
        onClick={(e) => {
          // Dentro de una etiqueta de casilla, no debe marcarla
          e.preventDefault();
          e.stopPropagation();
          setAbierta(!abierta);
        }}
        aria-label={etiqueta}
        aria-expanded={abierta}
        aria-controls={id}
        className={cn(
          'w-4 h-4 rounded-full border text-[10px] font-bold leading-none grid place-items-center cursor-pointer transition-colors',
          abierta ? 'bg-slate-900 border-slate-900 text-white' : 'border-slate-300 text-slate-500 hover:border-slate-500 hover:text-slate-800'
        )}
      >
        ?
      </button>
      {abierta && (
        <span
          id={id}
          role="note"
          onClick={(e) => {
            // Leer la ayuda dentro de una casilla no debe marcarla
            e.preventDefault();
            e.stopPropagation();
          }}
          className="absolute left-0 top-6 z-30 w-72 max-w-[80vw] p-3 rounded-lg border border-slate-200 bg-white shadow-lg text-xs font-normal normal-case tracking-normal text-slate-700 leading-relaxed"
        >
          {children}
        </span>
      )}
    </span>
  );
}
