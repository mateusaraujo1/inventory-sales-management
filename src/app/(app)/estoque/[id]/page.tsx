import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireStockViewer } from "@/lib/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { PurchaseDialog } from "@/components/estoque/purchase-dialog";
import { deletePurchase } from "@/actions/products";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Histórico do produto" };
export const dynamic = "force-dynamic";

export default async function ProdutoHistoricoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const canEdit = (await requireStockViewer()).role === "ADMIN";
  const { id } = await params;

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      purchases: { orderBy: { purchaseDate: "desc" } },
    },
  });
  if (!product) notFound();

  const totalPurchased = product.purchases.reduce(
    (sum, p) => sum + p.quantity,
    0,
  );
  const totalInvested = product.purchases.reduce(
    (sum, p) => sum + p.quantity * Number(p.unitCost),
    0,
  );

  return (
    <div className="mx-auto max-w-4xl">
      <Button
        render={<Link href="/estoque" />}
        nativeButton={false}
        variant="ghost"
        size="sm"
        className="mb-2 -ml-2"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para o estoque
      </Button>

      <PageHeader
        title={product.name}
        description={`Categoria: ${product.category.name}`}
      >
        {canEdit && (
          <PurchaseDialog productId={product.id} productName={product.name} />
        )}
        <Badge variant={product.active ? "secondary" : "outline"}>
          {product.active ? "Ativo" : "Inativo"}
        </Badge>
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Em estoque
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {product.quantity}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Custo médio
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {formatBRL(Number(product.costPrice))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Total comprado
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {totalPurchased} un.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Total investido
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {formatBRL(totalInvested)}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Entradas de compra</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead className="text-right">Qtd.</TableHead>
                <TableHead className="text-right">Valor unitário</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Observação</TableHead>
                {canEdit && (
                  <TableHead className="w-16 text-right">Ações</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {product.purchases.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={canEdit ? 6 : 5}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Nenhuma entrada registrada.
                  </TableCell>
                </TableRow>
              )}
              {product.purchases.map((purchase) => (
                <TableRow key={purchase.id}>
                  <TableCell>{formatDate(purchase.purchaseDate)}</TableCell>
                  <TableCell className="text-right">
                    {purchase.quantity}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatBRL(Number(purchase.unitCost))}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatBRL(purchase.quantity * Number(purchase.unitCost))}
                  </TableCell>
                  <TableCell className="max-w-48 truncate text-muted-foreground">
                    {purchase.note ?? "—"}
                  </TableCell>
                  {canEdit && (
                    <TableCell className="text-right">
                      <ConfirmDeleteButton
                        title="Excluir entrada"
                        description="A quantidade desta compra será removida do estoque atual."
                        action={deletePurchase.bind(null, purchase.id)}
                        successMessage="Entrada excluída."
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
