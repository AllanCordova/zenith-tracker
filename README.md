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

O banco é o Neon. No Render, API e Next sobem no mesmo Web Service, plano Free: o formulário tem um campo de build e um de start. Não há npm workspaces. A API escuta em `3001`; o Next escuta na `PORT` que o Render escolhe e encaminha `/auth`, `/billing` e `/payments` para `127.0.0.1:3001`.

- **Frontend:** https://zenith-tracker.onrender.com
- **API:** https://zenith-tracker.onrender.com
- **Swagger:** https://zenith-tracker.onrender.com/docs

Os valores ficam na tela de environment do Render. No Git só entram os nomes.

Na API: `DATABASE_URL` é a string do Neon **com pooler**; `DIRECT_URL` é a string **direta**; `JWT_SECRET` é um segredo novo, diferente do de desenvolvimento; `FRONTEND_URL` é a origem pública do Next, sem barra no fim; `PAGAMENTO_ACCESS_TOKEN`, `PAGAMENTO_PUBLIC_KEY` e `PAGAMENTO_WEBHOOK_SECRET` continuam os de **teste**.

O pagamento de sucesso no sandbox é o cartão de teste do Mercado Pago, no Checkout Transparente. A tela não aprova o pedido. Titular `APRO`, Mastercard `5031 4332 1540 6351`, CVV `123`, validade futura. O e-mail do cadastro não pode ser o da conta do Mercado Pago. Sem esse cartão não há aprovação.

A Orders API não aceita `notification_url` na cobrança. O webhook fica no painel do Mercado Pago, chave **Teste** (não Produção), evento **Order**, URL `https://zenith-tracker.onrender.com/payments/webhook`. O segredo dessa chave é o `PAGAMENTO_WEBHOOK_SECRET`. A tela de status só consulta: enquanto a notificação não chega, o pedido continua Pendente; quando a Assinatura fica Ativa, a carteira libera.

No Next, definidas **antes** do build: `NEXT_PUBLIC_API_URL` é a origem pública deste serviço, sem barra no fim. `API_INTERNAL_URL` pode ficar vazia: o padrão é `http://127.0.0.1:3001`. Mudar a variável depois do build não altera o JavaScript já gerado.

Root Directory vazio.

Build:

```bash
npm ci --include=dev --prefix apps/api && npm run build --prefix apps/api && (cd apps/api && npx prisma db migrate --yes) && npm ci --include=dev --prefix apps/web && npm run build --prefix apps/web
```

Start:

```bash
(cd apps/api && PORT=3001 npm run start:prod) & npm run start --prefix apps/web -- -H 0.0.0.0
```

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
