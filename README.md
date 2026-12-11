# Semear — Frontend (`semear-fed`)

Interface web mobile-first e **white-label** da plataforma Semear para controle de dízimos, ofertas e gestão financeira de igrejas.  
Construída com **Vite + React 19 + TypeScript + Tailwind CSS v4 + TanStack Query + React Router**, organizada em **Feature Slices** isolados com *code-splitting* automático (`React.lazy`) e proteção por `ErrorBoundary`.

---

## 1. Status Atual do Projeto

- [x] **Fase 0 — Fundação**: Vite + React + TypeScript + Tailwind v4, proxy `/api`, motor de tema white-label (`--brand-primary`, `--brand-secondary`, `--brand-accent`), `ApiError` tipado e `FeatureErrorBoundary`.
- [x] **Fase 1 — White-Label, Login Google, Onboarding & Tickets**:
  - Tela de **Cadastro de Igreja White-Label** (`/cadastrar-igreja`) com seletor de cores ao vivo e domínio customizado.
  - Tela de **Login White-Label** (`/`) com botão oficial do **Google Identity Services** (e fallback automático para modo dev caso `VITE_GOOGLE_CLIENT_ID` não esteja definido) + seletor de igrejas cadastradas no ambiente local.
  - Tela de **Onboarding de Primeiro Acesso** (`/onboarding`) com nome, WhatsApp, congregação e opção de solicitar acesso administrativo.
  - **Painel de Tickets ADM** (`/admin/tickets`) com abas *Pendentes / Aprovados / Rejeitados* e ações de aprovar/rejeitar com observação.
  - Shells iniciais de **Portal do Membro** (`/membro`, com banner quando há ticket ADM pendente) e **Painel Administrativo** (`/admin`, com contador ao vivo de tickets pendentes).
- [x] **Fase 2 — Portal do Membro**: formulário mobile-first de lançamento com foto de envelope/comprovante obrigatória e preview (`/membro/novo-lancamento`), extrato mensal filtrável com visualização segura do comprovante e gráfico Recharts de evolução mês a mês.
- [x] **Fase 3 — Gestão Financeira ADM**: dashboard com evolução mês a mês (Entradas × Saídas) e acesso ao Portal do Membro, conferência de entradas + lançamento manual por membro (`/admin/entradas`), controle de saídas (`/admin/saidas`) e balancete mensal com fechamento, CSV e impressão/PDF (`/admin/balancete`).
- [x] **Fase 4 — White-Label Editável & API Keys**: tela `/admin/configuracoes` para editar nome, logo e cores da igreja ao vivo e gerar/revogar API Keys para agentes de IA e bots de WhatsApp.
- [x] **Onda 1 — Produtividade Financeira & Tesouraria**: categorias dinâmicas (`/admin/categorias`), busca de membros + relatório individual (`/admin/membros` e `MemberCombobox`), aprovação em lote com modal de confirmação (`/admin/entradas`), balancete anual (`/admin/balancete-anual`) e cálculo configurável de **Dízimo dos Dízimos** com repasse em 1 clique.
- [x] **Onda 2 — Bot Global Único no WhatsApp**: console `/admin/whatsapp-bot` com **Simulador Interativo Photo-First** (upload de fotos/PDFs, rajada, áudio simulado, botões/listas clicáveis reais), disparo e prévia do **Resumo Proativo** e log de atividades em tempo real.
- [x] **Onda 3 — Governança Financeira & Escala**: estorno auditado em Entradas/Saídas, edição de membros/permissões em `/admin/membros`, **Recibo Consolidado Anual** (`/membro/recibo-anual`), multi-congregações nos lançamentos/balancete e console `/admin/governanca` (Contas Recorrentes, Tetos Mensais por Categoria e Conciliação Bancária OFX/CSV).
- [x] **Onda 4 — IA Vision OCR, Notificações & Auditoria**: botão **"Ler Comprovante com IA"** em `/membro/novo-lancamento` (autopreenchimento de valor/data/forma/categoria), sininho **`NotificationBell`** em tempo real nos painéis Membro e ADM e central **`/admin/auditoria`** com filtro e exportação CSV.

---

## 2. Pré-requisitos

- **Node.js 20+** e **npm** (`node --version` / `npm --version`)
- **Backend (`semear-srv`)** rodando em `http://127.0.0.1:8000` (`python run.py`).

---

## 3. Como rodar localmente (passo a passo)

Abra o terminal na pasta `semear-fed`:

### Passo 1: Instalar dependências
```powershell
npm install
```

### Passo 2: Configurar `.env`
```powershell
Copy-Item .env.example .env
```
- **Google Login real**: preencha `VITE_GOOGLE_CLIENT_ID="seu-id.apps.googleusercontent.com"` (o mesmo Client ID configurado no backend, com `http://localhost:5173` em *Origens JavaScript autorizadas* no Google Cloud).
- **Sem Google Client ID**: deixe vazio para usar o botão **Entrar com Google (Modo Dev)** localmente.

### Passo 3: Subir o servidor de desenvolvimento
```powershell
npm run dev
```

Acesse: `http://localhost:5173`

> **Dica:** sempre que alterar qualquer variável `VITE_*` no `.env`, reinicie o `npm run dev`.

---

## 4. Rotas já implementadas

| Rota | Feature | Quem acessa | O que faz |
|---|---|---|---|
| `/` | `features/auth` | Público | Login white-label (Google oficial ou modo dev) + seletor local de igreja |
| `/cadastrar-igreja` | `features/churches` | Público | Cadastro de nova igreja com domínio customizado, cores e 1º ADM |
| `/onboarding` | `features/auth` | Logado (1º acesso) | Completa dados do membro e permite solicitar acesso ADM |
| `/membro` | `features/member` | `MEMBER` / `CHURCH_ADMIN` | Portal do Membro: KPIs, gráfico de evolução mês a mês, histórico filtrável e visualização de comprovante |
| `/membro/novo-lancamento` | `features/member` | `MEMBER` / `CHURCH_ADMIN` | Formulário mobile-first de dízimos/ofertas com upload obrigatório de comprovante ou foto do envelope |
| `/membro/recibo-anual` | `features/member` | `MEMBER` / `CHURCH_ADMIN` | Recibo Consolidado Anual white-label pronto para impressão / PDF |
| `/admin` | `features/admin` | `CHURCH_ADMIN` | Dashboard financeiro da igreja (KPIs, gráfico Entradas × Saídas, atalho para Portal do Membro) |
| `/admin/entradas` | `features/admin` | `CHURCH_ADMIN` | Conferência de comprovantes de membros e lançamento manual (por membro específico ou anônimo) |
| `/admin/saidas` | `features/admin` | `CHURCH_ADMIN` | Registro e histórico de despesas/saídas da igreja |
| `/admin/balancete` | `features/admin` | `CHURCH_ADMIN` | Balancete mensal consolidado, Dízimo dos Dízimos (com repasse em 1 clique), fechamento, CSV e PDF |
| `/admin/balancete-anual` | `features/admin` | `CHURCH_ADMIN` | Balancete anual consolidado (12 meses), matriz por categoria e Dízimo dos Dízimos |
| `/admin/membros` | `features/admin` | `CHURCH_ADMIN` | Pesquisa de membros e relatório individual anual com gráfico e comprovantes |
| `/admin/categorias` | `features/admin` | `CHURCH_ADMIN` | Gerenciamento dinâmico de categorias (Entrada/Saída, ordem, Dízimo dos Dízimos, ativar/desativar) |
| `/admin/configuracoes` | `features/admin` | `CHURCH_ADMIN` | Edição de identidade visual white-label, taxa do Dízimo dos Dízimos e API Keys |
| `/admin/whatsapp-bot` | `features/admin` | `CHURCH_ADMIN` | Console e Simulador Interativo do Bot Global WhatsApp (Photo-First, Resumo Proativo e Logs) |
| `/admin/governanca` | `features/admin` | `CHURCH_ADMIN` | Contas Recorrentes, Orçamentos Mensais por Categoria e Conciliação Bancária (OFX/CSV) |
| `/admin/auditoria` | `features/admin` | `CHURCH_ADMIN` | Trilha de Auditoria Imutável (filtros, diff Antes/Depois e CSV) |
| `/admin/tickets` | `features/tickets` | `CHURCH_ADMIN` | Painel de aprovação/rejeição de solicitações de acesso ADM |

---

## 5. Estrutura de Pastas (Feature-Sliced)

Em `src/` existem apenas **2 pastas principais**: `shared/` (base comum) e `features/` (módulos independentes). Cada rota é carregada sob demanda (`React.lazy`) e isolada por `FeatureErrorBoundary` para que um erro em uma feature nova não derrube o resto do sistema.

```text
semear-fed/
├── index.html
├── vite.config.ts                            # Vite + Tailwind v4 + proxy /api -> 127.0.0.1:8000
├── package.json
├── .env.example
└── src/
    ├── main.tsx                              # Inicializa o React
    ├── App.tsx                               # Providers (QueryClient, TenantTheme, Auth) + ErrorBoundary + Suspense
    ├── index.css                             # Tailwind CSS + variáveis white-label (:root)
    ├── shared/                               # ÚNICA pasta de código compartilhado
    │   ├── api/client.ts                     # apiFetch(), ApiError tipado e helper de domínio ativo em dev
    │   ├── auth/AuthContext.tsx              # Estado da sessão (/api/v1/auth/me) e logout
    │   ├── lib/utils.ts                      # Helper cn() para classes Tailwind
    │   ├── theme/TenantThemeContext.tsx      # Carrega /api/v1/tenants/public/config e aplica CSS vars
    │   └── ui/                               # Design system: Button, Card, Input, Badge, FeatureErrorBoundary
    └── features/                             # Cada pasta = 1 feature isolada
        ├── routes.tsx                        # Agrega todas as rotas das features
        ├── auth/                             # LoginPage, OnboardingPage, GoogleSignInButton, api.ts, routes.tsx
        ├── churches/                         # RegisterChurchPage, api.ts, routes.tsx
        ├── member/                           # MemberDashboardPage, routes.tsx
        ├── admin/                            # AdminDashboardPage, routes.tsx
        └── tickets/                          # TicketsPage, api.ts, routes.tsx
```

---

## 6. Como funciona o White-Label

1. O `TenantThemeContext.tsx` chama `GET /api/v1/tenants/public/config`.
2. O backend identifica a igreja pelo domínio customizado (ou header `X-Tenant-Domain` no dev local) e devolve nome, logo e cores.
3. O frontend aplica as cores em `--brand-primary`, `--brand-secondary` e `--brand-accent`.

**Regra de ouro ao estilizar:** use `bg-[var(--brand-primary)]` / `text-[var(--brand-primary)]` nos elementos de destaque da marca em vez de fixar cores como `bg-blue-700`.

---

## 7. Guia Rápido para Devs Júnior

### Adicionar uma nova feature sem quebrar nada
1. Crie uma pasta em `src/features/<minha-feature>/` contendo:
   - `api.ts` (chamadas usando `apiFetch` de `@/shared/api/client`)
   - `pages/` e `components/`
   - `routes.tsx` usando `React.lazy(...)`
2. Importe e adicione `...minhaFeatureRoutes` em `src/features/routes.tsx`.
3. Toda rota adicionada já recebe automaticamente `FeatureErrorBoundary` + `Suspense`!

### Testar o fluxo completo da Fase 1 localmente
1. Acesse `/cadastrar-igreja` e crie uma igreja colocando um e-mail como ADM inicial.
2. Volte para `/` — a tela já carregará com as cores e o nome da igreja cadastrada.
3. Entre com uma conta Google (ou Modo Dev):
   - Se for um novo usuário, passará por `/onboarding` (você pode marcar *"Solicitar acesso Administrativo"*).
   - Saindo e entrando com o e-mail do ADM inicial, acesse `/admin/tickets` para aprovar a solicitação!

---

## 8. Comandos Úteis

| O que faz | Comando |
|---|---|
| Rodar em modo desenvolvimento | `npm run dev` |
| Checar TypeScript + gerar build de produção | `npm run build` |
| Pré-visualizar build de produção | `npm run preview` |

---

## 9. Troubleshooting

- **Botão "Continuar com o Google" desabilitado**: cadastre primeiro uma igreja em `/cadastrar-igreja` ou selecione uma igreja já cadastrada no seletor acima do card de login.
- **Erro `origin_mismatch` no popup do Google**: adicione `http://localhost:5173` em *Origens JavaScript autorizadas* no Google Auth Platform → Clientes.
- **Requisições `/api/...` falhando**: confirme se o backend (`python run.py`) está rodando na porta `8000`.

---

## 10. Backlog Futuro & Evolução do Produto

### Onda 1 — Produtividade Financeira & Tesouraria *(Concluída)*
- [x] **Categorias customizadas & dinâmicas**: gerenciamento completo de categorias de Entrada e Saída por igreja (`/admin/categorias`), com flag `subject_to_tithe_of_tithes` refletida automaticamente em todas as telas e balancetes.
- [x] **Aprovação em lote (*Aprovar todos os pendentes*)**: botão com modal de confirmação (quantidade + valor total) para agilizar a conferência de comprovantes.
- [x] **Barra de pesquisa por nome do membro**: combobox pesquisável (`MemberCombobox`) no lançamento manual do ADM, busca no extrato de entradas e relatório individual por membro (`/admin/membros`).
- [x] **Balancete Anual + Dízimo dos Dízimos**: visão consolidada dos 12 meses (`/admin/balancete-anual`) e cálculo configurável do **Dízimo dos Dízimos** pronta para exportar em CSV/PDF.

### Onda 2 — Bot Global Único no WhatsApp + IA Conversacional *(Concluída)*
- [x] **Canal único multi-tenant**: um único número oficial do Semear no WhatsApp identificando automaticamente a igreja pelo telefone do membro (e escolha interativa caso participe de 2+ igrejas).
- [x] **Fluxo "Foto-Primeiro" (*Photo-First*)**: membros podem mandar a foto do comprovante/PDF direto de uma vez (com ou sem legenda, ou múltiplas fotos em rajada).
- [x] **Console `/admin/whatsapp-bot` & Inspirações adaptadas do *Meu Assessor***:
  - Simulador no navegador (**Foto/PDF + Áudio simulado + Texto**) com recibo imediato e botões **[✅ Confirmar]** / **[✏️ Corrigir]** / **[↩️ Desfazer]**.
  - **Resumo proativo no WhatsApp** gerado em 1 clique para Pastor e Tesoureiro.
  - **Cofre de notas fiscais** e **ações para Membros e ADMs** no mesmo canal.

### Onda 3 — Governança & Escala *(Concluída)*
- [x] **Estorno auditado** de lançamentos (`/admin/entradas` e `/admin/saidas`), **contas recorrentes** e **orçamentos mensais** com alertas de teto (`/admin/governanca`), **gestão completa de membros** (`/admin/membros`), **recibo consolidado anual em PDF** (`/membro/recibo-anual`), **múltiplas congregações/filiais** no balancete e **conciliação bancária OFX/CSV** com auto-match. *(Futuro: Open Finance somente leitura).*

### Onda 4 — IA Vision OCR, Notificações & Auditoria *(Concluída)*
- [x] **Leitura automática de comprovantes com IA**: botão **"Ler Comprovante com IA"** em `/membro/novo-lancamento` para pré-preencher valor, data, forma de pagamento e categoria.
- [x] **Sininho de Notificações (`NotificationBell`)**: alertas in-app em tempo real nos portais Membro e ADM com leitura individual/em massa e navegação direta.
- [x] **Central de Auditoria (`/admin/auditoria`)**: visualização cronológica do `AuditLog` com detalhes *Antes / Depois* e exportação CSV.
