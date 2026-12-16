import { TaskDetail } from "@/components/task-detail";

export const metadata = { title: "Tarefa" };

export default async function TaskPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-4xl">
      <TaskDetail id={id} sp={await searchParams} />
    </div>
  );
}
