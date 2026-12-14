// Búsqueda en el navegador: pide el índice de cada día a /api/teju, se queda con los edictos del ámbito y pide su
// detalle a /api/edicto, ocho a la vez. Avisa de cada paso para que la pantalla pinte los resultados según llegan.
import { MAX_DIAS_RANGO, VERSION_DATOS, diasDelRango, fechaMinima, hoy, sumarDias, type DetalleEdicto, type EdictoIndice, type Fecha, type IndiceDia } from './boe.js';
import { enAmbito, type Ambito } from './teju.js';

export type ModoFechas = 'ultimo' | 'dia' | 'rango' | 'desdeUltima';

export interface PeticionBusqueda {
  ambito: Ambito;
  modo: ModoFechas;
  /** Para «dia» y «rango». */
  desde?: Fecha;
  /** Para «rango». */
  hasta?: Fecha;
}

export interface Avisos {
  /** Días que se van a consultar (con «ultimo», cuando el BOE dice cuál es). */
  onDias: (dias: Fecha[]) => void;
  onIndice: (dia: IndiceDia, delAmbito: EdictoIndice[]) => void;
  onDetalle: (id: string, detalle: DetalleEdicto | null, error?: string) => void;
  /** Un edicto sin encabezado de provincia resultó no ser del ámbito al leerlo. */
  onDescartado: (id: string) => void;
}

export const CONCURRENCIA = 8;
const CLAVE_ULTIMA = 'monitor-boe:ultima-fecha';

/** Última fecha de suplemento consultada con éxito, para «Desde mi última consulta». */
export function ultimaFechaConsultada(): Fecha | null {
  try {
    return localStorage.getItem(CLAVE_ULTIMA);
  } catch {
    return null;
  }
}
export function guardarUltimaFecha(f: Fecha) {
  try {
    const antes = localStorage.getItem(CLAVE_ULTIMA);
    if (!antes || f > antes) localStorage.setItem(CLAVE_ULTIMA, f);
  } catch {
    // Sin almacenamiento: no se recuerda
  }
}

/**
 * Días de «Desde mi última consulta»: del día siguiente a la última fecha consultada hasta hoy. Si ya se consultó
 * hoy, hoy. Nunca antes de los 4 meses de acceso libre ni más de un mes de golpe.
 */
export function diasDesdeUltima(ultima: Fecha | null, h: Fecha = hoy()): Fecha[] | null {
  if (!ultima) return null;
  let desde = ultima >= h ? h : sumarDias(ultima, 1);
  const minimo = fechaMinima(h);
  if (desde < minimo) desde = minimo;
  if (desde < sumarDias(h, -(MAX_DIAS_RANGO - 1))) desde = sumarDias(h, -(MAX_DIAS_RANGO - 1));
  return diasDelRango(desde, h);
}

async function pedirJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal });
  const datos = await r.json().catch(() => null);
  if (!r.ok && !(datos && 'estado' in datos)) throw new Error(datos?.error ?? `Error ${r.status}`);
  return datos as T;
}

/** Ejecuta tareas con un máximo de `n` a la vez. */
async function enParalelo<T>(elementos: T[], n: number, tarea: (x: T) => Promise<void>, signal: AbortSignal) {
  let i = 0;
  const trabajador = async () => {
    while (i < elementos.length && !signal.aborted) await tarea(elementos[i++]);
  };
  await Promise.all(Array.from({ length: Math.min(n, elementos.length) }, trabajador));
}

export async function buscar(p: PeticionBusqueda, avisos: Avisos, signal: AbortSignal): Promise<void> {
  // 1. Días
  let dias: Fecha[];
  const indices = new Map<Fecha, IndiceDia>();
  if (p.modo === 'ultimo' || (p.modo === 'desdeUltima' && !ultimaFechaConsultada())) {
    const dia = await pedirJson<IndiceDia>(`/api/teju?fecha=ultimo&v=${VERSION_DATOS}`, signal);
    dias = [dia.fecha];
    indices.set(dia.fecha, dia);
  } else if (p.modo === 'desdeUltima') {
    dias = diasDesdeUltima(ultimaFechaConsultada()) ?? [hoy()];
  } else if (p.modo === 'rango' && p.desde && p.hasta) {
    dias = diasDelRango(p.desde <= p.hasta ? p.desde : p.hasta, p.desde <= p.hasta ? p.hasta : p.desde);
  } else {
    dias = [p.desde ?? hoy()];
  }
  avisos.onDias(dias);

  // 2. Índices (los días van en orden aunque lleguen desordenados) y detalles según se conocen los edictos
  const pendientes: EdictoIndice[] = [];
  let leyendoIndices = true;
  let despertar: (() => void) | null = null;
  const avisar = () => {
    despertar?.();
    despertar = null;
  };

  const leerIndices = enParalelo(
    dias,
    3,
    async (fecha) => {
      let dia = indices.get(fecha);
      if (!dia) {
        try {
          dia = await pedirJson<IndiceDia>(`/api/teju?fecha=${fecha}&v=${VERSION_DATOS}`, signal);
        } catch (e) {
          if (signal.aborted) return;
          dia = { fecha, estado: 'error', numeroBoe: null, edictos: [], mensaje: e instanceof Error ? e.message : String(e) };
        }
      }
      if (signal.aborted) return;
      // Sin encabezado de provincia se lee el edicto para ver su campo «Provincia:»
      const delAmbito = dia.edictos.filter((e) => enAmbito(e, p.ambito) || (p.ambito !== 'espana' && !e.provincia));
      if (dia.estado === 'ok') guardarUltimaFecha(dia.fecha);
      avisos.onIndice(dia, delAmbito);
      pendientes.push(...delAmbito);
      avisar();
    },
    signal,
  ).finally(() => {
    leyendoIndices = false;
    avisar();
  });

  const leerDetalle = async (e: EdictoIndice) => {
    try {
      const d = await pedirJson<DetalleEdicto>(`/api/edicto?id=${e.id}&fecha=${e.fecha}&v=${VERSION_DATOS}`, signal);
      if (signal.aborted) return;
      if (!enAmbito(e, p.ambito, d.provincia)) return avisos.onDescartado(e.id);
      avisos.onDetalle(e.id, d);
    } catch (err) {
      if (signal.aborted) return;
      avisos.onDetalle(e.id, null, err instanceof Error ? err.message : String(err));
    }
  };

  // Trabajadores que toman edictos de la cola mientras haya o mientras falten índices por llegar
  const trabajador = async () => {
    while (!signal.aborted) {
      const e = pendientes.shift();
      if (e) {
        await leerDetalle(e);
        continue;
      }
      if (!leyendoIndices) return;
      await new Promise<void>((r) => {
        const anterior = despertar;
        despertar = () => {
          anterior?.();
          r();
        };
      });
    }
  };
  await Promise.all([leerIndices, ...Array.from({ length: CONCURRENCIA }, trabajador)]);
}
