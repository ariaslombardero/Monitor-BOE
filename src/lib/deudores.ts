// Deudores de un edicto: uno casi siempre, dos cuando el concurso es de una pareja y alguno más entre sociedades.
// La ficha, el visor, el TXT, el Excel y los informes los toman de aquí, para que todos digan lo mismo.
import type { Deudor, DetalleEdicto } from './boe.js';
import { avisoNoValido } from './nif.js';

type DatosDeudor = Pick<DetalleEdicto, 'deudor' | 'nif' | 'nifNoValido' | 'nifParcial'> & { deudores?: Deudor[] };

/** Siempre al menos uno, aunque no se haya detectado nada. Vale también para una respuesta guardada sin la lista. */
export function deudoresDe(d: DatosDeudor): Deudor[] {
  if (d.deudores?.length) return d.deudores;
  const nif = d.nif ?? d.nifNoValido ?? d.nifParcial;
  return [{ nombre: d.deudor, nif, control: d.nif ? 'valido' : d.nifNoValido ? 'no_valido' : d.nifParcial ? 'parcial' : null }];
}

/** Nombres para el TXT, el Excel y los informes. Con varios: «ANA PROBA; XOAN EXEMPLO». */
export function textoDeudor(d: DatosDeudor | null): string | null {
  if (!d) return null;
  const nombres = deudoresDe(d).map((x) => x.nombre);
  return nombres.some(Boolean) ? nombres.map((n) => n ?? '—').join('; ') : null;
}

/** CIF/DNI/NIE en el mismo orden que los nombres: válido, con el control equivocado (avisado) o tapado por el juzgado. */
export function textoNif(d: DatosDeudor | null): string | null {
  if (!d) return null;
  const nifs = deudoresDe(d).map(({ nif, control }) => (!nif ? null : control === 'no_valido' ? avisoNoValido(nif) : control === 'parcial' ? `${nif} (parcial)` : nif));
  return nifs.some(Boolean) ? nifs.map((n) => n ?? '—').join('; ') : null;
}
