-- Quadro Comercial: etapas "Novo lead" (quem respondeu com interesse) e
-- "Perdido" (lead que não fechou, com motivo). Ver src/lib/domain/etapas.ts.

alter type public.etapa add value if not exists 'novo_lead' before 'reuniao_marcada';
alter type public.etapa add value if not exists 'perdido' after 'descartado';
