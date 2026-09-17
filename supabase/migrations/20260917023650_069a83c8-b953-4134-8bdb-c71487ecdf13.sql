ALTER TABLE public.plan_items
ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';

DELETE FROM public.plan_items
WHERE lower(plan_key) IN ('mr', 'modelo_recorrente', 'modelo-recorrente', 'idalina', 'tech', 'crivo', 'afiliado', 'edicao_pj', 'ceisc');

INSERT INTO public.plan_items (plan_key, order_index, text, done, note) VALUES
('crivo', 1, 'Definir roadmap de serviços — quais tipos de sites e sistemas vão entregar', false, ''),
('crivo', 2, 'Estruturar portfólio com os cases que a esposa já tem', false, ''),
('crivo', 3, 'Criar identidade visual e nome consolidado do Crivo', false, ''),
('crivo', 4, 'Definir precificação dos serviços', false, ''),
('crivo', 5, 'Montar proposta padrão para abordagem de clientes', false, ''),
('crivo', 6, 'Primeiro cliente fechado', false, ''),
('crivo', 7, 'Entregar primeiro projeto com qualidade e documentar o processo', false, ''),
('crivo', 8, 'Segundo cliente — com processo refinado', false, ''),
('tech', 1, 'Concluir treinamento "1k em 7 dias" — DevClub (em andamento — aula 7/49)', false, ''),
('tech', 2, 'Publicar primeiro site online', false, ''),
('tech', 3, 'Concluir módulo CSS completo', false, ''),
('tech', 4, 'Concluir módulo JavaScript completo', false, ''),
('tech', 5, 'Concluir módulo Deploy', false, ''),
('tech', 6, 'Concluir módulo Como Vender', false, ''),
('tech', 7, 'Avançar ADS — Introdução à Programação (prioridade 1)', false, ''),
('tech', 8, 'Avançar ADS — Matemática e Lógica (prioridade 2)', false, ''),
('tech', 9, 'Avançar ADS — Redes de Computadores (13% feito)', false, ''),
('tech', 10, 'Avançar ADS — Computação em Nuvem', false, ''),
('afiliado', 1, 'Definir nicho e segmento do público', false, ''),
('afiliado', 2, 'Criar e configurar o grupo no WhatsApp', false, ''),
('afiliado', 3, 'Definir frequência e formato das ofertas', false, ''),
('afiliado', 4, 'Selecionar plataforma de afiliado (Shopee, Hotmart, etc.)', false, ''),
('afiliado', 5, 'Primeira oferta enviada e monitorada', false, ''),
('afiliado', 6, 'Analisar resultado e ajustar frequência', false, ''),
('edicao_pj', 1, 'Primeira entrega concluída', true, ''),
('edicao_pj', 2, 'Manter prazo de 7 dias em cada pacote', false, ''),
('edicao_pj', 3, 'Aprimorar fluxo de edição no DaVinci Resolve', false, ''),
('edicao_pj', 4, 'Estabilizar ritmo de entregas mensais', false, ''),
('edicao_pj', 5, 'Avaliar viabilidade de assumir pacotes maiores conforme a demanda', false, ''),
('ceisc', 1, 'Dominar operação básica solo no turno fixo (em andamento)', false, ''),
('ceisc', 2, 'Mapear todos os fluxos de transmissão usados no Ceisc', false, ''),
('ceisc', 3, 'Aprofundar configurações avançadas do vMix', false, ''),
('ceisc', 4, 'Tornar-se referência técnica interna', false, ''),
('ceisc', 5, 'Documentar processos e criar manual interno', false, '');