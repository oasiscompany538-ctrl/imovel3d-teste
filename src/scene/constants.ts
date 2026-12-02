import type { Final } from '../data/types';

/**
 * Convenção de eixos (metros):
 *  +X = leste, -X = oeste, -Z = norte, +Z = sul, +Y = cima.
 */
export const ANDARES = 15;
export const TERREO_ALTURA = 4.5; // pilotis com pé-direito duplo
export const PE_DIREITO = 3.0;
export const LAJE = 0.25;
export const LARGURA = 28; // leste-oeste
export const PROFUNDIDADE = 22; // norte-sul
export const VARANDA_PROF = 1.8;
export const VARANDA_LARG = 6;
export const ALTURA_OLHOS = 1.6;

/** Cota (y) do piso do andar n (1..15). */
export function baseAndar(n: number): number {
  return TERREO_ALTURA + (n - 1) * PE_DIREITO;
}
export const ALTURA_COBERTURA = baseAndar(ANDARES + 1);

export interface GeometriaUnidade {
  /** +1 = fachada leste, -1 = fachada oeste */
  lado: 1 | -1;
  /** -1 = lateral norte, +1 = lateral sul */
  lateral: 1 | -1;
  zMin: number;
  zMax: number;
  zCentro: number;
}

/** Final 01: NE | 02: SE | 03: SO | 04: NO */
export function geometriaUnidade(final: Final): GeometriaUnidade {
  const lado = final <= 2 ? 1 : -1;
  const lateral = final === 1 || final === 4 ? -1 : 1;
  const zMin = lateral === -1 ? -PROFUNDIDADE / 2 : 0;
  const zMax = lateral === -1 ? 0 : PROFUNDIDADE / 2;
  return { lado, lateral, zMin, zMax, zCentro: (zMin + zMax) / 2 };
}

export const FINAIS: Final[] = [1, 2, 3, 4];

export const CORES = {
  concreto: '#ece7de',
  estrutura: '#f7f4ee',
  neutroUnidade: '#ddd5c7',
  foraFiltro: '#9fa3a6',
};
