// Pie de página: de quién es la aplicación y dónde está su código.
import { VERSION } from '../lib/version';

const REPOSITORIO = 'https://github.com/ariaslombardero/Monitor-BOE';

export function Pie({ idioma }: { idioma: 'castellano' | 'gallego' }) {
  const gl = idioma === 'gallego';
  const enlace = 'font-semibold text-slate-500 hover:text-marca hover:underline';
  return (
    <div className="px-4 space-y-1">
      <p>
        Monitor BOE · Versión {VERSION} · {gl ? 'Desenvolvido con IA xerativa' : 'Desarrollado con IA generativa'}
      </p>
      <p>
        {gl ? 'Proxecto persoal e demo pública de' : 'Proyecto personal y demo pública de'}{' '}
        <a href="https://ariaslombardero.es/" target="_blank" rel="noopener noreferrer" className={enlace}>
          Jose Antonio Arias Lombardero
        </a>{' '}
        · {gl ? 'Non é un servizo oficial de ningunha administración' : 'No es un servicio oficial de ninguna administración'}
      </p>
      <p>
        <a href={REPOSITORIO} target="_blank" rel="noopener noreferrer" className={enlace}>
          {gl ? 'Código aberto en GitHub' : 'Código abierto en GitHub'}
        </a>{' '}
        · {gl ? 'Licenza MIT' : 'Licencia MIT'}
      </p>
    </div>
  );
}
