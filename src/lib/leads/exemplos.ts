/**
 * Leads de exemplo para o kanban funcionar antes do banco existir.
 * Todas as redes e pessoas aqui são fictícias. Sai quando o Supabase entrar.
 */
import type { Lead } from "@/lib/domain/leads";
import type { Etapa } from "@/lib/domain/etapas";

type Semente = Pick<Lead, "rede" | "segmento" | "cidade" | "uf" | "unidades" | "nota" | "etapa"> & {
  decisor: string;
  cargo: string;
  diasNaEtapa: number;
};

const SEMENTES: Semente[] = [
  {
    rede: "Exemplo Açaí",
    segmento: "Alimentação",
    cidade: "Belo Horizonte",
    uf: "MG",
    unidades: 85,
    nota: 88,
    etapa: "lista",
    decisor: "Pessoa A",
    cargo: "Diretor de expansão",
    diasNaEtapa: 0,
  },
  {
    rede: "Exemplo Lavanderia",
    segmento: "Serviços",
    cidade: "Curitiba",
    uf: "PR",
    unidades: 42,
    nota: 76,
    etapa: "lista",
    decisor: "Pessoa B",
    cargo: "CEO",
    diasNaEtapa: 0,
  },
  {
    rede: "Exemplo Idiomas",
    segmento: "Educação",
    cidade: "São Paulo",
    uf: "SP",
    unidades: 120,
    nota: 91,
    etapa: "lista",
    decisor: "Pessoa C",
    cargo: "Gerente de expansão",
    diasNaEtapa: 1,
  },
  {
    rede: "Exemplo Estética",
    segmento: "Beleza",
    cidade: "Goiânia",
    uf: "GO",
    unidades: 30,
    nota: 64,
    etapa: "email_1",
    decisor: "Pessoa D",
    cargo: "Sócia",
    diasNaEtapa: 2,
  },
  {
    rede: "Exemplo Pet",
    segmento: "Pet",
    cidade: "Campinas",
    uf: "SP",
    unidades: 55,
    nota: 82,
    etapa: "email_1",
    decisor: "Pessoa E",
    cargo: "Diretor comercial",
    diasNaEtapa: 1,
  },
  {
    rede: "Exemplo Burger",
    segmento: "Alimentação",
    cidade: "Recife",
    uf: "PE",
    unidades: 23,
    nota: 70,
    etapa: "whatsapp_1",
    decisor: "Pessoa F",
    cargo: "Fundador",
    diasNaEtapa: 3,
  },
  {
    rede: "Exemplo Fit",
    segmento: "Saúde",
    cidade: "Florianópolis",
    uf: "SC",
    unidades: 67,
    nota: 85,
    etapa: "ligacao",
    decisor: "Pessoa G",
    cargo: "Head de expansão",
    diasNaEtapa: 1,
  },
  {
    rede: "Exemplo Óculos",
    segmento: "Varejo",
    cidade: "Salvador",
    uf: "BA",
    unidades: 140,
    nota: 93,
    etapa: "email_2",
    decisor: "Pessoa H",
    cargo: "Diretora de marketing",
    diasNaEtapa: 4,
  },
  {
    rede: "Exemplo Sorvetes",
    segmento: "Alimentação",
    cidade: "Fortaleza",
    uf: "CE",
    unidades: 38,
    nota: 72,
    etapa: "whatsapp_2",
    decisor: "Pessoa I",
    cargo: "CEO",
    diasNaEtapa: 2,
  },
  {
    rede: "Exemplo Odonto",
    segmento: "Saúde",
    cidade: "Ribeirão Preto",
    uf: "SP",
    unidades: 210,
    nota: 95,
    etapa: "reuniao_marcada",
    decisor: "Pessoa J",
    cargo: "Diretor de expansão",
    diasNaEtapa: 1,
  },
  {
    rede: "Exemplo Kids",
    segmento: "Educação",
    cidade: "Porto Alegre",
    uf: "RS",
    unidades: 48,
    nota: 80,
    etapa: "proposta_enviada",
    decisor: "Pessoa K",
    cargo: "Sócia",
    diasNaEtapa: 5,
  },
];

const DIA_MS = 24 * 60 * 60 * 1000;

export function leadsDeExemplo(agora: Date = new Date()): Lead[] {
  return SEMENTES.map((s, i) => {
    const desde = new Date(agora.getTime() - s.diasNaEtapa * DIA_MS - i * 3600_000).toISOString();
    const slug = s.rede.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\W+/g, "");
    return {
      id: `exemplo-${i + 1}`,
      rede: s.rede,
      segmento: s.segmento,
      cidade: s.cidade,
      uf: s.uf,
      unidades: s.unidades,
      investimentoFranqueado: "R$ 150 mil a R$ 300 mil",
      anunciaFranquia: i % 2 === 0,
      linkAnuncio: null,
      site: `https://${slug}.exemplo.com.br`,
      paginaFranquia: null,
      whatsapp: null,
      emailExpansao: `expansao@${slug}.exemplo.com.br`,
      decisor: s.decisor,
      cargo: s.cargo,
      nota: s.nota,
      motivoNota: "Exemplo: anuncia franquia e tem time comercial.",
      fonte: "Frank",
      funil: "prospeccao",
      etapa: s.etapa as Etapa,
      etapaDesde: desde,
      criadoPor: "Frank",
      criadoEm: desde,
      proximoPasso: null,
      proximoPassoEm: null,
      naoContatar: false,
      naoContatarEm: null,
      motivoDescarte: null,
      voltarEm: null,
    };
  });
}
