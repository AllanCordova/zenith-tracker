# 🛠️ Architecture / Software Design Document

**Projeto:** Zenith Tracker
**Versão:** 1.9.0
**Última atualização:** 2026-11-22

> 🤖 **O `prd.md` responde _o quê_ o produto faz. Este responde _onde as coisas
> moram e como se chamam_.** Detalhe de tela — rota, componente, contrato —
> **não** se decide aqui: isso é trabalho da spec de cada história.

---

## 🤖 1. Fontes de Contexto para a IA

> Onde a IDE agêntica busca a verdade. **Isto é o índice; a configuração mora
> nos arquivos** — documento não configura ferramenta.

| Fonte | Onde configurar | Serve para |
| :---- | :-------------- | :--------- |
| Constituição da IA | `.agents/rules/utf-rules.md` (via `CLAUDE.md`) | Regras inegociáveis: fases do SDD, 2 rodadas, revisores distintos, Git |
| Fluxos da IA | `.agents/workflows/` | PRD, backlog, jornadas e tokens, architecture, setup, ciclo por Issue, ciclo por tarefa, tutor |
| Agentes (subagentes) | `.agents/agents/` (cascas em `.claude/`, `.cursor/` e `.opencode/`) | Implementador, revisores, auditor final e tutor |
| Ficha da disciplina | `docs/checklist.md` | Regras do projeto, IDs e entregas |
| Design | `docs/design-tokens.md` e `prototype/` | Cores, tipografia, hierarquia visual |

---

## 📦 2. Stack Tecnológica

> Definição **estrita**: nenhuma dependência entra sem aparecer aqui. Esta
> seção e o `package.json` contam a mesma história, ou o projeto já se perdeu.
> O pin exato vive no `package.json` de cada app; aqui vai a **major**.

**Runtime:** Node.js **24** (LTS). NestJS 12 + Jest 30 exigem Node **24.9+** para carregar os pacotes ESM do Nest; a receita Prisma 8 + Nest pede Node 24.

- **Backend:** NestJS **12** (projeto **CommonJS** — `nest new --type cjs`) + Prisma ORM **8** + PostgreSQL
- **Frontend:** React via Next.js **16** (App Router). Next.js é só a casca da UI — ver §4
- **Padrões de código do frontend:** componentes de função com hooks (sem classes); estado do servidor (TanStack Query) separado do estado de UI (modal, tema, passo do wizard); páginas do App Router distintas de `components/ui` e `components/layout`; telas interativas e qualquer código que carregue JWT são Client Components (`'use client'`). **Componente de UI não fala com o servidor** — HTTP à NestJS só em `repositories/`, via cliente axios em `lib/http.ts`. Página e componente de UI não importam axios. Hook de domínio (`hooks/`) orquestra Query/Mutation e o repositório
- **Estilo:** Tailwind CSS **4**. Tokens de `docs/design-tokens.md` entram em `@theme`. Paleta única copiada do diet: `paper`, `sheet`, `ink`, `muted`, `line`, `copper`, `forest`, `rose`. Espaçamento só na escala do Tailwind (`p-4`, `gap-6`), sem tokens de espaço. Outfit no corpo, Fraunces nos títulos. Ícones: `lucide-react`. Animação de vitrine: `motion`, só na landing. Cor crua fora do mapa de tokens é defeito
- **Formulário no cliente:** `react-hook-form` + `zod` (`@hookform/resolvers`). A API continua com DTO + `ValidationPipe` (ID7); o schema do front não substitui o 400 do servidor
- **Testes:**
  - `apps/api`: **Jest** + **oxlint** (gerador CJS do Nest 12)
  - `apps/web`: **Vitest** + Testing Library + **ESLint** (`eslint`, não `next lint`)
- **Pagamento:** Mercado Pago (**Checkout Transparente**) em **sandbox**
- **Banco local:** PostgreSQL via Docker Compose na raiz
- **Banco de produção:** Neon, PostgreSQL 16, região AWS South America East 1 (São Paulo). A API usa a string com pooler; a CLI do Prisma usa a string direta

### Dependências além do gerador

O `nest new` / `create-next-app` trazem o esqueleto. **Só entra no projeto o que está nesta lista** (além do que o gerador já instala). As libs do `web` abaixo estão **autorizadas aqui**; o pin no `package.json` entra no PR da camada correspondente (kit/tema, landing, HTTP, formulários). Instalá-las antes disso é prematuro; usá-las sem estar nesta tabela continua sendo defeito.

| App | Pacote | Por quê |
| :-- | :----- | :------ |
| `api` | `@nestjs/config` | `ConfigModule`; segredos só em env (ID17) |
| `api` | `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt` | JWT + Guards (ID9) |
| `api` | `bcrypt` | hash de senha; a senha em claro não persiste |
| `api` | `class-validator`, `class-transformer` | DTOs + `ValidationPipe` com whitelist (ID7) |
| `api` | `@nestjs/swagger` | contrato vivo (ID14) |
| `api` | `prisma` (major 8) | ORM; contrato em `src/prisma/contract.prisma` |
| `api` | `temporal-polyfill` | Prisma 8 usa codec Temporal em `DateTime`; Node 24 ainda não tem `Temporal` nativo |
| `api` | `mercadopago` | cobra o token do cartão e verifica o webhook (ID20, ID21) |
| `web` | `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `vite-tsconfig-paths` | suíte do front (não vem no `create-next-app`) |
| `web` | `lucide-react` | ícones (papel aluno/treinador, toggle de tema) |
| `web` | `next-themes` | tema claro/escuro (Context + `localStorage`; classe `dark`) |
| `web` | `motion` | animação da landing (não nas telas de cadastro/login) |
| `web` | `axios` | cliente HTTP em `lib/http.ts`; repositórios não usam `fetch` |
| `web` | `@tanstack/react-query` | cache e ciclo de vida das chamadas à API (ID16) |
| `web` | `zod` | schema de validação no cliente |
| `web` | `react-hook-form`, `@hookform/resolvers` | formulários de cadastro/login |
| `web` | `sonner` | toast de ação (sucesso/erro) no layout, canto superior direito; páginas usam `lib/toast.ts`, não importam `sonner` |
| `web` | `@mercadopago/sdk-react` | formulário de cartão do Checkout Transparente; só a public key no browser |

### 🧱 2.1. Backend — regras estruturais

> Critério fixo dos revisores. Camada que furar isso é apontamento.

**Camadas (ID6).** Um módulo Nest por domínio. O **controller** recebe HTTP, valida o DTO e chama o service — não importa Prisma, não monta SQL, não chama o gateway. O **service** contém a regra e orquestra repositório/gateway. O **module** só registra providers. Prisma não aparece no controller.

**Entrada (ID7).** Todo body/query de escrita passa por DTO com `class-validator`. `ValidationPipe` global: `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`. Campo a mais na entrada é 400.

**Dados (ID8).** Único acesso ao PostgreSQL: `PrismaService` (receita Prisma 8 + Nest: fábrica `createDb` em `src/prisma/db.ts`, chamada pelo `PrismaService` **depois** do `ConfigModule` carregar o `.env` — ID17). O import de `db.ts` não lê `DATABASE_URL`. Service de domínio não instancia o cliente. CRUD relacional via Prisma; migração/contrato no repositório, nunca `db push` silencioso em produção.

**Autenticação e papel (ID9).** Login devolve JWT. Rotas autenticadas: `Authorization: Bearer <token>`. `AuthGuard` (JWT) + `RolesGuard` (`STUDENT` \| `TRAINER`). Visitante só nas rotas públicas de cadastro/login. Tentativa de aluno nas rotas de treinador (e o inverso) é 403, sem vazar o recurso.

**Resposta e erro (ID10).** Interceptor global de sucesso: `{ statusCode, data }`. Exception filter global: `{ statusCode, message, error }`. Sem stack, senha, token ou chave de gateway no corpo, no log commitável ou no Swagger de exemplo.

**Segredos (ID17, ID21).** `ConfigModule` lê `.env` local (arquivo gitignored) e as variáveis da plataforma em CI/produção. `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `PAGAMENTO_ACCESS_TOKEN`, `PAGAMENTO_PUBLIC_KEY`, `PAGAMENTO_WEBHOOK_SECRET`, `PAGAMENTO_NOTIFICATION_URL`, `FRONTEND_URL`, `NEXT_PUBLIC_API_URL`, `API_INTERNAL_URL` e `CLOUDFLARE_TUNNEL_TOKEN` **nunca** aparecem no Git, em YAML de workflow em claro, nem neste documento. No repositório ficam só os **nomes** em `apps/api/.env.example` e `.env.prod.example`. `DATABASE_URL` de produção é a string do Neon **com pooler** e alimenta o `PrismaService`. `DIRECT_URL` é a string **direta** e alimenta só a CLI, em `apps/api/prisma.config.ts`. A CLI do Prisma 8 avalia esse arquivo com a leitura de `.env` desligada; o arquivo importa `dotenv/config` (já instalado com `@nestjs/config`) para achar `DIRECT_URL` na máquina local. Variável já presente no ambiente, como no CI e no Render, não é sobrescrita. `FRONTEND_URL` é a origem pública do Next: o CORS aceita só ela, e a API não sobe se a variável faltar.

**Pagamento (ID20, ID21).** Mercado Pago **Checkout Transparente** em sandbox. O Pedido (`Order`) nasce na API, já `PENDING`, com o **valor lido do banco**, **antes** da cobrança. O front monta o formulário do Mercado Pago no próprio produto; o SDK devolve um **token** de cartão — o número do cartão não passa pela NestJS. A API cria uma order no Mercado Pago (`POST /v1/orders`) com **chave de idempotência**, o token, o meio de pagamento e o valor do Pedido (nunca o valor vindo do browser). A Orders API não leva `notification_url` no corpo: o webhook do modo teste é o do painel do Mercado Pago, evento Order, apontando para `/payments/webhook`. A notificação traz `data.id` da order e pode repetir o status no corpo: depois de validar o HMAC, a API consulta a order e traduz `processed` em aprovado. Quem muda `Order` para `PAID` / `REFUSED` / `EXPIRED` é esse **webhook** público; a tela de status do Next **não** confirma pagamento: só consulta o Pedido. Notificação inválida ou repetida não altera de novo Pedido nem `Subscription`.

**CI (ID18).** GitHub Actions no Pull Request: lint + suíte de `apps/api` e `apps/web`. Postgres de serviço no job (espelha o Compose). Sem `DATABASE_URL` de produção no workflow.

### 🌐 2.2. O contrato da API

Documentação **OpenAPI/Swagger** gerada do código (`@nestjs/swagger`) e servida pela própria API em **`/docs`**.

O frontend deriva os contratos dessa documentação viva. Este arquivo **não mantém tabela de endpoints**. O artefato gerado (`swagger.json` ou equivalente) **não é commitado**.

Autenticação no Swagger: esquema Bearer JWT, o mesmo das rotas protegidas.

---

## 🗂️ 3. Estrutura do Repositório (Monorepo)

> Uma pasta por aplicação, cada uma com o seu `package.json`. **Sem** npm
> workspaces, Nx ou Turborepo.

```text
.
├── .agents/
├── .claude/ .cursor/ .opencode/
├── .github/
├── CLAUDE.md  AGENTS.md
├── README.md
├── docker-compose.yml     # PostgreSQL local
├── docs/
├── specs/
└── apps/
    ├── api/               # NestJS 12 CJS + Prisma 8
    │   ├── src/
    │   │   ├── auth/              # JWT, strategies, guards
    │   │   ├── users/
    │   │   ├── enrollments/
    │   │   ├── nutrition-plans/
    │   │   ├── billing/           # Pedido PENDING + checkout-config + subscription/current (US05/US06)
    │   │   ├── payments/          # charge do token + webhook Mercado Pago (US06)
    │   │   ├── subscriptions/
    │   │   ├── common/            # interceptor, filter, pipe
    │   │   ├── prisma/            # contract.prisma, db.ts, queries
    │   │   └── prisma.service.ts
    │   └── test/                  # e2e Jest
    └── web/               # Next.js 16 (sem Route Handlers)
        ├── app/                   # rotas (páginas), não API
        ├── components/
        │   ├── ui/                # Button, Input, Select, Card, FormError
        │   └── layout/            # Header, ThemeToggle, Footer, AppToaster
        ├── hooks/                 # useLogin, useRegister, useHasSession
        ├── repositories/          # contrato HTTP da NestJS (axios via lib/http)
        └── lib/
            ├── http.ts            # instância axios + Bearer
            ├── session.ts         # JWT no localStorage
            ├── auth-schema.ts     # zod de cadastro/login
            └── toast.ts           # wrapper do sonner
```

Cada app tem o seu `package.json`. Instalar e testar: `cd apps/api` ou `cd apps/web`.

### Como rodar os testes e o lint

Comandos **exatos** (a partir da pasta do app). CI usa a variante `run` do Vitest e o `jest` sem watch.

| App | Suíte | E2E | Lint |
| :-- | :---- | :-- | :--- |
| `apps/api` | `npm test` (`jest`) | `npm run test:e2e` (`jest --config ./test/jest-e2e.json`) | `npm run lint` (`oxlint src/ test/`) |
| `apps/web` | `npm test` (`vitest`); no CI: `npx vitest run` | — | `npm run lint` (`eslint`) |

---

## 🏗️ 4. Arquitetura Frontend

> **Componente de UI não fala com o servidor.** Toda chamada HTTP à API NestJS
> passa por `apps/web/repositories/`, via cliente axios em `lib/http.ts`.
> Mudança de contrato mexe só nessa camada.

**Camadas.** Cada uma tem um único trabalho:

| Camada | Pasta | Faz | Não faz |
| :----- | :---- | :-- | :------ |
| Página | `app/` | rota, composição; `'use client'` quando há JWT ou formulário | importar axios; conhecer envelope HTTP |
| UI | `components/ui`, `components/layout` | Button, Input (erro no campo), Select, Card, FormError, Header, Footer, ThemeToggle, AppToaster | HTTP, React Query |
| Hook de domínio | `hooks/` | `useLogin` / `useRegister` / `useHasSession`: Mutation/Query + repositório + sessão | JSX de página; instância axios |
| Repositório | `repositories/` | contrato da NestJS (path, envelope, 401/403) | `fetch`; UI |
| HTTP | `lib/http.ts` | instância axios, `baseURL`, Bearer | regra de negócio |
| Schema | `lib/auth-schema.ts` | zod de cadastro/login; não substitui o 400 da API | envelope HTTP; JSX |
| Sessão | `lib/session.ts` | JWT no `localStorage` | chamada de rede |

Página e `components/ui` não importam axios. `Input` reserva espaço e mostra o erro do campo (`role="alert"`). `FormError` cobre recusa do servidor que não é de um campo. Toast de ação passa por `lib/toast.ts` (canto superior direito). Header e Footer leem a sessão só para o chrome (entrar vs sair); não chamam a API. `Select` de papel é UI: a página de cadastro só passa `value` / `onChange`. Tema (`next-themes`), cache (`QueryClientProvider`) e `AppToaster` (sonner) envolvem o App Router no layout raiz — não nas páginas.

**Next.js 16 é UI, não backend.** Proibido no `apps/web`:

- `app/api/**` e Route Handlers
- Server Actions que gravem banco, falem com Mercado Pago ou substituam a API
- `fetch` a NestJS a partir de Server Component (o JWT mora no cliente; o ID16 pede consumo assíncrono da API NestJS com token)
- `motion` fora da landing (`/`)

Repositórios usam `Authorization: Bearer` e tratam 401/403 sem vazar detalhe de senha ou de qual campo falhou no login.

Estado de servidor (dados da API, TanStack Query) não se mistura com estado de UI (modal aberto, tema, passo do wizard).

**Transição.** Kit de UI, tema escuro, `Select` de papel, landing (`motion` só em `/`), HTTP (axios + TanStack Query) e formulários (`zod` / `react-hook-form`) já estão no `web`.

---

## 🗄️ 5. Arquitetura de Dados

### 📖 5.1. Glossário Técnico (Mapeamento)

> **Dados e código em inglês, interface em português.**

Cada termo do PRD tem um nome inglês só dele. Aluno e treinador compartilham a tabela `User`; o que muda é o `role`.

| Termo PRD (PT-BR) | Nome técnico (EN) | Atributos principais |
| :---------------- | :---------------- | :------------------- |
| Aluno | `STUDENT` | valor de `User.role`. Não é tabela |
| Treinador | `TRAINER` | valor de `User.role`. Não é tabela |
| Vínculo | `Enrollment` | `id`, `trainerId`, `studentId`, `createdAt` — único por par |
| Plano nutricional | `NutritionPlan` | ver campos abaixo. Cada gravação é um setup novo. A rotina mora em `PlanSport` |
| Teto calórico | `dailyCeilingKcal` | leitura calculada (RN20), não é coluna. O número gravado na revisão é `NutritionPlan.ceilingKcal` |
| Motor | `CalorieEngine` | cálculo de RN05–RN09. Não é tabela |
| Margem de erro | `errorMarginKcal` | coluna de `NutritionPlan`. O aluno não vê |
| Meta do dia | `dailyTargetKcal` | leitura (RN17). Não é tabela |
| Pedido | `Order` | `id`, `trainerId`, `planCode` (`MONTHLY` \| `YEARLY`), `amountCents`, `status` (`PENDING` \| `PAID` \| `REFUSED` \| `EXPIRED`), `createdAt` |
| Pagamento | `Payment` | `id`, `orderId`, `gatewayPaymentId`, `status`, `receivedAt` |
| Assinatura | `Subscription` | `id`, `trainerId`, `orderId` que ativou, `planCode` (`MONTHLY` \| `YEARLY`), `status` (`ACTIVE` \| `INACTIVE`), `activatedAt` |
| Medidor sincero | `honestMeter` | leitura binária (RN18). Não é tabela |

A conta dos dois papéis é a tabela `User`: `id`, `name`, `email` (único), `passwordHash`, `role` (`STUDENT` \| `TRAINER`).

`NutritionPlan`: `id`, `enrollmentId`, `age`, `weightKg`, `heightCm`, `biologicalSex` (`MALE` \| `FEMALE`), `objective` (`WEIGHT_LOSS` \| `HYPERTROPHY` \| `MAINTENANCE`), sugeridos (`suggestedCeilingKcal`, `suggestedProteinG`, `suggestedFatG`, `suggestedCarbG`), vigentes (`ceilingKcal`, `proteinG`, `fatG`, `carbG`), `errorMarginKcal`, `status` (`ACTIVE` \| `SUPERSEDED`), `recordedAt`. A linha só existe depois da revisão gravada (RN10). O vigente é o `ACTIVE`; uma gravação nova marca o anterior como `SUPERSEDED`.

`PlanSport` (rotina do plano, RN06): `id`, `nutritionPlanId`, `name`, `weeklyFrequency`. O PAL soma as frequências.

**Não são tabela:** `CalorieEngine`, `dailyCeilingKcal`, `dailyTargetKcal`, `honestMeter`.

Visitante não é entidade: é ausência de sessão.

### 📊 5.2. Diagrama ER (Mermaid)

Escopo Must Have + 1:N da ficha (`User`–`Enrollment`, `Order`–`Payment`, `NutritionPlan`–`PlanSport`). Should/Could não entram até a spec correspondente.

```mermaid
erDiagram
    User ||--o{ Enrollment : "trainer has"
    User ||--o{ Enrollment : "student in"
    Enrollment ||--o{ NutritionPlan : "setups"
    NutritionPlan ||--o{ PlanSport : "routine"
    User ||--o{ Order : "places"
    Order ||--o{ Payment : "attempts"
    User ||--o| Subscription : "holds"
    Order ||--o| Subscription : "may activate"

    User {
        uuid id PK
        string name
        string email UK
        string passwordHash
        enum role
    }

    Enrollment {
        uuid id PK
        uuid trainerId FK
        uuid studentId FK
        datetime createdAt
    }

    NutritionPlan {
        uuid id PK
        uuid enrollmentId FK
        int age
        float weightKg
        int heightCm
        enum biologicalSex
        enum objective
        int suggestedCeilingKcal
        int suggestedProteinG
        int suggestedFatG
        int suggestedCarbG
        int ceilingKcal
        int proteinG
        int fatG
        int carbG
        int errorMarginKcal
        enum status
        datetime recordedAt
    }

    PlanSport {
        uuid id PK
        uuid nutritionPlanId FK
        string name
        int weeklyFrequency
    }

    Order {
        uuid id PK
        uuid trainerId FK
        enum planCode
        int amountCents
        enum status
        datetime createdAt
    }

    Payment {
        uuid id PK
        uuid orderId FK
        string gatewayPaymentId
        enum status
        datetime receivedAt
    }

    Subscription {
        uuid id PK
        uuid trainerId FK
        uuid orderId FK
        enum planCode
        enum status
        datetime activatedAt
    }
```

Unicidade: `User.email`; par (`trainerId`, `studentId`) em `Enrollment`; no máximo um `NutritionPlan` `ACTIVE` por `Enrollment`; no máximo um `Order` `PENDING` por treinador.

### 🌍 5.3. O banco por ambiente

| Ambiente | Onde roda | Como conecta |
| :--- | :--- | :--- |
| **Local** | PostgreSQL 16 no Docker Compose da raiz | `DATABASE_URL` e `DIRECT_URL` iguais, no `.env` de `apps/api` (gitignored). Não há pooler |
| **CI** | Postgres 16 no GitHub Actions | As duas variáveis no job, apontando ao serviço. Não são as de produção |
| **Produção** | Neon, PostgreSQL 16, AWS South America East 1 (São Paulo) | `DATABASE_URL` é a string **com pooler**, lida pelo `PrismaService`. `DIRECT_URL` é a string **direta**, lida pela CLI no `prisma db migrate`. As duas ficam nos segredos do Render, nunca no Git |

O Prisma 8 não tem `migrate deploy`. Quem aplica em produção o pacote de migrations já commitado — sem criar migration nova — é `npx prisma db migrate`. Ele roda no build do serviço da API, porque o plano gratuito não oferece shell.

> 🔒 Credenciais **nunca** aparecem no repositório — nem em código, nem em
> YAML, nem em doc. Só nos *secrets* da plataforma.

---

## 🗺️ 6. Mapa de Domínios

> **Este índice cresce.** Uma linha por história implementada. Rota e contrato
> ficam no Swagger (`/docs`) e na spec — nunca copiados aqui.

| Domínio | Módulo (pasta) | Guard | Dados (repository) | US |
| :------ | :------------- | :---- | :----------------- | :-- |
| Autenticação e conta | `auth/`, `users/` | `JwtAuthGuard` + `RolesGuard` | Prisma `User` | US01 |
| Contratação / Pedido | `billing/` | `JwtAuthGuard` + `RolesGuard` (`TRAINER`) | Prisma `Order`, `Subscription` (leitura) | US05 |
| Pagamento | `payments/` | webhook público (HMAC); charge JWT+`TRAINER` | Prisma `Payment`, `Order`, `Subscription` | US06 |

---

## 📅 7. Histórico

| Data | Versão | O que mudou |
| :--- | :------ | :---------- |
| 2026-09-09 | 1.0.0 | Versão inicial via `/utf-architecture` |
| 2026-09-21 | 1.1.0 | Mapa de domínios: US01 (`auth/`, `users/`, `User`) |
| 2026-09-22 | 1.4.0 | Visual editorial-atlético: tokens de papel/`linha`/`display`, split de entrada, chrome de borda |
| 2026-09-22 | 1.3.1 | Header/Footer: sessão no chrome; Input com erro de campo; toast no canto superior direito |
| 2026-09-22 | 1.3.0 | Front: `FormError`, toast (`sonner` via `lib/toast.ts`) |
| 2026-09-21 | 1.2.0 | Front: libs de UI/tema/HTTP/formulário; camadas `ui` / `hooks` / `lib/http`; tokens claros e escuros |
| 2026-10-14 | 1.5.0 | Glossário: um nome inglês por termo do PRD. ER: campos do plano (RN05–RN12) e `PlanSport` |
| 2026-10-14 | 1.6.0 | Estilo: paleta e tipo do diet (Outfit, Fraunces; sem tema escuro) |
| 2026-11-16 | 1.7.0 | Pagamento: Checkout Transparente (token + cobrança no servidor + webhook); libera `@mercadopago/sdk-react`; nomes `PAGAMENTO_*` no `.env.example` |
| 2026-11-17 | 1.7.1 | Libera `temporal-polyfill` na API (codec Temporal do Prisma 8 em Node 24) |
| 2026-11-17 | 1.8.0 | Mapa/árvore: `billing/` (US05); `payments/` fica para webhook (#26) |
| 2026-11-22 | 1.9.0 | Mapa: `payments/` charge + webhook (US06); `billing/` com subscription/current |
| 2026-12-02 | 1.9.1 | Pagamento: webhook da Orders API só no painel, modo teste, evento Order |

---

## 🛑 O que ainda **não** está neste documento

Detalhes de funcionalidade — DTOs de endpoints específicos, máquinas de estado
de uma história — **não entram aqui**: nascem sob demanda no `spec.md` de cada
história. Este documento guarda só o que vale para o sistema inteiro.
