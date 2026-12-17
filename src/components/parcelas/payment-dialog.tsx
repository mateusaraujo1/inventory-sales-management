"use client";

import { useState, useTransition } from "react";
import { HandCoins, Pencil } from "lucide-react";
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
import { registerPayment, updatePayment } from "@/actions/installments";
import { formatBRL, formatDate, todayInputValue } from "@/lib/format";
import type { PaymentView, PlanView } from "@/lib/installments";

// Montado só com o dialog aberto, então sempre parte do saldo atual.
function PaymentForm({
  plan,
  payment,
  onDone,
}: {
  plan: PlanView;
  payment?: PaymentView;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [amount, setAmount] = useState(
    (payment?.amount ?? plan.next?.remaining ?? plan.balance).toFixed(2),
  );
  const [paidAt, setPaidAt] = useState(payment?.paidAt ?? todayInputValue());
  const [note, setNote] = useState(payment?.note ?? "");
  const saved = payment ? "Pagamento atualizado." : "Pagamento registrado.";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const data = {
        amount: amount === "" ? NaN : Number(amount),
        paidAt,
        note,
      };
      const result = payment
        ? await updatePayment({ id: payment.id, ...data })
        : await registerPayment({ planId: plan.id, ...data });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (result.excess) {
        toast.warning(
          `${saved} Passou ${formatBRL(result.excess)} do valor do carnê.`,
        );
      } else {
        toast.success(result.settled ? `${saved} Carnê quitado!` : saved);
      }
      onDone();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="payment-amount">Valor (R$) *</Label>
          <Input
            id="payment-amount"
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onFocus={(e) => e.target.select()}
            autoFocus
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="payment-date">Data *</Label>
          <Input
            id="payment-date"
            type="date"
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
            required
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="payment-note">Observação</Label>
        <Input
          id="payment-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ex.: Pix, dinheiro (opcional)"
          maxLength={300}
        />
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Salvando..." : payment ? "Salvar" : "Registrar pagamento"}
      </Button>
    </form>
  );
}

/** Registra um pagamento ou, com `payment`, edita um já lançado. */
export function PaymentDialog({
  plan,
  payment,
}: {
  plan: PlanView;
  payment?: PaymentView;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {payment ? (
        <DialogTrigger
          render={
            <Button variant="ghost" size="icon" aria-label="Editar pagamento" />
          }
        >
          <Pencil className="h-4 w-4" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button size="sm" />}>
          <HandCoins className="h-4 w-4" />
          Registrar pagamento
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {payment ? "Editar pagamento" : "Registrar pagamento"}
          </DialogTitle>
          <DialogDescription>
            {plan.customerName} · {plan.description}. Falta{" "}
            {formatBRL(plan.balance)}
            {plan.next &&
              `; parcela ${plan.next.number} vence em ${formatDate(plan.next.dueDate)}`}
            . Pode ser qualquer valor.
          </DialogDescription>
        </DialogHeader>
        <PaymentForm
          plan={plan}
          payment={payment}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
