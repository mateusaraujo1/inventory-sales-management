-- Preparação da issue #2 (Ordem de Serviço). Rodar UMA vez em cada banco que já
-- tenha serviços, ANTES do `npm run db:push`:
--
--   npx prisma db execute --file prisma/prepare-service-orders.sql
--
-- Motivo: o db:push numeraria as OS na ordem física das linhas (não por data de
-- criação) e usaria "ABERTO" como default logo após criá-lo no enum, o que o
-- Postgres recusa dentro da mesma transação. Pode ser repetido sem efeito.

ALTER TYPE "ServiceStatus" ADD VALUE IF NOT EXISTS 'ABERTO' BEFORE 'ORCAMENTO';
ALTER TYPE "ServiceStatus" ADD VALUE IF NOT EXISTS 'AGUARDANDO_PECA' BEFORE 'CONCLUIDO';
ALTER TYPE "ServiceStatus" ADD VALUE IF NOT EXISTS 'CANCELADO' AFTER 'ENTREGUE';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'Service' AND column_name = 'number'
  ) THEN
    -- SERIAL já consome um valor da sequência por linha existente, então a
    -- próxima OS continua a partir da contagem atual.
    ALTER TABLE "Service" ADD COLUMN "number" SERIAL NOT NULL;

    UPDATE "Service" s
    SET "number" = o.rn
    FROM (
      SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS rn
      FROM "Service"
    ) o
    WHERE o."id" = s."id";

    CREATE UNIQUE INDEX "Service_number_key" ON "Service"("number");
  END IF;
END $$;
