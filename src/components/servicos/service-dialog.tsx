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
import {
  CustomerSelect,
  type CustomerOption,
} from "@/components/clientes/customer-select";
import { createService, updateService } from "@/actions/services";
import { formatBRL, todayInputValue } from "@/lib/format";
import {
  SERVICE_PRIORITIES,
  SERVICE_PRIORITY_LABELS,
  SERVICE_STATUSES,
  SERVICE_STATUS_LABELS,
  formatServiceNumber,
  type ServicePriority,
  type ServiceStatus,
} from "@/lib/services";

export type ServiceFormData = {
  id: string;
  number: number;
  date: string; // yyyy-MM-dd
  title: string;
  description: string | null;
  customerId: string | null;
  equipment: string | null;
  reportedIssue: string | null;
  accessories: string | null;
  price: number;
  cost: number;
  status: ServiceStatus;
  priority: ServicePriority;
  dueDate: string | null; // yyyy-MM-dd
};

const statusItems = SERVICE_STATUSES.map((value) => ({
  value,
  label: SERVICE_STATUS_LABELS[value],
}));

const priorityItems = SERVICE_PRIORITIES.map((value) => ({
  value,
  label: SERVICE_PRIORITY_LABELS[value],
}));

// Montado só com o dialog aberto, então sempre parte dos dados atuais (o status
// pode ter mudado pelo badge da tabela).
function ServiceForm({
  customers,
  service,
  onDone,
}: {
  customers: CustomerOption[];
  service?: ServiceFormData;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    date: service?.date ?? todayInputValue(),
    title: service?.title ?? "",
    description: service?.description ?? "",
    customerId: service?.customerId ?? "",
    equipment: service?.equipment ?? "",
    reportedIssue: service?.reportedIssue ?? "",
    accessories: service?.accessories ?? "",
    price: service ? String(service.price) : "",
    cost: service ? String(service.cost) : "",
    status: service?.status ?? ("ABERTO" as ServiceStatus),
    priority: service?.priority ?? ("MEDIA" as ServicePriority),
    dueDate: service?.dueDate ?? "",
  });

  function set<K extends keyof typeof form>(field: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  const profit = (Number(form.price) || 0) - (Number(form.cost) || 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const input = {
      ...form,
      customerId: form.customerId || undefined,
      price: Number(form.price), // vazio = 0 (ainda sem orçamento)
      cost: Number(form.cost),
    };
    startTransition(async () => {
      const result = service
        ? await updateService({ id: service.id, ...input })
        : await createService(input);
      if (result.ok) {
        toast.success(
          service
            ? "Ordem de serviço atualizada."
            : "Ordem de serviço registrada.",
        );
        onDone();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="service-customer">Cliente</Label>
          <CustomerSelect
            id="service-customer"
            customers={customers}
            value={form.customerId}
            onValueChange={(v) => set("customerId", v)}
            optional
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="service-equipment">Equipamento</Label>
          <Input
            id="service-equipment"
            value={form.equipment}
            onChange={(e) => set("equipment", e.target.value)}
            placeholder="Ex.: Notebook Dell G15"
            maxLength={120}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="service-issue">Defeito relatado</Label>
        <Textarea
          id="service-issue"
          value={form.reportedIssue}
          onChange={(e) => set("reportedIssue", e.target.value)}
          placeholder="O que o cliente relatou (opcional)"
          maxLength={500}
          rows={2}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="service-accessories">Acessórios deixados</Label>
        <Input
          id="service-accessories"
          value={form.accessories}
          onChange={(e) => set("accessories", e.target.value)}
          placeholder="Ex.: carregador, capa (opcional)"
          maxLength={200}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="service-title">Serviço *</Label>
        <Input
          id="service-title"
          value={form.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="Ex.: Limpeza completa + troca de pasta térmica"
          maxLength={120}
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
          maxLength={500}
          rows={2}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="service-status">Status</Label>
          <Select
            value={form.status}
            onValueChange={(v) => v && set("status", v as ServiceStatus)}
            items={statusItems}
          >
            <SelectTrigger id="service-status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="service-priority">Prioridade</Label>
          <Select
            value={form.priority}
            onValueChange={(v) => v && set("priority", v as ServicePriority)}
            items={priorityItems}
          >
            <SelectTrigger id="service-priority" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {priorityItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="service-date">Entrada *</Label>
          <Input
            id="service-date"
            type="date"
            value={form.date}
            onChange={(e) => set("date", e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="service-due-date">Previsão de entrega</Label>
          <Input
            id="service-due-date"
            type="date"
            value={form.dueDate}
            onChange={(e) => set("dueDate", e.target.value)}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="service-price">Valor cobrado (R$)</Label>
          <Input
            id="service-price"
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(e) => set("price", e.target.value)}
            placeholder="Vazio = a definir"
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
  );
}

export function ServiceDialog({
  customers,
  service,
}: {
  customers: CustomerOption[];
  service?: ServiceFormData;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {service ? (
        <DialogTrigger
          render={<Button variant="ghost" size="icon" aria-label="Editar" />}
        >
          <Pencil className="h-4 w-4" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus className="h-4 w-4" />
          Nova OS
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {service
              ? `Editar ${formatServiceNumber(service.number)}`
              : "Nova ordem de serviço"}
          </DialogTitle>
        </DialogHeader>
        <ServiceForm
          customers={customers}
          service={service}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
