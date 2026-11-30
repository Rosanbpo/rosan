import Link from "next/link";
import { Empty, InventoryTable, SectionHeader } from "@/components/estrutura-ui";
import { requireActor } from "@/server/context";
import { searchStructure } from "@/server/services/inventory";

export const metadata = { title: "Busca na Estrutura" };

export default async function BuscaPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const actor = await requireActor();
  const r = await searchStructure(actor, q);
  const inPops = r.pops.filter((p) => !r.items.some((i) => i.id === p.id));
  return (
    <>
      <SectionHeader title={q.trim() ? `Resultados para “${q.trim()}”` : "Busca"} description="Procura em nomes, descrições e módulos de todos os itens, e dentro do texto dos POPs." />
      {q.trim().length < 2 ? <Empty title="Digite ao menos 2 letras">Use a busca no topo para achar processos, documentos, mensagens, jornadas e o que mais estiver na Estrutura.</Empty> : (
        <div className="space-y-6">
          <section>
            <h2 className="mb-2 text-sm font-semibold text-brand-900">Itens encontrados <span className="font-normal text-slate-400">{r.items.length}</span></h2>
            {r.items.length === 0 ? <Empty title="Nada encontrado nos itens" /> : <InventoryTable rows={r.items} from="/estrutura/busca" />}
          </section>
          {inPops.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-brand-900">Encontrado dentro do texto de POPs <span className="font-normal text-slate-400">{inPops.length}</span></h2>
              <ul className="card divide-y divide-hair">{inPops.map((p) => <li key={p.id}><Link href={`/estrutura/processos/${p.id}`} className="block px-5 py-3 text-sm font-medium text-brand-800 hover:bg-slate-50">{p.name}</Link></li>)}</ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
