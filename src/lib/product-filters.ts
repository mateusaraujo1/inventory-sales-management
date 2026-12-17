import type { Prisma } from "@/generated/prisma/client";

// Filtros da tela /estoque. Os valores ficam na URL (?estoque=, ?ordem=);
// o valor padrão nunca vai para a URL (ausência do param = padrão).

export const STOCK_FILTER_DEFAULT = "com";

export const STOCK_FILTER_OPTIONS = [
  { value: STOCK_FILTER_DEFAULT, label: "Com estoque" },
  { value: "sem", label: "Sem estoque" },
  { value: "todos", label: "Todos" },
] as const;

export type StockFilter = (typeof STOCK_FILTER_OPTIONS)[number]["value"];

export const SORT_DEFAULT = "nome";

export const SORT_OPTIONS = [
  { value: SORT_DEFAULT, label: "Nome (A–Z)" },
  { value: "nome-desc", label: "Nome (Z–A)" },
  { value: "recentes", label: "Mais recentes primeiro" },
  { value: "antigos", label: "Mais antigos primeiro" },
] as const;

export type ProductSort = (typeof SORT_OPTIONS)[number]["value"];

export function parseStockFilter(value: string | undefined | null): StockFilter {
  return STOCK_FILTER_OPTIONS.find((o) => o.value === value)?.value ??
    STOCK_FILTER_DEFAULT;
}

export function parseSort(value: string | undefined | null): ProductSort {
  return SORT_OPTIONS.find((o) => o.value === value)?.value ?? SORT_DEFAULT;
}

// Inativos nunca aparecem em "Com estoque": ficam em "Sem estoque" e "Todos",
// identificados pelo badge "Inativo".
export function stockFilterWhere(filter: StockFilter): Prisma.ProductWhereInput {
  switch (filter) {
    case "com":
      return { active: true, quantity: { gt: 0 } };
    case "sem":
      return { OR: [{ quantity: { lte: 0 } }, { active: false }] };
    case "todos":
      return {};
  }
}

// Ordena em memória: o banco usa collation C.UTF-8 (ordem de bytes), que põe
// maiúsculas antes de minúsculas ("CPU" < "Cabo" < "adaptador"). O Collator
// pt-BR ignora caixa/acentos e compara números naturalmente ("8GB" < "16GB").
const nameCollator = new Intl.Collator("pt-BR", {
  sensitivity: "base",
  numeric: true,
});

// Inativos sempre no fim (só aparecem em "Sem estoque"/"Todos").
export function sortProducts<
  T extends { name: string; active: boolean; createdAt: Date },
>(products: T[], sort: ProductSort): T[] {
  const compare = (a: T, b: T): number => {
    switch (sort) {
      case "nome":
        return nameCollator.compare(a.name, b.name);
      case "nome-desc":
        return nameCollator.compare(b.name, a.name);
      case "recentes":
        return b.createdAt.getTime() - a.createdAt.getTime();
      case "antigos":
        return a.createdAt.getTime() - b.createdAt.getTime();
    }
  };
  return [...products].sort(
    (a, b) => Number(b.active) - Number(a.active) || compare(a, b),
  );
}
