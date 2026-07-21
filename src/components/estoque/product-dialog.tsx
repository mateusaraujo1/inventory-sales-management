"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { createProduct, updateProduct } from "@/actions/products";
import { todayInputValue } from "@/lib/format";

export type CategoryOption = { id: string; name: string };

export type ProductFormData = {
  id: string;
  name: string;
  description: string | null;
  categoryId: string;
  salePrice: number | null;
  minStock: number;
};

export function ProductDialog({
  categories,
  product,
}: {
  categories: CategoryOption[];
  product?: ProductFormData;
}) {
  const isEdit = Boolean(product);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    name: product?.name ?? "",
    description: product?.description ?? "",
    categoryId: product?.categoryId ?? "",
    salePrice: product?.salePrice != null ? String(product.salePrice) : "",
    // minStock 0 = sem alerta; exibe campo vazio nesse caso
    minStock:
      product && product.minStock > 0 ? String(product.minStock) : "",
    quantity: "",
    unitCost: "",
    purchaseDate: todayInputValue(),
  });

  function set(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const base = {
      name: form.name,
      description: form.description,
      categoryId: form.categoryId,
      salePrice: form.salePrice === "" ? undefined : Number(form.salePrice),
      minStock: form.minStock === "" ? 0 : Number(form.minStock),
    };
    startTransition(async () => {
      const result = isEdit
        ? await updateProduct({ id: product!.id, ...base })
        : await createProduct({
            ...base,
            quantity: Number(form.quantity),
            unitCost: Number(form.unitCost),
            purchaseDate: form.purchaseDate,
          });
      if (result.ok) {
        toast.success(isEdit ? "Produto atualizado." : "Produto cadastrado.");
        setOpen(false);
        if (!isEdit) {
          setForm({
            name: "",
            description: "",
            categoryId: "",
            salePrice: "",
            minStock: "",
            quantity: "",
            unitCost: "",
            purchaseDate: todayInputValue(),
          });
        }
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {isEdit ? (
        <DialogTrigger
          render={<Button variant="ghost" size="icon" aria-label="Editar" />}
        >
          <Pencil className="h-4 w-4" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus className="h-4 w-4" />
          Novo produto
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar produto" : "Novo produto"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="product-name">Nome *</Label>
            <Input
              id="product-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex.: SSD Kingston 480GB"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="product-description">Descrição</Label>
            <Textarea
              id="product-description"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Detalhes do produto (opcional)"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Categoria *</Label>
              <Select
                value={form.categoryId || null}
                onValueChange={(v) => set("categoryId", v ?? "")}
                items={categories.map((c) => ({ value: c.id, label: c.name }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-sale-price">Preço de venda (R$)</Label>
              <Input
                id="product-sale-price"
                type="number"
                min="0"
                step="0.01"
                value={form.salePrice}
                onChange={(e) => set("salePrice", e.target.value)}
                placeholder="0,00"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="product-min-stock">
              Estoque mínimo — alerta de reposição (opcional)
            </Label>
            <Input
              id="product-min-stock"
              type="number"
              min="0"
              step="1"
              value={form.minStock}
              onChange={(e) => set("minStock", e.target.value)}
              placeholder="Deixe vazio para não alertar"
            />
          </div>

          {!isEdit && (
            <>
              <Separator />
              <p className="text-sm font-medium">Compra inicial (entrada no estoque)</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="product-quantity">Quantidade *</Label>
                  <Input
                    id="product-quantity"
                    type="number"
                    min="1"
                    step="1"
                    value={form.quantity}
                    onChange={(e) => set("quantity", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="product-unit-cost">
                    Valor unitário pago (R$) *
                  </Label>
                  <Input
                    id="product-unit-cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.unitCost}
                    onChange={(e) => set("unitCost", e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-purchase-date">Data da compra *</Label>
                <Input
                  id="product-purchase-date"
                  type="date"
                  value={form.purchaseDate}
                  onChange={(e) => set("purchaseDate", e.target.value)}
                  required
                />
              </div>
            </>
          )}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Salvando..." : "Salvar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
