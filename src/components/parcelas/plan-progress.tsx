import { formatBRL } from "@/lib/format";
import type { PlanView } from "@/lib/installments";

export function PlanProgress({ plan }: { plan: PlanView }) {
  const percent = Math.min(100, (plan.paid / plan.total) * 100);

  return (
    <div className="space-y-1">
      <div
        role="progressbar"
        aria-label={`Pago de ${plan.description}`}
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-emerald-600"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Pago {formatBRL(plan.paid)} de {formatBRL(plan.total)}
      </p>
    </div>
  );
}
