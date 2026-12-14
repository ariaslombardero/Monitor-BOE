// Ventana «Mi lista»: la lista de deudores para el cruce. Se pega o se importa (CSV, TXT o Excel), se lee en el
// navegador y se guarda solo aquí.
import { ShieldCheck, Trash2, Upload, UserCheck } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { textos, type Idioma } from '../lib/i18n';
import { leerLista, type Vigilado } from '../lib/vigilancia';
import { claseBotonPrincipal, claseCampo } from './Segmentado';
import { Ventana } from './Ventana';

/** Texto de un archivo: las hojas de cálculo se pasan a líneas separadas por punto y coma. */
async function textoDeArchivo(f: File): Promise<string> {
  if (/\.xlsx$/i.test(f.name)) {
    const { default: leerXlsx } = await import('read-excel-file/browser');
    const hojas = await leerXlsx(f);
    return hojas.flatMap((h) => h.data.map((fila) => fila.map((c) => (c == null ? '' : String(c))).join(';'))).join('\n');
  }
  return f.text();
}

export function ListaVigilancia({
  abierta,
  onCambiar,
  lista,
  onGuardar,
  idioma,
}: {
  abierta: boolean;
  onCambiar: (v: boolean) => void;
  lista: Vigilado[];
  onGuardar: (l: Vigilado[]) => void;
  idioma: Idioma;
}) {
  const T = textos(idioma);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const archivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (abierta) {
      setTexto(lista.map((v) => v.original).join('\n'));
      setError(null);
    }
  }, [abierta, lista]);

  const leida = useMemo(() => leerLista(texto), [texto]);

  return (
    <Ventana abierta={abierta} onCambiar={onCambiar} titulo={T.listaTitulo} icono={<UserCheck className="w-5 h-5 text-[#da291c]" />} cerrar={T.cerrar}>
      <p className="text-sm text-slate-600 mb-3 flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        {T.listaAyuda}
      </p>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={`${T.listaPegar}\n12345678Z\nB27000009;EMPRESA EJEMPLO SL\nPÉREZ GÓMEZ, MARÍA`}
        rows={10}
        className={`${claseCampo} font-mono text-xs`}
        aria-label={T.listaPegar}
        spellCheck={false}
      />
      <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
        <span className="text-slate-600">{leida.length ? T.listaLeidos(leida.length, leida.filter((v) => v.nif).length) : T.listaVacia}</span>
        {error && <span className="text-red-700">{error}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-4">
        <button
          type="button"
          className={claseBotonPrincipal}
          onClick={() => {
            onGuardar(leida);
            onCambiar(false);
          }}
        >
          {T.listaGuardar}
        </button>
        <button type="button" onClick={() => archivo.current?.click()} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
          <Upload className="w-4 h-4" />
          {T.listaImportar}
        </button>
        <input
          ref={archivo}
          type="file"
          accept=".csv,.txt,.tsv,.xlsx,text/csv,text/plain"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              setError(null);
              setTexto(await textoDeArchivo(f));
            } catch {
              setError(T.listaErrorArchivo);
            }
          }}
        />
        {lista.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setTexto('');
              onGuardar([]);
            }}
            className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-red-700 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {T.listaBorrar}
          </button>
        )}
      </div>
    </Ventana>
  );
}
