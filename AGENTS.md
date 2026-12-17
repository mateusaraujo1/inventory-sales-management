<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# M-Tech Informática — guia do repositório

Sistema de gestão (estoque, vendas, serviços, clientes, financeiro) da loja **M-Tech Informática**. Interface 100% em **português (pt-BR)**, valores em **R$**. Um usuário admin (o dono), criado pelo seed, e usuários opcionais que só visualizam o estoque.

## Comandos

```bash
npm run dev          # dev server (precisa do Postgres local: npx prisma dev -d --name mtech)
npm run build        # build de produção + type check (não há testes unitários; o build é a verificação)
npm run lint         # ESLint (eslint-config-next)
npm run db:push      # aplica o schema no banco (usado no lugar de migrate — ver abaixo)
npm run db:seed      # upsert do usuário admin (ADMIN_EMAIL/ADMIN_PASSWORD do .env) + categorias de produto e financeiras
npx prisma generate  # regenera o client em src/generated/prisma (roda no postinstall)
```

- **`prisma migrate dev` NÃO funciona** contra o servidor `prisma dev` local (P1017 com o shadow DB). Use sempre `npm run db:push`.
- O client Prisma é **gerado em `src/generated/prisma`** (gitignored). Importe `PrismaClient` de `@/generated/prisma/client`, nunca de `@prisma/client`.
- Prisma 7: a connection string fica em `prisma.config.ts` (CLI) e no adapter `PrismaPg` em `src/lib/prisma.ts` (runtime) — o schema não tem `url`.
- `.env` esperado: `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (produção usa Neon + Vercel — só `DATABASE_URL` e `AUTH_SECRET`).

## Arquitetura

- **Next.js 16 App Router**. Páginas protegidas ficam em `src/app/(app)/` — o layout desse grupo chama `requireUser()` (redirect para `/login`). Toda página usa `export const dynamic = "force-dynamic"`.
- **Mutations são Server Actions** em `src/actions/*.ts`: recebem objetos planos, validam com Zod, chamam `requireUser()` no início e retornam `ActionResult` (`{ ok: true } | { ok: false, error }` — helpers `actionOk`/`actionError` em `src/lib/action-result.ts`; erros de negócio em pt-BR para toast). Nunca lançam exceção para erro de negócio; `revalidatePath` após cada mutation.
- **Auth.js v5** em `src/lib/auth.ts` (Credentials + bcryptjs + JWT). Handler em `src/app/api/auth/[...nextauth]/route.ts`.
- **Dinheiro**: `Decimal(10,2)` no banco. Converta com `Number(...)` na fronteira servidor→cliente (Decimal não serializa para client components). Formatação via `formatBRL`/`formatDate` de `src/lib/format.ts`.

### Perfis de acesso (`User.role`)

- `requireUser()` exige `ADMIN` e é o padrão em **toda** página e server action; quem não é admin vai para `/estoque`.
- `ESTOQUE_LEITURA` só visualiza `/estoque` e `/estoque/[id]`. Essas páginas e o layout usam `requireStockViewer()` e escondem as ações com `canEdit`. **Nunca** use `requireStockViewer()` em server action.
- O perfil é lido do banco a cada requisição (`getCurrentUser`), não do JWT. Criar usuário ou redefinir a senha: `npx tsx prisma/create-stock-user.ts <email> "<nome>"`.

### Regras de negócio críticas (invariantes de estoque)

- `Product.quantity` e `Product.costPrice` são derivados de movimentações e **só mudam em transação**:
  - Nova compra (`addPurchase`): incrementa quantity e recalcula costPrice por **média ponderada**.
  - Venda (`createSale`): valida estoque, grava snapshot do custo em `SaleItem.unitCost`, decrementa quantity; lucro = total − custo (desconto reduz lucro).
  - Excluir venda/compra reverte o estoque (compra só se não ficar negativo).
- Produto com vendas não pode ser excluído (soft-delete via `active`); categoria em uso não pode ser excluída.
- Só serviços `CONCLUIDO`/`ENTREGUE` entram em receita/lucro nos agregados: use `REVENUE_SERVICE_STATUSES` (`src/lib/services.ts`), sempre pelo mês da **entrada** (`Service.date`).

### Financeiro (`/financeiro`) — integração estoque é DERIVADA, não sincronizada

- Gastos manuais são o modelo `Expense` (nome, valor, data, descrição?, `ExpenseCategory`). Actions em `src/actions/expenses.ts`; categorias financeiras têm CRUD próprio (bloqueiam o nome reservado da categoria virtual). Sub-página `/financeiro/categorias`.
- **Produtos em estoque aparecem no financeiro como lançamentos VIRTUAIS**, calculados na leitura da página (`financeiro/page.tsx`) a partir de `Product` com `quantity > 0` — valor = `quantity × costPrice`, categoria virtual `STOCK_CATEGORY_ID`/`_NAME` de `src/lib/finance.ts`. **Não há tabela nem sincronização**: some sozinho quando a venda zera o estoque. **Nunca** adicione código de sync em `sales.ts`/`products.ts` para isso — quebraria as invariantes de estoque de graça.
- Essas linhas de estoque são somente-leitura no financeiro (sem editar/excluir). O filtro por categoria e o gráfico mensal (últimos 12 meses, chave UTC via `monthKey`) são client-side em `finance-view.tsx`.

### Tarefas (`/tarefas`) — kanban

- Modelo `Task`; regras compartilhadas (rótulos, `positionBetween`, vencimento) em `src/lib/tasks.ts`. `position` é **fracionária**: mover grava só a tarefa movida; `moveTask` renumera a coluna quando os vizinhos ficam próximos demais.
- `completedAt` é mantido por `moveTask` (preenche ao entrar em `FEITO`, limpa ao sair). `updateTask` não mexe em status/ordem.
- A coluna "Feito" mostra só os últimos 30 dias (`?feitas=todas` mostra tudo).
- "Hoje" no servidor vem de `todayInBrazil()` — a Vercel roda em UTC.
- Arrastar usa `@dnd-kit`. Dialogs ficam no `TaskBoard`, não no card: eventos de portais borbulham no React e iniciariam um arraste.

### Ordens de Serviço (`/servicos`)

- A OS é o modelo `Service` (não há modelo separado). Rótulos, regras de status, atraso e filtros ficam em `src/lib/services.ts`.
- `number` é autoincrement: nunca grave nem renumere. Exiba com `formatServiceNumber` (`OS #0001`).
- `closedAt` é mantido pelas actions (preenche ao entrar em `CONCLUIDO`/`ENTREGUE`, limpa ao sair). Serviços anteriores às OS têm `closedAt` nulo.
- O comprovante impresso (`ServiceReceipt`) vai para o cliente: **nunca** inclua custo ou lucro.
- Banco anterior às OS: rode `prisma/prepare-service-orders.sql` **antes** do `db:push` (numera por `createdAt`).

### Carnês (`/parcelas`, "A receber") — tudo DERIVADO dos pagamentos

- `InstallmentPlan` é `PARCELADO` (com `Installment`) ou `SALDO_LIVRE` (só saldo, sem vencimento, nunca atrasa). A fonte da verdade é `InstallmentPayment`: saldo, status das parcelas (FIFO), quitação e lucro são calculados em `derivePlan` (`src/lib/installments.ts`, função pura). **Nunca** grave status de parcela.
- Leia sempre por `getPlans`/`getPlansSummary` (`src/lib/installments-data.ts`). Somas em centavos (`toCents`/`sumMoney`).
- Pagamento aceita qualquer valor > 0, inclusive acima do saldo (só avisa).
- Lucro (`totalAmount − costAmount`) é previsto até quitar e realizado na data do pagamento que quitou; `trackProfit = false` fica fora de qualquer cálculo. **Não** some com `Sale.profit` nem mexa em estoque.
- Carga em lote: `npx tsx prisma/seed-installments.ts <arquivo.json> [--apply]`, idempotente. O JSON fica **fora do repositório** (é público e os dados são de clientes).

## UI — shadcn com Base UI (não Radix!)

Os componentes de `src/components/ui/` usam **@base-ui**. Diferenças que causam erro de build/bug se ignoradas:

- **Não existe `asChild`**. Use `render`: `<Button render={<Link href="..." />}>texto</Button>`, `<DialogTrigger render={<Button />}>texto</DialogTrigger>`.
- **`Select` precisa da prop `items`** (`[{ value, label }]`) para exibir o rótulo do item selecionado — sem ela o trigger mostra o valor bruto.
- `onValueChange` do Select entrega `string | null`.
- Campo de cliente em formulário: use `CustomerSelect` (`src/components/clientes/customer-select.tsx`), que já traz a busca e o "+" para cadastrar sem sair do formulário.

Padrão de CRUD: página server component busca dados com Prisma → tabela shadcn → dialogs client components (`*-dialog.tsx` em `src/components/<domínio>/`) que chamam a server action e mostram `toast` (sonner).

## Verificação

Não há suite de testes no repo. Para verificar mudanças de fluxo: `npm run build` + subir `npm run dev` e exercitar o fluxo real (login com as credenciais do `.env`): categoria → produto com compra inicial → segunda compra (média ponderada) → venda multi-item (baixa de estoque/lucro) → serviço → dashboard → financeiro (gasto manual + produto em estoque virando lançamento virtual, filtro por categoria).

`playwright` está instalado como devDependency, mas **não há config (`playwright.config.*`), pasta de testes nem script npm** — use-o de forma ad-hoc para dirigir o navegador / tirar screenshots ao validar um fluxo; não existe suíte para rodar.
