-- Baixa de recebimentos dos clientes (tabela nova; não altera nenhuma tabela existente).
CREATE TABLE "ClientReceipt" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "competence" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "receivedOn" DATE NOT NULL,
    "method" TEXT,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientReceipt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClientReceipt_clientId_competence_idx" ON "ClientReceipt"("clientId", "competence");
CREATE INDEX "ClientReceipt_organizationId_receivedOn_idx" ON "ClientReceipt"("organizationId", "receivedOn");

ALTER TABLE "ClientReceipt" ADD CONSTRAINT "ClientReceipt_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientReceipt" ADD CONSTRAINT "ClientReceipt_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientReceipt" ADD CONSTRAINT "ClientReceipt_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
