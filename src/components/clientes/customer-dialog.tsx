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
import { createCustomer, updateCustomer } from "@/actions/customers";
import type { ActionResult } from "@/lib/action-result";

export type CustomerFormData = {
  id?: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
};

/** Com `open`, é controlado por quem usa e não mostra o botão. */
export function CustomerDialog({
  customer,
  open: controlledOpen,
  onOpenChange,
  onCreated,
}: {
  customer?: CustomerFormData;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCreated?: (customer: { id: string; name: string }) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    email: customer?.email ?? "",
    notes: customer?.notes ?? "",
  });
  const [pending, startTransition] = useTransition();
  const isEdit = Boolean(customer?.id);

  function set(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Dentro de outro <form>, o submit borbulharia pelo portal e o enviaria
    e.stopPropagation();
    startTransition(async () => {
      const result: ActionResult & { id?: string } = isEdit
        ? await updateCustomer({ id: customer!.id!, ...form })
        : await createCustomer(form);
      if (result.ok) {
        toast.success(isEdit ? "Cliente atualizado." : "Cliente cadastrado.");
        if (result.id) {
          onCreated?.({ id: result.id, name: form.name.trim() });
        }
        setOpen(false);
        if (!isEdit) setForm({ name: "", phone: "", email: "", notes: "" });
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {controlledOpen !== undefined ? null : isEdit ? (
        <DialogTrigger
          render={<Button variant="ghost" size="icon" aria-label="Editar" />}
        >
          <Pencil className="h-4 w-4" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus className="h-4 w-4" />
          Novo cliente
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar cliente" : "Novo cliente"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="customer-name">Nome *</Label>
            <Input
              id="customer-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Nome do cliente"
              autoFocus
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="customer-phone">Telefone</Label>
              <Input
                id="customer-phone"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="(00) 00000-0000"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-email">E-mail</Label>
              <Input
                id="customer-email"
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="email@exemplo.com"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer-notes">Observações</Label>
            <Textarea
              id="customer-notes"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Anotações sobre o cliente"
              rows={3}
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
