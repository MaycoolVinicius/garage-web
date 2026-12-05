export type TipoItem = 'PECA' | 'SERVICO';

export interface TokenResponse {
  token: string;
  expiraEm: string;
}

export interface PecaRequest {
  descricao: string;
  codigo: string | null;
  quantidade: number;
  custoUnitario: number;
  valorUnitario: number;
  numeroNota: string | null;
}

export interface ServicoRequest {
  descricao: string;
  quantidade: number;
  valorUnitario: number;
}

export interface OrdemServicoRequest {
  nomeCliente: string;
  telefone: string;
  placa: string;
  modelo: string | null;
  km: number | null;
  observacoes: string | null;
  pecas: PecaRequest[];
  servicos: ServicoRequest[];
}

export interface ItemResponse {
  tipo: TipoItem;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  subtotal: number;
  codigo: string | null;
  custoUnitario: number | null;
  numeroNota: string | null;
}

export interface OrdemServicoResponse {
  id: number;
  nomeCliente: string;
  telefone: string;
  placa: string;
  modelo: string | null;
  km: number | null;
  observacoes: string | null;
  dataAbertura: string;
  itens: ItemResponse[];
  valorTotal: number;
  custoTotal: number;
  lucro: number;
}

export interface OrdemServicoResumo {
  id: number;
  nomeCliente: string;
  placa: string;
  dataAbertura: string;
  valorTotal: number;
}

export interface ConfiguracaoOficina {
  nome: string;
  razaoSocial: string | null;
  cnpj: string | null;
  endereco: string | null;
  telefone: string | null;
  email: string | null;
  logo: string | null;
}

export interface ConfiguracaoRequest {
  nome: string;
  razaoSocial: string;
  cnpj: string;
  endereco: string;
  telefone: string;
  email: string;
}
