# Zenith Tracker

Acompanhamento nutricional para treinos híbridos: o aluno vê se o dia fechou sem virar planilha; o treinador monta o plano e só usa a carteira com a assinatura confirmada.

## Autores

- Allan Roberto Cordova de Campos — [AllanCordova](https://github.com/AllanCordova)

## Documentação

- [PRD](docs/prd.md) — o que o produto faz
- [Jornadas](docs/user-flows.md) — o que a pessoa vive na tela
- [Tokens de design](docs/design-tokens.md) — paleta, espaço, tipo e botão
- [Checklist da disciplina](docs/checklist.md) — regras, IDs e entregas
- [Arquitetura](docs/architecture.md) — stack, monorepo, testes e diagrama ER

## Stack

- **API:** NestJS 12 (CommonJS) + Prisma 8 + PostgreSQL — `apps/api`
- **Web:** Next.js 16 (React, App Router, Tailwind 4) — `apps/web`
- **Pagamento:** Mercado Pago Checkout Transparente (sandbox)
- **Banco local:** Docker Compose na raiz
- **Banco de produção:** Neon, PostgreSQL 16, São Paulo (AWS South America East 1), com pooler

## Em produção

O banco é o Neon. A API e o Next são Web Services no Render, plano Free, cada um com o seu endereço. Não há npm workspaces: os comandos usam `--prefix`. O Next não é site estático.

- **Frontend:** ainda não publicado
- **API:** ainda não publicada
- **Swagger:** ainda não publicado

Os valores ficam na tela de environment do Render. No Git só entram os nomes.

Na API: `DATABASE_URL` é a string do Neon **com pooler**; `DIRECT_URL` é a string **direta**; `JWT_SECRET` é um segredo novo, diferente do de desenvolvimento; `FRONTEND_URL` é a origem pública do Next, sem barra no fim; `PAGAMENTO_ACCESS_TOKEN`, `PAGAMENTO_PUBLIC_KEY` e `PAGAMENTO_WEBHOOK_SECRET` continuam os de **teste**; `PAGAMENTO_NOTIFICATION_URL` é `https://<api>/payments/webhook`.

No Next, definidas **antes** do build: `NEXT_PUBLIC_API_URL` e `API_INTERNAL_URL`, as duas com a origem pública da API, sem barra no fim. Mudar a variável depois do build não altera o JavaScript já gerado.

Root Directory vazio nos dois serviços.

Build da API:

```bash
npm ci --include=dev --prefix apps/api && npm run build --prefix apps/api && npm exec --prefix apps/api -- prisma db migrate --yes
```

Start da API: `npm run start:prod --prefix apps/api` (`node dist/main`; o `tsconfig` compila `src/main.ts` para `dist/main.js`).

Build do Next:

```bash
npm ci --include=dev --prefix apps/web && npm run build --prefix apps/web
```

Start do Next: `npm run start --prefix apps/web`.

`prisma db migrate` é o que este repositório usa no lugar de `migrate deploy`: aplica o pacote já commitado e não cria migration. A CLI lê `DIRECT_URL`. O processo da API lê `DATABASE_URL`. Sem `FRONTEND_URL` a API não sobe, e o CORS aceita só essa origem.

## Quick Start

Node.js 24.9+. Cada app tem o seu `package.json` (sem workspaces). Os comandos abaixo são na raiz do repositório. A API fica em http://localhost:3001 e o Next em http://localhost:3000.

```bash
# Sobe o PostgreSQL 16. Usuário, senha e banco são postgres, na porta 5432.
docker compose up -d

# Instala as dependências de cada app.
npm install --prefix apps/api
npm install --prefix apps/web

# Cria o ambiente local. Não commite o .env.
cp apps/api/.env.example apps/api/.env
```

Abra `apps/api/.env` e troque o `JWT_SECRET` vazio por um texto desta máquina, por exemplo `dev-only-secret`. Sem ele a API não assina o token. `DATABASE_URL` e `DIRECT_URL` já apontam para o Compose: no Docker local as duas são iguais, porque não há pooler. `FRONTEND_URL` fica `http://localhost:3000`. Sem ela a API não sobe. `PAGAMENTO_ACCESS_TOKEN`, `PAGAMENTO_PUBLIC_KEY` e `PAGAMENTO_WEBHOOK_SECRET` podem ficar vazios para cadastro, login e Pedido. Preencha os três antes de abrir o checkout ou cobrar no Mercado Pago.

```bash
# Cria as tabelas no banco novo. Prisma 8 aplica o pacote de migrations com db migrate.
cd apps/api
npx prisma db migrate
cd ../..

# Sobe a API. Swagger em http://localhost:3001/docs
npm run api

# Opcional: sobe o Next em http://localhost:3000
npm run web
```

`npm run dev` sobe a API e o Next juntos.

Testes e lint, na raiz, com o banco no ar:

```bash
npm test
npm run lint
npm run test:e2e
```
