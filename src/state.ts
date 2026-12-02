import type { Filtros } from './data/types';

export type Estacao = 'verao' | 'inverno';
export type ModoCamera = 'orbital' | 'vista';

export interface AppState {
  andarSelecionado: number | null;
  unidadeSelecionada: string | null;
  filtros: Filtros;
  mostrarStatus: boolean;
  hora: number;
  estacao: Estacao;
  modo: ModoCamera;
}

type Listener = (s: AppState, anterior: AppState) => void;

/**
 * Estado central bem simples (padrão "store"): quem quiser reagir a mudanças
 * se inscreve com subscribe(). Assim a cena 3D e a interface não se conhecem
 * diretamente, só conhecem o estado.
 */
class Store {
  private state: AppState = {
    andarSelecionado: null,
    unidadeSelecionada: null,
    filtros: { quartos: 0, somenteDisponiveis: false },
    mostrarStatus: true,
    hora: 15.5,
    estacao: 'verao',
    modo: 'orbital',
  };
  private listeners = new Set<Listener>();

  get(): AppState {
    return this.state;
  }

  set(parcial: Partial<AppState>): void {
    const anterior = this.state;
    this.state = { ...anterior, ...parcial };
    this.listeners.forEach((l) => l(this.state, anterior));
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

export const store = new Store();
