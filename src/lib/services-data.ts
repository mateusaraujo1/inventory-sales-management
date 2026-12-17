import type { Service } from "@/generated/prisma/client";
import type { ServiceFormData } from "@/components/servicos/service-dialog";

/** Converte Decimal e Date para o formulário (client component). */
export function toServiceFormData(service: Service): ServiceFormData {
  return {
    id: service.id,
    number: service.number,
    date: service.date.toISOString().slice(0, 10),
    title: service.title,
    description: service.description,
    customerId: service.customerId,
    equipment: service.equipment,
    reportedIssue: service.reportedIssue,
    accessories: service.accessories,
    price: Number(service.price),
    cost: Number(service.cost),
    status: service.status,
    priority: service.priority,
    dueDate: service.dueDate?.toISOString().slice(0, 10) ?? null,
  };
}
