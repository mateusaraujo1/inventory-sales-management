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
import { createService, updateService } from "@/actions/services";
import { SERVICE_STATUS_LABELS } from "@/components/servicos/service-status-badge";
import { formatBRL, todayInputValue } from "@/lib/format";

export type ServiceFormData = {
  id: string;
  date: string; // yyyy-MM-dd
  title: string;
  description: string | null;
  customerId: string | null;
  equipment: string | null;
  price: number;
  cost: number;
  status: string;
};

export type ServiceCustomerOption = { id: string; name: string };

const NO_CUSTOMER = "sem-cliente";

export function ServiceDialog({
  customers,
  service,
}: {
  customers: ServiceCustomerOption[];
  service?: ServiceFormData;
}) {
  const isEdit = Boolean(service);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const emptyForm = {
    date: todayInputValue(),
    title: "",
    description: "",
    customerId: NO_CUSTOMER,
    equipment: "",
    price: "",
    cost: "",
    status: "CONCLUIDO",
  };
  const [form, setForm] = useState(
    service
      ? {
          date: service.date,
          title: service.title,
          description: service.description ?? "",
          customerId: service.customerId ?? NO_CUSTOMER,
          equipment: service.equipment ?? "",
          price: String(service.price),
          cost: String(service.cost),
          status: service.status,
        }
      : emptyForm,
  );

  function set(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  const profit = (Number(form.price) || 0) - (Number(form.cost) || 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const input = {
      date: form.date,
      title: form.title,
      description: form.description,
      customerId: form.customerId === NO_CUSTOMER ? undefined : form.customerId,
      equipment: form.equipment,
      price: Number(form.price),
      cost: form.cost === "" ? 0 : Number(form.cost),
      status: form.status as
        | "ORCAMENTO"
        | "EM_ANDAMENTO"
        | "CONCLUIDO"
        | "ENTREGUE",
    };
    startTransition(async () => {
      const result = isEdit
        ? await updateService({ id: service!.id, ...input })
        : await createService(input);
      if (result.ok) {
        toast.success(isEdit ? "Serviço atualizado." : "Serviço registrado.");
        setOpen(false);
        if (!isEdit) setForm(emptyForm);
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
          Novo serviço
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar serviço" : "Novo serviço"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="service-title">Serviço *</Label>
            <Input
              id="service-title"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Ex.: Limpeza completa + troca de pasta térmica"
              autoFocus
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="service-description">Descrição</Label>
            <Textarea
              id="service-description"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Detalhes do serviço (opcional)"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Cliente</Label>
              <Select
                value={form.customerId}
                onValueChange={(v) => set("customerId", v ?? NO_CUSTOMER)}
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
              <Label htmlFor="service-equipment">Equipamento</Label>
              <Input
                id="service-equipment"
                value={form.equipment}
                onChange={(e) => set("equipment", e.target.value)}
                placeholder="Ex.: Notebook Dell G15"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="service-date">Data *</Label>
              <Input
                id="service-date"
                type="date"
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) => set("status", v ?? "CONCLUIDO")}
                items={Object.entries(SERVICE_STATUS_LABELS).map(
                  ([value, label]) => ({ value, label }),
                )}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SERVICE_STATUS_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="service-price">Valor cobrado (R$) *</Label>
              <Input
                id="service-price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => set("price", e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="service-cost">Custo com materiais (R$)</Label>
              <Input
                id="service-cost"
                type="number"
                min="0"
                step="0.01"
                value={form.cost}
                onChange={(e) => set("cost", e.target.value)}
                placeholder="Ex.: pasta térmica"
              />
            </div>
          </div>
          <p className="text-sm">
            Lucro do serviço:{" "}
            <span
              className={
                profit >= 0
                  ? "font-medium text-emerald-600"
                  : "font-medium text-destructive"
              }
            >
              {formatBRL(profit)}
            </span>
          </p>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Salvando..." : "Salvar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
