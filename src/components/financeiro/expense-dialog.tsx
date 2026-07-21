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
import { createExpense, updateExpense } from "@/actions/expenses";
import { todayInputValue } from "@/lib/format";
import type { ExpenseCategoryOption } from "@/lib/finance";

export type ExpenseFormData = {
  id: string;
  name: string;
  description: string | null;
  amount: number;
  date: string; // yyyy-MM-dd
  categoryId: string;
};

export function ExpenseDialog({
  categories,
  expense,
}: {
  categories: ExpenseCategoryOption[];
  expense?: ExpenseFormData;
}) {
  const isEdit = Boolean(expense);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    name: expense?.name ?? "",
    description: expense?.description ?? "",
    amount: expense?.amount != null ? String(expense.amount) : "",
    date: expense?.date ?? todayInputValue(),
    categoryId: expense?.categoryId ?? "",
  });

  function set(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const base = {
      name: form.name,
      description: form.description,
      amount: form.amount === "" ? NaN : Number(form.amount),
      date: form.date,
      categoryId: form.categoryId,
    };
    startTransition(async () => {
      const result = isEdit
        ? await updateExpense({ id: expense!.id, ...base })
        : await createExpense(base);
      if (result.ok) {
        toast.success(isEdit ? "Gasto atualizado." : "Gasto registrado.");
        setOpen(false);
        if (!isEdit) {
          setForm({
            name: "",
            description: "",
            amount: "",
            date: todayInputValue(),
            categoryId: "",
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
          Novo gasto
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar gasto" : "Novo gasto"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="expense-name">Nome *</Label>
            <Input
              id="expense-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex.: Conta de luz"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="expense-amount">Valor (R$) *</Label>
              <Input
                id="expense-amount"
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => set("amount", e.target.value)}
                placeholder="0,00"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-date">Data *</Label>
              <Input
                id="expense-date"
                type="date"
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
                required
              />
            </div>
          </div>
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
            <Label htmlFor="expense-description">Descrição</Label>
            <Textarea
              id="expense-description"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Detalhes do gasto (opcional)"
              rows={2}
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Salvando..." : "Salvar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
