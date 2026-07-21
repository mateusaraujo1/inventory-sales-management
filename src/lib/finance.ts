/**
 * Categoria virtual "Produtos em estoque": não existe na tabela ExpenseCategory.
 * Todo produto com quantidade > 0 é exibido no financeiro como um lançamento
 * derivado desta categoria (valor = quantidade × custo médio), e some
 * automaticamente quando o estoque zera. Ver src/app/(app)/financeiro/page.tsx.
 */
export const STOCK_CATEGORY_ID = "__estoque__";
export const STOCK_CATEGORY_NAME = "Produtos em estoque";

export type FinanceEntryKind = "expense" | "stock";

/** Lançamento unificado exibido no financeiro (gasto manual OU produto em estoque). */
export type FinanceEntry = {
  id: string;
  name: string;
  description: string | null;
  amount: number;
  /** ISO string — Decimal/Date não serializam para client components. */
  date: string;
  categoryId: string;
  categoryName: string;
  kind: FinanceEntryKind;
  /** Presente apenas quando kind === "stock". */
  productId?: string;
};

export type ExpenseCategoryOption = { id: string; name: string };

/** Chave de mês (UTC) usada para agrupar lançamentos no gráfico. */
export function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
}
