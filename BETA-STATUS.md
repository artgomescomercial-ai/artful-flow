# Beta: trabalho em andamento

Esta branch é um rascunho técnico e não deve ser publicada nem usada com dados reais.

Inclui uma primeira tela de autenticação e exige sessão nas funções de IA. Isso, por si só, não protege as tabelas do banco atual: as migrações existentes permitem acesso público.

Antes de usar: migrar dados existentes para um usuário escolhido de forma explícita; aplicar isolamento por usuário no banco e revisar todas as políticas; adaptar as chaves únicas por usuário e os upserts; implementar persistência offline e fila de sincronização com resolução de conflitos; permitir registrar comida sem IA; implementar instalação PWA; testar autorização com contas diferentes e testar sincronização e recuperação offline em ambos dispositivos.

Não aplicar mudanças no banco ativo antes de um backup e de validar a migração em ambiente separado.
