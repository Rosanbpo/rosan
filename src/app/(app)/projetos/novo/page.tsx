import { Card, PageHeader } from "@/components/ui/layout";
import { ImplantationForm } from "@/components/implantation-form";
import { instantToLocalDate } from "@/domain/dates";
import { APP_TIMEZONE } from "@/server/config";
import { ProjectForm } from "@/components/project-form";
import { ActionForm, Field, SubmitButton } from "@/components/ui/action-form";
import { RESTRUCTURE_STEPS } from "@/domain/restructure-plan";
import { createImplantationAction, createProjectAction, createRestructureAction } from "@/app/actions/projects";
import { requirePermission } from "@/server/context";
import { clientOptions } from "@/server/services/clients";
import { assignableUsers } from "@/server/services/tasks";

export const metadata = { title: "Novo projeto" };

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await requirePermission("projects.manage");
  const [clients, people] = await Promise.all([clientOptions(actor), assignableUsers(actor)]);
  return (
    <>
      <PageHeader title="Novo projeto" breadcrumb={{ href: "/projetos", label: "Projetos" }} />
      <div className="mb-6">
        <Card title="Implantação de cliente novo" description="Cria o projeto com o roteiro padrão de tarefas, já com prazos.">
          <ImplantationForm
            action={createImplantationAction}
            clients={clients}
            people={people}
            clientId={sp.cliente}
            today={instantToLocalDate(new Date(), APP_TIMEZONE)}
          />
        </Card>
      </div>
      <div className="mb-6">
        <Card title="Reestruturação da Rosan" description={`Plano com ${RESTRUCTURE_STEPS.length} tarefas: oferta e preço, proposta, contrato, jornada, processos e mensagens.`}>
          <ActionForm action={createRestructureAction} className="grid gap-4 md:grid-cols-[12rem_12rem_1fr_auto] md:items-end">
            <Field label="Início do plano" name="startDate" required>
              <input id="restructure-start" type="date" name="startDate" required className="input" defaultValue={instantToLocalDate(new Date(), APP_TIMEZONE)} />
            </Field>
            <Field label="Prazo final" name="endDate" required>
              <input id="restructure-end" type="date" name="endDate" required className="input" defaultValue={`${instantToLocalDate(new Date(), APP_TIMEZONE).slice(0, 4)}-12-31`} />
            </Field>
            <Field label="Responsável" name="ownerId">
              <select id="restructure-owner" name="ownerId" className="input" defaultValue={actor.userId}>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <SubmitButton>Criar plano</SubmitButton>
          </ActionForm>
        </Card>
      </div>
      <p className="mb-2 text-sm font-medium text-slate-600">Ou crie um projeto em branco</p>
      <ProjectForm action={createProjectAction} clients={clients} people={people} submitLabel="Criar projeto" cancelHref="/projetos" />
    </>
  );
}
