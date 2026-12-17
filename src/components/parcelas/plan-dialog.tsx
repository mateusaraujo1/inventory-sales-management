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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  CustomerSelect,
  type CustomerOption,
} from "@/components/clientes/customer-select";
import {
  createInstallmentPlan,
  updateInstallmentPlan,
} from "@/actions/installments";
import { formatBRL, todayInputValue } from "@/lib/format";
import {
  addMonths,
  DEFAULT_PLAN_DESCRIPTION,
  MAX_INSTALLMENTS,
  PLAN_TYPE_LABELS,
  PLAN_TYPES,
  sumMoney,
  type PlanType,
  type PlanView,
} from "@/lib/installments";

type Row = { amount: string; dueDate: string };

const typeItems = PLAN_TYPES.map((value) => ({
  value,
  label: PLAN_TYPE_LABELS[value],
}));

function parseAmount(value: string): number {
  return value === "" ? NaN : Number(value);
}

function dueDateFor(firstDate: string, index: number): string {
  return firstDate ? addMonths(firstDate, index) : "";
}

// Montado só com o dialog aberto, então sempre parte dos dados atuais.
function PlanForm({
  customers,
  defaultCustomerId,
  plan,
  onDone,
}: {
  customers: CustomerOption[];
  defaultCustomerId?: string;
  plan?: PlanView;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [customerId, setCustomerId] = useState(
    plan?.customerId ?? defaultCustomerId ?? "",
  );
  const [description, setDescription] = useState(plan?.description ?? "");
  const [note, setNote] = useState(plan?.note ?? "");
  const [trackProfit, setTrackProfit] = useState(plan?.trackProfit ?? true);
  const [cost, setCost] = useState(plan?.cost != null ? String(plan.cost) : "");

  const [type, setType] = useState<PlanType>("PARCELADO");
  const [balance, setBalance] = useState("");
  const [count, setCount] = useState("1");
  const [amount, setAmount] = useState("");
  const [firstDate, setFirstDate] = useState(todayInputValue);
  const [rows, setRows] = useState<Row[]>(() => [
    { amount: "", dueDate: firstDate },
  ]);

  function changeCount(value: string) {
    setCount(value);
    const size = Math.min(Math.floor(Number(value)), MAX_INSTALLMENTS);
    if (!(size >= 1)) return;
    // Mantém as linhas já ajustadas à mão
    setRows((current) =>
      Array.from(
        { length: size },
        (_, i) => current[i] ?? { amount, dueDate: dueDateFor(firstDate, i) },
      ),
    );
  }

  function changeAmount(value: string) {
    setAmount(value);
    setRows((current) => current.map((row) => ({ ...row, amount: value })));
  }

  function changeFirstDate(value: string) {
    setFirstDate(value);
    setRows((current) =>
      current.map((row, i) => ({ ...row, dueDate: dueDateFor(value, i) })),
    );
  }

  function changeRow(index: number, patch: Partial<Row>) {
    setRows((current) =>
      current.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  const total =
    type === "PARCELADO"
      ? sumMoney(rows.map((row) => Number(row.amount) || 0))
      : Number(balance) || 0;
  const planTotal = plan?.total ?? total;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const details = {
      customerId,
      description,
      note,
      trackProfit,
      costAmount: trackProfit && cost !== "" ? Number(cost) : null,
    };
    startTransition(async () => {
      const result = plan
        ? await updateInstallmentPlan({ id: plan.id, ...details })
        : await createInstallmentPlan(
            type === "PARCELADO"
              ? {
                  ...details,
                  type,
                  installments: rows.map((row) => ({
                    amount: parseAmount(row.amount),
                    dueDate: row.dueDate,
                  })),
                }
              : { ...details, type, totalAmount: parseAmount(balance) },
          );
      if (result.ok) {
        toast.success(plan ? "Carnê atualizado." : "Carnê criado.");
        onDone();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="plan-customer">Cliente *</Label>
        <CustomerSelect
          id="plan-customer"
          customers={customers}
          value={customerId}
          onValueChange={setCustomerId}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="plan-description">Descrição</Label>
        <Input
          id="plan-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={`Ex.: TV, Tablet (em branco: "${DEFAULT_PLAN_DESCRIPTION}")`}
          maxLength={120}
        />
      </div>

      {!plan && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="plan-type">Tipo</Label>
              <Select
                value={type}
                onValueChange={(v) => setType((v ?? "PARCELADO") as PlanType)}
                items={typeItems}
              >
                <SelectTrigger id="plan-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {typeItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {type === "SALDO_LIVRE" && (
              <div className="space-y-2">
                <Label htmlFor="plan-balance">Saldo devedor (R$) *</Label>
                <Input
                  id="plan-balance"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  placeholder="0,00"
                  required
                />
              </div>
            )}
          </div>
          {type === "SALDO_LIVRE" ? (
            <p className="text-xs text-muted-foreground">
              Sem parcelas nem vencimento: o cliente abate quando puder.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="plan-count">Parcelas *</Label>
                  <Input
                    id="plan-count"
                    type="number"
                    min="1"
                    max={MAX_INSTALLMENTS}
                    step="1"
                    value={count}
                    onChange={(e) => changeCount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-amount">Valor (R$) *</Label>
                  <Input
                    id="plan-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(e) => changeAmount(e.target.value)}
                    placeholder="0,00"
                    required
                  />
                </div>
                <div className="col-span-2 space-y-2 sm:col-span-1">
                  <Label htmlFor="plan-first-date">Próxima em *</Label>
                  <Input
                    id="plan-first-date"
                    type="date"
                    value={firstDate}
                    onChange={(e) => changeFirstDate(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="max-h-52 space-y-2 overflow-y-auto rounded-md border p-2">
                {rows.map((row, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-8 shrink-0 text-center text-xs text-muted-foreground">
                      {i + 1}ª
                    </span>
                    <Input
                      type="number"
                      min="0.01"
                      step="0.01"
                      aria-label={`Valor da parcela ${i + 1}`}
                      value={row.amount}
                      onChange={(e) =>
                        changeRow(i, { amount: e.target.value })
                      }
                      required
                    />
                    <Input
                      type="date"
                      aria-label={`Vencimento da parcela ${i + 1}`}
                      value={row.dueDate}
                      onChange={(e) =>
                        changeRow(i, { dueDate: e.target.value })
                      }
                      required
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <div className="space-y-3 rounded-md border p-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={trackProfit}
            onChange={(e) => setTrackProfit(e.target.checked)}
          />
          Calcular lucro
        </label>
        {trackProfit ? (
          <div className="space-y-2">
            <Label htmlFor="plan-cost">Valor investido (R$) *</Label>
            <Input
              id="plan-cost"
              type="number"
              min="0"
              step="0.01"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0,00"
              required
            />
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Apenas registro: fica fora de qualquer cálculo de lucro.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="plan-note">Observação</Label>
        <Textarea
          id="plan-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Opcional"
          maxLength={500}
          rows={2}
        />
      </div>

      <p className="flex flex-wrap justify-between gap-2 text-sm">
        <span>
          Valor total: <strong>{formatBRL(planTotal)}</strong>
        </span>
        {trackProfit && cost !== "" && (
          <span className="text-muted-foreground">
            Lucro: {formatBRL(planTotal - Number(cost))}
          </span>
        )}
      </p>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Salvando..." : "Salvar"}
      </Button>
    </form>
  );
}

export function PlanDialog({
  customers,
  defaultCustomerId,
  plan,
}: {
  customers: CustomerOption[];
  defaultCustomerId?: string;
  plan?: PlanView;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {plan ? (
        <DialogTrigger
          render={
            <Button variant="ghost" size="icon" aria-label="Editar carnê" />
          }
        >
          <Pencil className="h-4 w-4" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus className="h-4 w-4" />
          Novo carnê
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{plan ? "Editar carnê" : "Novo carnê"}</DialogTitle>
        </DialogHeader>
        <PlanForm
          customers={customers}
          defaultCustomerId={defaultCustomerId}
          plan={plan}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
