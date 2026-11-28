/**
 * Onde os leads ficam guardados. Hoje é o navegador (localStorage), para o
 * kanban funcionar antes do banco existir. Quando o Supabase entrar, só
 * este arquivo muda: a tela fala com a interface `RepositorioLeads`.
 *
 * O localStorage pode falhar (aba anônima, dados bloqueados). Por isso toda
 * leitura e escrita fica em try/catch e o quadro cai nos leads de exemplo.
 */
import type { Lead, MudancaEtapa } from "@/lib/domain/leads";
import { leadsDeExemplo } from "./exemplos";

export interface RepositorioLeads {
  listar(): Lead[];
  salvar(lead: Lead, historico?: MudancaEtapa): void;
  historico(leadId: string): MudancaEtapa[];
  /** volta para os leads de exemplo (só no modo sem banco) */
  reiniciar(): Lead[];
}

const CHAVE_LEADS = "garden:leads:v1";
const CHAVE_HISTORICO = "garden:historico:v1";

function ler<T>(chave: string): T | null {
  try {
    const bruto = window.localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    window.localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // sem armazenamento: a mudança vale só até recarregar a página
  }
}

export function repositorioLocal(): RepositorioLeads {
  let leads = ler<Lead[]>(CHAVE_LEADS) ?? leadsDeExemplo();
  let historico = ler<MudancaEtapa[]>(CHAVE_HISTORICO) ?? [];

  return {
    listar: () => leads,
    salvar(lead, mudanca) {
      leads = leads.map((l) => (l.id === lead.id ? lead : l));
      gravar(CHAVE_LEADS, leads);
      if (mudanca) {
        historico = [...historico, mudanca];
        gravar(CHAVE_HISTORICO, historico);
      }
    },
    historico: (leadId) => historico.filter((h) => h.leadId === leadId).reverse(),
    reiniciar() {
      leads = leadsDeExemplo();
      historico = [];
      gravar(CHAVE_LEADS, leads);
      gravar(CHAVE_HISTORICO, historico);
      return leads;
    },
  };
}
