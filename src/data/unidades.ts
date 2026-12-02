import raw from './unidades.json';
import type { Filtros, Status, Unidade } from './types';

export const UNIDADES = raw as Unidade[];
export const TOTAL_ANDARES = 15;

const porId = new Map(UNIDADES.map((u) => [u.id, u]));

export function getUnidade(id: string): Unidade | undefined {
  return porId.get(id);
}

export function unidadesDoAndar(andar: number): Unidade[] {
  return UNIDADES.filter((u) => u.andar === andar).sort((a, b) => a.final - b.final);
}

export function passaFiltro(u: Unidade, f: Filtros): boolean {
  if (f.quartos !== 0 && u.quartos !== f.quartos) return false;
  if (f.somenteDisponiveis && u.status !== 'disponivel') return false;
  return true;
}

export const STATUS_INFO: Record<Status, { rotulo: string; cor: string }> = {
  disponivel: { rotulo: 'Disponível', cor: '#2f9e62' },
  reservado: { rotulo: 'Reservado', cor: '#e2a323' },
  vendido: { rotulo: 'Vendido', cor: '#cf4b40' },
};

export function formatarArea(m2: number): string {
  return `${m2.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m²`;
}
