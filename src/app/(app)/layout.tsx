import { LogOut } from "lucide-react";
import { signOut } from "@/auth";
import { Sidebar, type NavItem } from "@/components/sidebar";
import { SectionTabs, type SectionDef } from "@/components/section-tabs";
import { ROLE_LABEL } from "@/domain/enums";
import { can } from "@/domain/permissions";
import { APP_NAME } from "@/lib/app-config";
import { requireActor } from "@/server/context";
import { allowedSections } from "@/server/services/library";
import { prisma } from "@/server/db";
import { buildTaskWhere } from "@/server/services/tasks";
import { getRunningTimer } from "@/server/services/timer";
import { RunningTimerPill } from "@/components/task-timer";
import { unstable_cache } from "next/cache";
import { FocusDock } from "@/components/focus-dock";

export default async function AppLayout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  const actor = await requireActor();
  // Estes dados aparecem em toda página; o nome da empresa quase nunca muda e o contador de atrasadas pode ter 30 s de atraso.
  const [org, myOverdue, running, lib] = await Promise.all([
    unstable_cache(() => prisma.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { name: true } }), ["org-name", actor.organizationId], { revalidate: 3600 })(),
    unstable_cache(() => prisma.task.count({ where: buildTaskWhere(actor, { assigneeId: actor.userId, overdue: true }) }), ["my-overdue", actor.userId], { revalidate: 30 })(),
    getRunningTimer(actor),
    allowedSections(actor),
  ]);

  const dash = can(actor, "dashboard.view");
  const fin = can(actor, "finance.view");
  const crm = can(actor, "crm.manage");
  const contracts = can(actor, "contracts.manage");
  const templates = can(actor, "templates.manage");
  const startHref = dash ? "/inicio" : "/hoje";
  // Cinco áreas, cada uma com suas telas como abas no topo (ver `sections` abaixo).
  const items: NavItem[] = [
    { href: startHref, label: "Início", icon: "inicio", badge: myOverdue, match: ["/inicio", "/hoje", "/tarefas", "/agenda", "/projetos"] },
    { href: "/clientes", label: "Clientes", icon: "clientes", match: ["/fechamento", "/cofre", "/rosan-life", "/documentos"] },
    ...(crm || contracts ? [{ href: crm ? "/crm" : "/contratos", label: "Comercial", icon: "crm" as const, match: ["/crm", "/propostas", "/contratos", "/precificacao", "/marketing"] }] : []),
    ...(dash ? [{ href: "/gestao", label: "Gestão", icon: "executivo" as const, match: ["/gestao"] }] : []),
    { href: templates ? "/estrutura" : "/biblioteca", label: "Biblioteca", icon: "biblioteca", match: ["/estrutura", "/biblioteca", "/pops", "/cultura", "/esteiras", "/rotinas"] },
    ...(can(actor, "org.settings") ? [{ group: "Ajustes", href: "/configuracoes", label: "Configuração", icon: "config" as const }] : []),
    { group: "Ajustes", href: "/conta", label: "Minha conta", icon: "conta" },
  ];
  const sections: SectionDef[] = [
    { tabs: [...(dash ? [{ href: "/inicio", label: "Início" }] : []), { href: "/hoje", label: "Hoje, por cliente" }, { href: "/tarefas", label: "Tarefas" }, { href: "/hoje?aba=pendencias", label: "Pendências" }, { href: "/hoje?aba=avulsas", label: "Avulsas" }, { href: "/hoje?aba=foco", label: "Foco", also: ["foco-resumo"] }, ...(dash ? [{ href: "/agenda", label: "Agenda" }] : []), { href: "/hoje?aba=resumo-dia", label: "Resumos", also: ["resumo"] }, { href: "/projetos", label: "Projetos" }] },
    { tabs: [{ href: "/clientes", label: "Clientes" }, { href: "/fechamento", label: "Fechamento do mês" }, { href: "/documentos", label: "Documentos" }, { href: "/cofre", label: "Cofre de acessos" }, ...(can(actor, "clients.manage") ? [{ href: "/rosan-life", label: "ROSAN LIFE" }] : [])] },
    { tabs: [...(crm ? [{ href: "/crm", label: "Funil" }, { href: "/propostas", label: "Propostas" }] : []), ...(contracts ? [{ href: "/contratos", label: "Contratos" }] : []), ...(can(actor, "pricing.manage") ? [{ href: "/precificacao", label: "Precificação" }] : []), ...(crm ? [{ href: "/marketing", label: "Marketing" }] : [])] },
    ...(dash ? [{ tabs: [{ href: "/gestao", label: "Visão geral" }, { href: "/gestao?aba=operacao", label: "Operação" }, { href: "/gestao?aba=clientes", label: "Saúde dos clientes" }, { href: "/gestao?aba=equipe", label: "Equipe" }, ...(fin ? [{ href: "/gestao?aba=rentabilidade", label: "Rentabilidade" }] : []), { href: "/gestao?aba=metas", label: "Metas" }, { href: "/gestao?aba=simulador", label: "Simulador" }, { href: "/gestao?aba=saidas", label: "Saídas" }, { href: "/gestao?aba=relatorios", label: "Relatórios" }] }] : []),
    { tabs: [...(templates ? [{ href: "/estrutura", label: "Visão da estrutura" }] : []), { href: "/biblioteca", label: "Estrutura Rosan" }, ...(lib.includes("pops") ? [{ href: "/pops", label: "Processos e POPs" }] : []), ...(lib.includes("cultura") ? [{ href: "/cultura", label: "Missão e valores" }] : []), ...(can(actor, "recurrences.manage") ? [{ href: "/rotinas", label: "Rotinas" }] : [])] },
  ];

  return (
    <div className="min-h-screen">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded focus:bg-white focus:p-2">
        Pular para o conteúdo
      </a>
      <Sidebar
        items={items}
        appName={APP_NAME}
        orgName={org.name}
        userName={actor.name}
        roleLabel={ROLE_LABEL[actor.role]}
        footer={
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button type="submit" className="btn btn-sm -ml-2 text-slate-300 hover:bg-white/10 hover:text-white">
              <LogOut aria-hidden className="h-3.5 w-3.5" /> Sair
            </button>
          </form>
        }
      />
      <main id="conteudo" className="px-4 pt-6 pb-28 sm:px-6 lg:ml-[17rem] lg:px-8 lg:pb-8 lg:[html[data-sb=mini]_&]:ml-[7rem]">
        <div className="mx-auto max-w-7xl">
          <SectionTabs sections={sections} />
          {children}
        </div>
      </main>
      {modal}
      <FocusDock />
      {running && <RunningTimerPill taskId={running.taskId} taskTitle={running.taskTitle} clientName={running.clientName} startedAt={running.startedAt} />}
    </div>
  );
}
