"use client";

import { useState, useTransition } from "react";
import { CalendarClock } from "lucide-react";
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
import { updateInstallmentDueDate } from "@/actions/installments";
import type { InstallmentView } from "@/lib/installments";

function DueDateForm({
  installment,
  isLast,
  onDone,
}: {
  installment: InstallmentView;
  isLast: boolean;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [dueDate, setDueDate] = useState(installment.dueDate);
  const [shiftFollowing, setShiftFollowing] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateInstallmentDueDate({
        installmentId: installment.id,
        dueDate,
        shiftFollowing,
      });
      if (result.ok) {
        toast.success("Vencimento atualizado.");
        onDone();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="due-date">Novo vencimento *</Label>
        <Input
          id="due-date"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          required
        />
      </div>
      {!isLast && (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-primary"
            checked={shiftFollowing}
            onChange={(e) => setShiftFollowing(e.target.checked)}
          />
          Ajustar as seguintes para o mesmo dia dos próximos meses
        </label>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Salvando..." : "Salvar"}
      </Button>
    </form>
  );
}

export function DueDateDialog({
  installment,
  isLast,
}: {
  installment: InstallmentView;
  isLast: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Alterar vencimento da parcela ${installment.number}`}
          />
        }
      >
        <CalendarClock className="h-4 w-4" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Vencimento da parcela {installment.number}</DialogTitle>
        </DialogHeader>
        <DueDateForm
          installment={installment}
          isLast={isLast}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
