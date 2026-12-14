// «Guía de uso», con el mismo formato que la de la Calculadora LCSP: receta rápida, secciones en dos columnas y
// glosario.
import { BookA, HelpCircle, ListTodo } from 'lucide-react';
import { guia, textos, type Idioma } from '../lib/i18n';
import { Ventana } from './Ventana';

function Puntos({ puntos }: { puntos: string[] }) {
  return (
    <ul className="space-y-2">
      {puntos.map((p) => (
        <li key={p} className="flex gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#da291c] mt-2 shrink-0" />
          <span className="text-sm text-slate-600">{p}</span>
        </li>
      ))}
    </ul>
  );
}

export function GuiaUso({ abierta, onCambiar, idioma }: { abierta: boolean; onCambiar: (v: boolean) => void; idioma: Idioma }) {
  const T = textos(idioma);
  const { recetas, secciones, glosario } = guia(idioma);
  return (
    <Ventana abierta={abierta} onCambiar={onCambiar} titulo={T.guia} icono={<HelpCircle className="w-5 h-5 text-[#da291c]" />} cerrar={T.cerrar} ancho="max-w-3xl">
      <section className="mb-8 p-5 bg-red-50/60 border border-red-100 rounded-xl">
        <h4 className="text-xs font-bold text-[#da291c] uppercase tracking-widest mb-3 flex items-center gap-1.5">
          <ListTodo className="w-3.5 h-3.5" />
          {recetas.titulo}
        </h4>
        <Puntos puntos={recetas.puntos} />
      </section>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {secciones.map((s) => (
          <section key={s.titulo}>
            <h4 className="text-xs font-bold text-[#da291c] uppercase tracking-widest mb-3">{s.titulo}</h4>
            <Puntos puntos={s.puntos} />
          </section>
        ))}
      </div>
      <section className="mt-8 p-5 bg-white border border-slate-200 rounded-xl">
        <h4 className="text-xs font-bold text-[#da291c] uppercase tracking-widest mb-3 flex items-center gap-1.5">
          <BookA className="w-3.5 h-3.5" />
          {glosario.titulo}
        </h4>
        <Puntos puntos={glosario.puntos} />
      </section>
      <p className="mt-6 text-xs text-slate-500">{T.avisoApoyo}</p>
    </Ventana>
  );
}
