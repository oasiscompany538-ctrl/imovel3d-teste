export type Status = 'disponivel' | 'reservado' | 'vendido';
export type Orientacao = 'nascente' | 'poente';
export type TipoPlanta = 'A' | 'B';
export type Final = 1 | 2 | 3 | 4;

export interface Unidade {
  id: string;
  numero: string;
  andar: number;
  final: Final;
  tipo: TipoPlanta;
  areaPrivativa: number;
  quartos: number;
  suites: number;
  vagas: number;
  orientacao: Orientacao;
  fachada: 'leste' | 'oeste';
  lateral: 'norte' | 'sul';
  vista: string;
  status: Status;
}

export interface Filtros {
  /** 0 = todos */
  quartos: 0 | 2 | 3;
  somenteDisponiveis: boolean;
}
