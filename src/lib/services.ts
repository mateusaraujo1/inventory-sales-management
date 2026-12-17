export const SERVICE_STATUSES = [
  "ABERTO",
  "ORCAMENTO",
  "EM_ANDAMENTO",
  "AGUARDANDO_PECA",
  "CONCLUIDO",
  "ENTREGUE",
  "CANCELADO",
] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];

export const SERVICE_STATUS_LABELS: Record<ServiceStatus, string> = {
  ABERTO: "Aberto",
  ORCAMENTO: "Aguardando aprovação",
  EM_ANDAMENTO: "Em andamento",
  AGUARDANDO_PECA: "Aguardando peça",
  CONCLUIDO: "Concluído",
  ENTREGUE: "Entregue",
  CANCELADO: "Cancelado",
};

export const SERVICE_PRIORITIES = ["BAIXA", "MEDIA", "ALTA"] as const;
export type ServicePriority = (typeof SERVICE_PRIORITIES)[number];

export const SERVICE_PRIORITY_LABELS: Record<ServicePriority, string> = {
  BAIXA: "Baixa",
  MEDIA: "Média",
  ALTA: "Alta",
};

/** Serviço executado: os únicos status que entram em receita e lucro. */
export const REVENUE_SERVICE_STATUSES: ServiceStatus[] = [
  "CONCLUIDO",
  "ENTREGUE",
];

/** Não exigem mais trabalho: vão para o fim da lista e nunca atrasam. */
export const FINISHED_SERVICE_STATUSES: ServiceStatus[] = [
  ...REVENUE_SERVICE_STATUSES,
  "CANCELADO",
];

export function countsAsRevenue(status: ServiceStatus): boolean {
  return REVENUE_SERVICE_STATUSES.includes(status);
}

export function formatServiceNumber(number: number): string {
  return `OS #${String(number).padStart(4, "0")}`;
}

/** `today` em yyyy-MM-dd (no servidor, use `todayInBrazil()`). */
export function isServiceOverdue(
  service: { status: ServiceStatus; dueDate: Date | null },
  today: string,
): boolean {
  return (
    service.dueDate !== null &&
    !FINISHED_SERVICE_STATUSES.includes(service.status) &&
    service.dueDate.toISOString().slice(0, 10) < today
  );
}

// Filtros da tela /servicos, na URL (?status=, ?prioridade=). Valor ausente ou
// inválido = sem filtro.

export function parseServiceStatus(
  value: string | undefined | null,
): ServiceStatus | undefined {
  return SERVICE_STATUSES.find((s) => s === value);
}

export function parseServicePriority(
  value: string | undefined | null,
): ServicePriority | undefined {
  return SERVICE_PRIORITIES.find((p) => p === value);
}
