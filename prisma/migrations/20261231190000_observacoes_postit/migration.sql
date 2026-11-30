-- Observações do cadastro do cliente viram um post-it na aba "Observações" (copia; o campo antigo é preservado).
INSERT INTO "ClientNote" ("id", "organizationId", "clientId", "kind", "title", "content", "tone", "pinned", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, c."organizationId", c."id", 'PARTICULARIDADE', 'Observações do cadastro', btrim(c."notes"), 'INFO', false, now(), now()
FROM "Client" c
WHERE c."notes" IS NOT NULL AND btrim(c."notes") <> ''
  AND NOT EXISTS (SELECT 1 FROM "ClientNote" n WHERE n."clientId" = c."id" AND n."title" = 'Observações do cadastro');
