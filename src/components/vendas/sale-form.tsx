"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { createSale } from "@/actions/sales";
import { formatBRL, todayInputValue } from "@/lib/format";

export type SaleProductOption = {
  id: string;
  name: string;
  quantity: number;
  costPrice: number;
  salePrice: number | null;
};

export type SaleCustomerOption = { id: string; name: string };

type ItemRow = {
  key: number;
  productId: string;
  quantity: string;
  unitPrice: string;
};

const NO_CUSTOMER = "sem-cliente";
let nextKey = 1;

export function SaleForm({
  products,
  customers,
}: {
  products: SaleProductOption[];
  customers: SaleCustomerOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [date, setDate] = useState(todayInputValue());
  const [customerId, setCustomerId] = useState(NO_CUSTOMER);
  const [discount, setDiscount] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<ItemRow[]>([
    { key: 0, productId: "", quantity: "1", unitPrice: "" },
  ]);

  const productById = new Map(products.map((p) => [p.id, p]));

  function addItem() {
    setItems((rows) => [
      ...rows,
      { key: nextKey++, productId: "", quantity: "1", unitPrice: "" },
    ]);
  }

  function removeItem(key: number) {
    setItems((rows) => rows.filter((r) => r.key !== key));
  }

  function updateItem(key: number, patch: Partial<ItemRow>) {
    setItems((rows) =>
      rows.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    );
  }

  function handleProductChange(key: number, productId: string) {
    const product = productById.get(productId);
    updateItem(key, {
      productId,
      unitPrice:
        product?.salePrice != null ? String(product.salePrice) : "",
    });
  }

  const subtotal = items.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unitPrice) || 0;
    return sum + qty * price;
  }, 0);
  const totalCost = items.reduce((sum, item) => {
    const product = productById.get(item.productId);
    if (!product) return sum;
    return sum + (Number(item.quantity) || 0) * product.costPrice;
  }, 0);
  const discountValue = Number(discount) || 0;
  const total = subtotal - discountValue;
  const profit = total - totalCost;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await createSale({
        date,
        customerId: customerId === NO_CUSTOMER ? undefined : customerId,
        discount: discountValue,
        note,
        items: items.map((item) => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
        })),
      });
      if (result.ok) {
        toast.success("Venda registrada.");
        router.push("/vendas");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados da venda</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="sale-date">Data *</Label>
            <Input
              id="sale-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Cliente</Label>
            <Select
              value={customerId}
              onValueChange={(v) => setCustomerId(v ?? NO_CUSTOMER)}
              items={[
                { value: NO_CUSTOMER, label: "Sem cliente" },
                ...customers.map((c) => ({ value: c.id, label: c.name })),
              ]}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CUSTOMER}>Sem cliente</SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sale-note">Observação</Label>
            <Input
              id="sale-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Opcional"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Produtos</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus className="h-4 w-4" />
            Adicionar produto
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {items.map((item) => {
            const product = productById.get(item.productId);
            return (
              <div
                key={item.key}
                className="grid grid-cols-1 gap-3 rounded-md border p-3 sm:grid-cols-[1fr_110px_150px_40px] sm:items-end"
              >
                <div className="space-y-2">
                  <Label>Produto *</Label>
                  <Select
                    value={item.productId || null}
                    onValueChange={(v) => handleProductChange(item.key, v ?? "")}
                    items={products.map((p) => ({
                      value: p.id,
                      label: p.name,
                    }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Selecione o produto" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem
                          key={p.id}
                          value={p.id}
                          disabled={p.quantity <= 0}
                        >
                          {p.name} — {p.quantity} em estoque
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {product && (
                    <p className="text-xs text-muted-foreground">
                      Custo médio: {formatBRL(product.costPrice)} · Disponível:{" "}
                      {product.quantity}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Qtd. *</Label>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    max={product?.quantity}
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(item.key, { quantity: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Valor un. (R$) *</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) =>
                      updateItem(item.key, { unitPrice: e.target.value })
                    }
                    required
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remover item"
                  onClick={() => removeItem(item.key)}
                  disabled={items.length === 1}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resumo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="sale-discount">Desconto (R$)</Label>
              <Input
                id="sale-discount"
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="0,00"
              />
            </div>
          </div>
          <Separator />
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatBRL(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Desconto</span>
              <span>- {formatBRL(discountValue)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold">
              <span>Total da venda</span>
              <span>{formatBRL(total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Custo dos produtos</span>
              <span>{formatBRL(totalCost)}</span>
            </div>
            <div className="flex justify-between font-medium">
              <span>Lucro estimado</span>
              <span className={profit >= 0 ? "text-emerald-600" : "text-destructive"}>
                {formatBRL(profit)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
        {pending ? "Registrando..." : "Registrar venda"}
      </Button>
    </form>
  );
}
