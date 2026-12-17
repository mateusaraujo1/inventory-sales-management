# M-Tech Informática — Gestão de Estoque, Vendas e Serviços

Sistema web para gerenciar a loja M-Tech Informática: estoque de produtos (entradas de compra com custo médio ponderado), vendas multi-item com baixa automática de estoque e cálculo de lucro, serviços de assistência técnica (com custo de materiais), clientes, categorias e um dashboard com indicadores mensais.

## Stack

- **Next.js 16** (App Router, Server Actions, TypeScript)
- **Tailwind CSS 4 + shadcn/ui** (Base UI)
- **Prisma 7 + PostgreSQL** (Neon em produção; `prisma dev` local)
- **Auth.js v5** (login com e-mail/senha)
- **Recharts** (gráfico de lucro mensal)

## Rodando localmente

```bash
npm install

# 1. Suba o Postgres local de desenvolvimento (fica rodando em segundo plano)
npx prisma dev -d --name mtech
# Copie a URL "TCP" exibida (postgres://...) para DATABASE_URL no .env

# 2. Configure o ambiente
cp .env.example .env   # edite DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD

# 3. Crie as tabelas e o usuário admin
npm run db:push
npm run db:seed

# 4. Rode o app
npm run dev            # http://localhost:3000
```

Login: o e-mail/senha definidos em `ADMIN_EMAIL` / `ADMIN_PASSWORD` no `.env` (o seed cria/atualiza esse usuário).

## Deploy (Vercel + Neon) — custo R$ 0

1. **Neon** (banco): crie uma conta em https://neon.tech, crie um projeto e copie a connection string (`postgres://...sslmode=require`).
2. Aponte o banco de produção uma única vez:
   ```bash
   # No .env, troque DATABASE_URL pela URL do Neon, então:
   npm run db:push
   npm run db:seed
   ```
3. **GitHub**: suba o repositório.
4. **Vercel**: importe o repositório em https://vercel.com/new e configure as variáveis de ambiente:
   - `DATABASE_URL` — connection string do Neon
   - `AUTH_SECRET` — gere com `npx auth secret`
5. Deploy. O build roda `prisma generate` automaticamente (script `postinstall`).

## Comandos úteis

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção (inclui checagem de tipos) |
| `npm run db:push` | Aplica o schema Prisma no banco do `DATABASE_URL` |
| `npm run db:seed` | Cria/atualiza usuário admin e categorias iniciais |
| `npx prisma studio` | Interface visual para inspecionar o banco |

## Regras de negócio principais

- **Custo médio ponderado**: cada nova entrada de compra recalcula o custo unitário do produto: `(qtd_atual × custo_atual + qtd_nova × custo_novo) / qtd_total`. Se o estoque estava zerado, assume o custo da nova compra.
- **Venda**: valida o estoque de cada item, grava um snapshot do custo no momento (`SaleItem.unitCost`) e baixa o estoque em transação. Lucro = total (com desconto) − custo dos itens.
- **Estorno**: excluir uma venda devolve as quantidades ao estoque.
- **Carnês (A receber)**: parcelados ou de saldo livre. O cliente paga qualquer valor em qualquer data; os pagamentos abatem as parcelas em ordem e o lucro (opcional) é realizado na quitação.
- **Serviços**: lucro = valor cobrado − custo com materiais. Só ordens de serviço "Concluído" ou "Entregue" contam na receita/lucro.
- **Produtos com vendas** não podem ser excluídos — apenas desativados (preserva o histórico).
