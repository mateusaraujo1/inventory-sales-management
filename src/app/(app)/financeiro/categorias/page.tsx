import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { ExpenseCategoryDialog } from "@/components/financeiro/expense-category-dialog";
import { deleteExpenseCategory } from "@/actions/expenses";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Categorias financeiras" };
export const dynamic = "force-dynamic";

export default async function FinanceiroCategoriasPage() {
  await requireUser();

  const categories = await prisma.expenseCategory.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { expenses: true } } },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Categorias financeiras"
        description='Categorias dos gastos. "Produtos em estoque" é automática e não aparece aqui.'
      >
        <Button
          render={<Link href="/financeiro" />}
          nativeButton={false}
          variant="outline"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
        <ExpenseCategoryDialog />
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Lançamentos</TableHead>
                <TableHead>Criada em</TableHead>
                <TableHead className="w-24 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Nenhuma categoria cadastrada.
                  </TableCell>
                </TableRow>
              )}
              {categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell className="font-medium">{category.name}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {category._count.expenses}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(category.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end">
                      <ExpenseCategoryDialog
                        category={{ id: category.id, name: category.name }}
                      />
                      <ConfirmDeleteButton
                        title="Excluir categoria"
                        description={`Tem certeza que deseja excluir a categoria "${category.name}"?`}
                        action={deleteExpenseCategory.bind(null, category.id)}
                        successMessage="Categoria excluída."
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
