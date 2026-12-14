// Ventana modal con el mismo diseño que la «Guía de uso» del Analizador de ayudas. Escape y el fondo la cierran.
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/utils';

export function Ventana({
  abierta,
  onCambiar,
  titulo,
  icono,
  cerrar,
  ancho = 'max-w-2xl',
  children,
}: {
  abierta: boolean;
  onCambiar: (v: boolean) => void;
  titulo: string;
  icono?: ReactNode;
  cerrar: string;
  ancho?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={abierta} onOpenChange={onCambiar}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 animate-in fade-in duration-200" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%] w-[95%] bg-white rounded-2xl shadow-2xl z-50 overflow-hidden outline-none animate-in zoom-in-95 duration-200',
            ancho
          )}
        >
          <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <Dialog.Title className="text-lg font-bold text-slate-900 flex items-center gap-2">
              {icono}
              {titulo}
            </Dialog.Title>
            <Dialog.Close className="p-2 hover:bg-slate-200 rounded-full transition-colors cursor-pointer" aria-label={cerrar}>
              <X className="w-5 h-5 text-slate-500" />
            </Dialog.Close>
          </div>
          <div className="p-6 sm:p-8 overflow-y-auto max-h-[70vh]">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
