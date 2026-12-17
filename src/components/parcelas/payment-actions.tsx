import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { PaymentDialog } from "@/components/parcelas/payment-dialog";
import { deletePayment } from "@/actions/installments";
import { formatBRL } from "@/lib/format";
import type { PaymentView, PlanView } from "@/lib/installments";

/** Editar e excluir um pagamento já lançado. */
export function PaymentActions({
  plan,
  payment,
}: {
  plan: PlanView;
  payment: PaymentView;
}) {
  return (
    <div className="flex justify-end">
      <PaymentDialog plan={plan} payment={payment} />
      <ConfirmDeleteButton
        title="Excluir pagamento"
        description={`O pagamento de ${formatBRL(payment.amount)} será excluído e o saldo recalculado.`}
        action={deletePayment.bind(null, payment.id)}
        successMessage="Pagamento excluído; saldo recalculado."
      />
    </div>
  );
}
