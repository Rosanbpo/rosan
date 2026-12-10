import { describe, expect, it } from "vitest";
import { mappingPdf } from "@/server/pdf/mapping-pdf";

describe("PDF do mapeamento", () => {
  it("gera um PDF válido com acentos e emojis", async () => {
    const bytes = await mappingPdf({ company: "Padaria Ação 🍞", answers: { contactName: "João", regime: "Simples Nacional", painPoints: "Controle do caixa ".repeat(60) }, submittedAt: new Date(), origin: "central.rosanfinancas.com.br" });
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(1500);
  });
});
