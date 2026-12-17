import Link from "next/link";
import type { CustomerOption } from "@/components/clientes/customer-select";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { PaymentDialog } from "@/components/parcelas/payment-dialog";
import { PlanDialog } from "@/components/parcelas/plan-dialog";
import { PlanProgress } from "@/components/parcelas/plan-progress";
import { PlanStatusBadge } from "@/components/parcelas/plan-status-badge";
import { deleteInstallmentPlan } from "@/actions/installments";
import { formatBRL, formatDate } from "@/lib/format";
import type { PlanView } from "@/lib/installments";

function nextText(plan: PlanView): string {
  if (plan.settledAt) return `Quitado em ${formatDate(plan.settledAt)}`;
  const { next } = plan;
  if (!next) return "Sem vencimento";
  const value =
    next.paid > 0
      ? `${formatBRL(next.paid)} de ${formatBRL(next.amount)}`
      : formatBRL(next.amount);
  return `Parcela ${next.number}/${plan.installments.length} · ${value} · ${formatDate(next.dueDate)}`;
}

/** Um carnê na lista (/parcelas e página do cliente). */
export function PlanRow({
  plan,
  customers,
}: {
  plan: PlanView;
  customers: CustomerOption[];
}) {
  return (
    <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/parcelas/${plan.id}`}
            className="font-medium hover:underline"
          >
            {plan.description}
          </Link>
          <PlanStatusBadge plan={plan} />
        </div>
        <p className="text-sm text-muted-foreground">{nextText(plan)}</p>
        <PlanProgress plan={plan} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 md:justify-end">
        <div className="md:w-28 md:text-right">
          <p className="text-xs text-muted-foreground">Saldo</p>
          <p className="font-semibold">{formatBRL(plan.balance)}</p>
        </div>
        <div className="flex items-center">
          {!plan.settled && <PaymentDialog plan={plan} />}
          <PlanDialog plan={plan} customers={customers} />
          <ConfirmDeleteButton
            title="Excluir carnê"
            description={`O carnê "${plan.description}" de ${plan.customerName} será excluído com as parcelas e ${plan.payments.length} pagamento(s).`}
            action={deleteInstallmentPlan.bind(null, plan.id)}
            successMessage="Carnê excluído."
          />
        </div>
      </div>
    </div>
  );
}
