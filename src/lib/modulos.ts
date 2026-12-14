/**
 * Módulos do Garden. O Garden é a central do Nathan e cada área da vida vira
 * um módulo; o CRM de prospecção da MIDIE é o primeiro. A tela inicial (`/`)
 * desenha um cartão para cada item desta lista, na ordem em que aparecem.
 *
 * Para criar um módulo: faça as telas dele e acrescente um item aqui.
 */
import { Handshake, type LucideIcon } from "lucide-react";

export type Modulo = {
  id: string;
  nome: string;
  descricao: string;
  /** tela em que o módulo abre */
  href: string;
  icone: LucideIcon;
};

export const MODULOS: Modulo[] = [
  {
    id: "crm",
    nome: "CRM",
    descricao: "Prospecção da MIDIE: redes, leads, cadência e e-mails.",
    href: "/dashboard",
    icone: Handshake,
  },
];
