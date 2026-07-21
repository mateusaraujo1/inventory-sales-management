import Link from "next/link";
import { History, TriangleAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { ProductDialog } from "@/components/estoque/product-dialog";
import { PurchaseDialog } from "@/components/estoque/purchase-dialog";
import { ProductFilters } from "@/components/estoque/product-filters";
import { ToggleActiveButton } from "@/components/estoque/toggle-active-button";
import { deleteProduct } from "@/actions/products";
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
import { cn } from "@/lib/utils";

export const metadata = { title: "Estoque" };
export const dynamic = "force-dynamic";

export default async function EstoquePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string }>;
}) {
  await requireUser();
  const { q, categoria } = await searchParams;

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: {
        ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
        ...(categoria ? { categoryId: categoria } : {}),
      },
      include: { category: true },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);

  const activeProducts = products.filter((p) => p.active);
  const stockCostValue = activeProducts.reduce(
    (sum, p) => sum + p.quantity * Number(p.costPrice),
    0,
  );
  const stockSaleValue = activeProducts.reduce(
    (sum, p) => sum + p.quantity * Number(p.salePrice ?? p.costPrice),
    0,
  );
  // minStock 0 = alerta desativado para o produto
  const lowStockCount = activeProducts.filter(
    (p) => p.minStock > 0 && p.quantity <= p.minStock,
  ).length;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Estoque"
        description="Produtos e entradas de compra"
      >
        <ProductDialog categories={categories} />
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Valor em estoque (custo)
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {formatBRL(stockCostValue)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Valor potencial de venda
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {formatBRL(stockSaleValue)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Produtos com estoque baixo
            </CardTitle>
          </CardHeader>
          <CardContent
            className={cn(
              "text-2xl font-bold",
              lowStockCount > 0 && "text-amber-600",
            )}
          >
            {lowStockCount}
          </CardContent>
        </Card>
      </div>

      <ProductFilters categories={categories} />

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">Qtd.</TableHead>
                  <TableHead className="text-right">Custo un.</TableHead>
                  <TableHead className="text-right">Venda un.</TableHead>
                  <TableHead className="text-right">Total (custo)</TableHead>
                  <TableHead className="w-44 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-8 text-center text-muted-foreground"
                    >
                      Nenhum produto encontrado.
                    </TableCell>
                  </TableRow>
                )}
                {products.map((product) => {
                  const lowStock =
                    product.active &&
                    product.minStock > 0 &&
                    product.quantity <= product.minStock;
                  return (
                    <TableRow
                      key={product.id}
                      className={cn(!product.active && "opacity-50")}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div>
                            <p className="font-medium">{product.name}</p>
                            {product.description && (
                              <p className="max-w-64 truncate text-xs text-muted-foreground">
                                {product.description}
                              </p>
                            )}
                          </div>
                          {!product.active && (
                            <Badge variant="outline">Inativo</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {product.category.name}
                      </TableCell>
                      <TableCell className="text-right">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 font-medium",
                            lowStock && "text-amber-600",
                          )}
                        >
                          {lowStock && <TriangleAlert className="h-3.5 w-3.5" />}
                          {product.quantity}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        {formatBRL(Number(product.costPrice))}
                      </TableCell>
                      <TableCell className="text-right">
                        {product.salePrice != null
                          ? formatBRL(Number(product.salePrice))
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatBRL(product.quantity * Number(product.costPrice))}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <PurchaseDialog
                            productId={product.id}
                            productName={product.name}
                          />
                          <ProductDialog
                            categories={categories}
                            product={{
                              id: product.id,
                              name: product.name,
                              description: product.description,
                              categoryId: product.categoryId,
                              salePrice:
                                product.salePrice != null
                                  ? Number(product.salePrice)
                                  : null,
                              minStock: product.minStock,
                            }}
                          />
                          <Button
                            render={<Link href={`/estoque/${product.id}`} />}
                            nativeButton={false}
                            variant="ghost"
                            size="icon"
                            aria-label="Histórico de compras"
                            title="Histórico de compras"
                          >
                            <History className="h-4 w-4" />
                          </Button>
                          <ToggleActiveButton
                            productId={product.id}
                            active={product.active}
                          />
                          <ConfirmDeleteButton
                            title="Excluir produto"
                            description={`Tem certeza que deseja excluir "${product.name}"? O histórico de compras dele também será excluído.`}
                            action={deleteProduct.bind(null, product.id)}
                            successMessage="Produto excluído."
                          />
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
    </div>
  );
}
