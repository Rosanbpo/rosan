import { ModalShell } from "@/components/modal-shell";
import { TaskDetail } from "@/components/task-detail";

/** Abre a tarefa numa janela lateral sobre a tela atual; o link direto continua abrindo a página inteira. */
export default async function TaskDrawer({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  return (
    <ModalShell title="Tarefa" side>
      <TaskDetail id={id} sp={await searchParams} drawer />
    </ModalShell>
  );
}
