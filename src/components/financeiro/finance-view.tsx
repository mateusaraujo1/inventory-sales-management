"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Package } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { ExpenseChart } from "@/components/financeiro/expense-chart";
import { ExpenseDialog } from "@/components/financeiro/expense-dialog";
import { deleteExpense } from "@/actions/expenses";
import { formatBRL, formatDate } from "@/lib/format";
import {
  monthKey,
  type ExpenseCategoryOption,
  type FinanceEntry,
} from "@/lib/finance";

const ALL = "todas";

export function FinanceView({
  entries,
  months,
  filterCategories,
  formCategories,
}: {
  entries: FinanceEntry[];
  months: { key: string; label: string }[];
  filterCategories: ExpenseCategoryOption[];
  formCategories: ExpenseCategoryOption[];
}) {
  const [categoryId, setCategoryId] = useState<string>(ALL);

  const filtered = useMemo(
    () =>
      categoryId === ALL
        ? entries
        : entries.filter((e) => e.categoryId === categoryId),
    [entries, categoryId],
  );

  const chartData = useMemo(() => {
    const totals = new Map(months.map((m) => [m.key, 0]));
    for (const e of filtered) {
      const key = monthKey(new Date(e.date));
      const current = totals.get(key);
      if (current !== undefined) totals.set(key, current + e.amount);
    }
    return months.map((m) => ({
      month: m.label,
      total: Math.round((totals.get(m.key) ?? 0) * 100) / 100,
    }));
  }, [filtered, months]);

  const rows = useMemo(
    () =>
      [...filtered].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      ),
    [filtered],
  );

  const currentKey = months[months.length - 1]?.key;
  const totalMonth = filtered
    .filter((e) => monthKey(new Date(e.date)) === currentKey)
    .reduce((sum, e) => sum + e.amount, 0);
  const total12m = chartData.reduce((sum, p) => sum + p.total, 0);
  const stockTotal = entries
    .filter((e) => e.kind === "stock")
    .reduce((sum, e) => sum + e.amount, 0);

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Gastos neste mês
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {formatBRL(totalMonth)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Gastos (últimos 12 meses)
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {formatBRL(total12m)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Investido em estoque agora
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {formatBRL(stockTotal)}
          </CardContent>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base">
            Gastos por mês (últimos 12 meses)
          </CardTitle>
          <Select
            value={categoryId}
            onValueChange={(v) => setCategoryId(v ?? ALL)}
            items={[
              { value: ALL, label: "Todas as categorias" },
              ...filterCategories.map((c) => ({ value: c.id, label: c.name })),
            ]}
          >
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas as categorias</SelectItem>
              {filterCategories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          <ExpenseChart data={chartData} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lançamento</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="w-24 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="py-8 text-center text-muted-foreground"
                    >
                      Nenhum lançamento encontrado.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((entry) => {
                  const isStock = entry.kind === "stock";
                  return (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="min-w-0">
                            <p className="font-medium">{entry.name}</p>
                            {entry.description && (
                              <p className="max-w-72 truncate text-xs text-muted-foreground">
                                {entry.description}
                              </p>
                            )}
                          </div>
                          {isStock && (
                            <Badge variant="secondary" className="gap-1">
                              <Package className="h-3 w-3" />
                              Estoque
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {entry.categoryName}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(entry.date)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatBRL(entry.amount)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          {isStock ? (
                            <Button
                              render={
                                <Link href={`/estoque/${entry.productId}`} />
                              }
                              nativeButton={false}
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground"
                            >
                              Ver produto
                            </Button>
                          ) : (
                            <>
                              <ExpenseDialog
                                categories={formCategories}
                                expense={{
                                  id: entry.id,
                                  name: entry.name,
                                  description: entry.description,
                                  amount: entry.amount,
                                  date: entry.date.slice(0, 10),
                                  categoryId: entry.categoryId,
                                }}
                              />
                              <ConfirmDeleteButton
                                title="Excluir gasto"
                                description={`Tem certeza que deseja excluir "${entry.name}"?`}
                                action={deleteExpense.bind(null, entry.id)}
                                successMessage="Gasto excluído."
                              />
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
