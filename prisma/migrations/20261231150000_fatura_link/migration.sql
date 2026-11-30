-- CreateTable
CREATE TABLE "ClientInvoiceLink" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "competence" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientInvoiceLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClientInvoiceLink_clientId_competence_key" ON "ClientInvoiceLink"("clientId", "competence");

-- CreateIndex
CREATE INDEX "ClientInvoiceLink_organizationId_idx" ON "ClientInvoiceLink"("organizationId");

-- AddForeignKey
ALTER TABLE "ClientInvoiceLink" ADD CONSTRAINT "ClientInvoiceLink_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientInvoiceLink" ADD CONSTRAINT "ClientInvoiceLink_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
