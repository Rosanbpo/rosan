-- Manual oficial da Rosan: dourado #D2B37D, off-white #F6F4EF, marrom #6E4E40. Só troca quem ainda usava o padrão anterior.
ALTER TABLE "MarketingBrand" ALTER COLUMN "gold" SET DEFAULT '#D2B37D';
ALTER TABLE "MarketingBrand" ALTER COLUMN "cream" SET DEFAULT '#F6F4EF';
ALTER TABLE "MarketingBrand" ALTER COLUMN "brown" SET DEFAULT '#6E4E40';
UPDATE "MarketingBrand" SET "gold" = '#D2B37D' WHERE upper("gold") = '#C5A364';
UPDATE "MarketingBrand" SET "cream" = '#F6F4EF' WHERE upper("cream") = '#FBF8F3';
UPDATE "MarketingBrand" SET "brown" = '#6E4E40' WHERE upper("brown") = '#684331';
ALTER TABLE "MarketingBrand" ALTER COLUMN "titleFont" SET DEFAULT 'montserrat';
ALTER TABLE "MarketingBrand" ALTER COLUMN "bodyFont" SET DEFAULT 'montserrat';
UPDATE "MarketingBrand" SET "titleFont" = 'montserrat' WHERE "titleFont" = 'inter';
UPDATE "MarketingBrand" SET "bodyFont" = 'montserrat' WHERE "bodyFont" = 'inter';
