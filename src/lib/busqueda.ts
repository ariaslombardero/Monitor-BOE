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
  /** Días que se van a consultar. `retrocedido`: el último suplemento no tenía edictos del ámbito y se ha ido hacia atrás. */
  onDias: (dias: Fecha[], retrocedido: boolean) => void;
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
 * Último día leído sin que falle ninguno anterior. Si el 17 falla y el 18 no, se queda en el 16: así «Desde mi última
 * consulta» vuelve a pedir el 17 en vez de darlo por visto.
 */
export function ultimaSinFallos(dias: Array<Pick<IndiceDia, 'fecha' | 'estado'> | undefined>): Fecha | null {
  let ultima: Fecha | null = null;
  for (const d of dias) {
    if (!d || d.estado === 'error' || d.estado === 'formato_desconocido') break;
    if (d.estado === 'ok') ultima = d.fecha;
  }
  return ultima;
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

/** Días que se retrocede como mucho. En 4 meses, lo más que pasó Lugo sin edictos fueron 14 días. */
const MAX_RETROCESO = 30;

/**
 * Último suplemento y, si no tiene edictos del ámbito (casi todos los sábados, en Galicia), los anteriores hasta el
 * primero que los tenga. Devuelve todos los días leídos, en orden. Se para si un día no se puede leer: seguir sería
 * saltarse edictos sin decirlo.
 */
export async function leerHastaConEdictos(leer: (fecha: Fecha | 'ultimo') => Promise<IndiceDia>, ambito: Ambito, minimo: Fecha = fechaMinima()): Promise<IndiceDia[]> {
  const parar = (d: IndiceDia) => (d.estado !== 'ok' && d.estado !== 'sin_suplemento') || d.edictos.some((e) => enAmbito(e, ambito));
  const ultimo = await leer('ultimo');
  const dias = [ultimo];
  if (parar(ultimo)) return dias;
  while (dias.length <= MAX_RETROCESO) {
    // Lo normal es que baste con el día anterior; si no, de tres en tres para no hacer esperar
    const lote = Array.from({ length: dias.length === 1 ? 1 : 3 }, (_, i) => sumarDias(dias[0].fecha, -1 - i)).filter((f) => f >= minimo);
    if (!lote.length) break;
    for (const d of await Promise.all(lote.map(leer))) {
      dias.unshift(d);
      if (parar(d)) return dias;
    }
  }
  return dias;
}

export async function buscar(p: PeticionBusqueda, avisos: Avisos, signal: AbortSignal): Promise<void> {
  // 1. Días
  let dias: Fecha[];
  const indices = new Map<Fecha, IndiceDia>();
  let retrocedido = false;
  /** Un fallo al leer un día es un estado de ese día: no detiene la búsqueda. */
  const leerDia = async (fecha: Fecha): Promise<IndiceDia> => {
    try {
      return await pedirJson<IndiceDia>(`/api/teju?fecha=${fecha}&v=${VERSION_DATOS}`, signal);
    } catch (e) {
      if (signal.aborted) throw e;
      return { fecha, estado: 'error', numeroBoe: null, edictos: [], mensaje: e instanceof Error ? e.message : String(e) };
    }
  };
  if (p.modo === 'ultimo' || (p.modo === 'desdeUltima' && !ultimaFechaConsultada())) {
    const leidos = await leerHastaConEdictos((f) => (f === 'ultimo' ? pedirJson<IndiceDia>(`/api/teju?fecha=ultimo&v=${VERSION_DATOS}`, signal) : leerDia(f)), p.ambito);
    dias = leidos.map((d) => d.fecha);
    for (const d of leidos) indices.set(d.fecha, d);
    retrocedido = leidos.length > 1;
  } else if (p.modo === 'desdeUltima') {
    dias = diasDesdeUltima(ultimaFechaConsultada()) ?? [hoy()];
  } else if (p.modo === 'rango' && p.desde && p.hasta) {
    dias = diasDelRango(p.desde <= p.hasta ? p.desde : p.hasta, p.desde <= p.hasta ? p.hasta : p.desde);
  } else {
    dias = [p.desde ?? hoy()];
  }
  avisos.onDias(dias, retrocedido);

  // 2. Índices (los días van en orden aunque lleguen desordenados) y detalles según se conocen los edictos
  const pendientes: EdictoIndice[] = [];
  const leidosPorDia = new Map<Fecha, IndiceDia>();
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
      const dia = indices.get(fecha) ?? (await leerDia(fecha).catch(() => null));
      if (!dia || signal.aborted) return;
      // Sin encabezado de provincia se lee el edicto para ver su campo «Provincia:»
      const delAmbito = dia.edictos.filter((e) => enAmbito(e, p.ambito) || (p.ambito !== 'espana' && !e.provincia));
      leidosPorDia.set(dia.fecha, dia);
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
  // Al terminar, no antes: una búsqueda cancelada no cuenta como consultada
  const ultima = signal.aborted ? null : ultimaSinFallos(dias.map((f) => leidosPorDia.get(f)));
  if (ultima) guardarUltimaFecha(ultima);
}
