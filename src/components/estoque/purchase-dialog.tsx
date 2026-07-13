"use client";

import { useState, useTransition } from "react";
import { PackagePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addPurchase } from "@/actions/products";
import { todayInputValue } from "@/lib/format";

export function PurchaseDialog({
  productId,
  productName,
}: {
  productId: string;
  productName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    quantity: "",
    unitCost: "",
    purchaseDate: todayInputValue(),
    note: "",
  });

  function set(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await addPurchase({
        productId,
        quantity: Number(form.quantity),
        unitCost: Number(form.unitCost),
        purchaseDate: form.purchaseDate,
        note: form.note,
      });
      if (result.ok) {
        toast.success("Entrada registrada no estoque.");
        setOpen(false);
        setForm({
          quantity: "",
          unitCost: "",
          purchaseDate: todayInputValue(),
          note: "",
        });
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="Registrar compra" />
        }
      >
        <PackagePlus className="h-4 w-4" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova entrada de estoque</DialogTitle>
          <DialogDescription>{productName}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="purchase-quantity">Quantidade *</Label>
              <Input
                id="purchase-quantity"
                type="number"
                min="1"
                step="1"
                value={form.quantity}
                onChange={(e) => set("quantity", e.target.value)}
                autoFocus
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchase-unit-cost">Valor unitário (R$) *</Label>
              <Input
                id="purchase-unit-cost"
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
            <Label htmlFor="purchase-date">Data da compra *</Label>
            <Input
              id="purchase-date"
              type="date"
              value={form.purchaseDate}
              onChange={(e) => set("purchaseDate", e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="purchase-note">Observação</Label>
            <Input
              id="purchase-note"
              value={form.note}
              onChange={(e) => set("note", e.target.value)}
              placeholder="Ex.: fornecedor, nota fiscal (opcional)"
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Salvando..." : "Registrar entrada"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
