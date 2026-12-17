export function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

export function formatMonth(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("pt-BR", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
}

/** Converte "1.234,56" ou "1234.56" em número; retorna NaN se inválido. */
export function parseBRLInput(value: string): number {
  let normalized = value.trim().replace(/^R\$\s*/, "");
  if (normalized.includes(",")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  }
  return normalized === "" ? NaN : Number(normalized);
}

/**
 * Data de hoje (yyyy-MM-dd) no fuso da loja. Use no servidor: a Vercel roda em
 * UTC, onde o dia vira às 21h de Brasília.
 */
export function todayInBrazil(): string {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Sao_Paulo",
  });
}

/** Data de hoje no formato yyyy-MM-dd para inputs type="date". */
export function todayInputValue(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10);
}
