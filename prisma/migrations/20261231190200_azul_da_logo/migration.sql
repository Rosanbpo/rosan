-- Azul-marinho da marca passa a ser o do quadrado da logo (#0B1632). Só troca quem ainda usava o padrão anterior.
ALTER TABLE "MarketingBrand" ALTER COLUMN "navy" SET DEFAULT '#0B1632';
UPDATE "MarketingBrand" SET "navy" = '#0B1632' WHERE upper("navy") = '#0C1633';
