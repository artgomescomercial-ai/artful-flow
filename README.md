# Artful Flow

Crie um aplicativo web chamado "Projeto Art" — um sistema pessoal de acompanhamento de hábitos, ritual matinal, alter ego com IA e desenvolvimento profissional.

Design: Dark mode elegante. Paleta: fundo #0d1117, superfícies #161b22 e #21262d, accent azul #3266ad, roxo #7F77DD, verde #1D9E75. Tipografia limpa, bordas suaves, cards com border sutil. Mobile-first.

Navegação: 5 abas fixas na base — Hoje | A Voz | Semana | Banco | Planos.

ABA: HOJE Header com data atual + pill "Sem café: dia X" + pill "X/7 hábitos hoje".

Seção Ritual Matinal:

Opção 1: cronômetro ajustável (5–30 min) com alarme sonoro ao final (para escrita no caderno físico)

Opção 2: campo de texto livre para escrever direto no app

Após escrita: lista de tarefas do dia (adicionar/marcar/remover)

Quando concluído: exibe banner verde com escrita salva e botão "editar"

Checklist de 7 hábitos diários (marcar/desmarcar, persiste no dia):

Sono até 23:30 🌙

Sem café ☕

Treino 💪

Ritual matinal ✍️

Estudo / Build 💻

Alimentação limpa 🥗

Pureza 🤍

Seção Fechar o dia:

Campo "Como foi o dia?"

Campo "Pelo que sou grato?"

Rating de energia 1–5

Botão "Fechar o dia"

ABA: A VOZ (Alter Ego com IA) Card premium com fundo escuro gradiente (#0e1628 → #141d35), borda azul sutil, brilho no topo.

Header do card: avatar circular com gradiente azul-roxo + ícone de estrela, nome "Art — Versão Ideal", subtítulo "Alter ego · Mentor · Guia interno", badge verde "Ativo".

Estado vazio: ícone espelho, texto explicativo, botão "Ouvir a voz do alter ego".

Estado loading: 3 dots animados pulsando.

Estado com mensagem: texto da IA renderizado em branco suave, rodapé com horário de geração + botão "Gerar novamente".

Chamada à API Anthropic (claude-sonnet-4-6) com system prompt que define o alter ego como a melhor versão do usuário: disciplinado, espiritualmente fundado em Deus, saudável, cocriador, bom marido e filho. A IA lê os hábitos do dia, dias sem café, escrita matinal e progresso nos planos — e fala diretamente ao usuário (segunda pessoa), de forma honesta e encorajadora, máximo 200 palavras, terminando com uma direção concreta para as próximas horas.

ABA: SEMANA Grid 7 colunas (Seg a Dom) × 7 hábitos. Células: verde com ✓ se feito, vermelho suave se dia passou sem fazer, cinza se ainda não chegou. Coluna do dia atual com outline azul. Score cards: checks feitos, % da semana, dias sem café.

ABA: BANCO Banco de conhecimento com duas categorias: Fé (verde) e Cocriação (roxo). Cards com tag colorida, fonte, título e descrição. Ordem: mais recente primeiro. Botão "+ Novo" abre formulário inline. Pré-populado com 5 entradas de exemplo.

ABA: PLANOS Duas checklists com barra de progresso:

MR / Audiovisual (7 itens):

Reassistir o curso MR focando no processo completo

Mapear cada etapa do fluxo sem pular nenhuma

Construir roteiro completo antes de qualquer captação

Definir cliente de baixa complexidade pra começar

Gravar VSL com sócio

Fechar 1º contrato com 50% de entrada

Comprar adaptador de lente com receita do 1º cliente

Trilha Tech — Python + n8n (8 itens):

Instalar Python 3 + VS Code

Semana 1 — Variáveis, strings, condicionais

Semana 2 — Listas, loops e funções

Primeiro script pessoal funcionando

Instalar e explorar n8n

Primeira automação real entregue

Integrar API de IA em fluxo n8n

Primeiro projeto pago de automação

Persistência: Supabase para salvar todos os dados por data (logs diários, hábitos, escrita, tarefas, fechamento noturno, mensagem do alter ego, planos, banco de conhecimento, contador de café).

Stack: React + Tailwind + Supabase + Anthropic API.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/7411edf3-10cf-4f54-9f11-03557044364e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
