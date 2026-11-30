import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/permissions";
import { archiveProject } from "../actions";
import { AppShell } from "@/components/ui/app-shell";
import { FileGallery } from "@/components/ui/file-gallery";
import { PhasesEditor } from "./phases-editor";
import { MembersPanel } from "./members-panel";
import { Button } from "@/components/ui/button";

function formatDate(date: Date) {
  return date.toLocaleDateString("es-MX", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

async function ProjectView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, project, membership } = await requireMember(id);
  const isArchitect = membership.role === "ARQUITECTO";
  const isClient = membership.role === "CLIENTE";
  

  const [phases, members, files] = await Promise.all([
    prisma.phase.findMany({ where: { projectId: id }, orderBy: { order: "asc" } }),
    isClient
      ? Promise.resolve([])
      : prisma.projectMember.findMany({
          where: { projectId: id },
          include: { user: { select: { name: true, email: true } } },
          orderBy: { createdAt: "asc" },
        }),
    prisma.projectFile.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, kind: true, size: true, hasWeb: true, hasThumb: true, uploadedById: true },
    }),
  ]);

  const items = files.map(({ uploadedById, ...f }) => ({
  ...f,
  canDelete: isArchitect || (!isClient && uploadedById === user.id),
}));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Link
          href="/projects"
          className="rounded-md border border-linea bg-white px-4 py-2 text-sm font-medium hover:bg-muted"
        >
          ← Proyectos
        </Link>
        <div className="rounded-[10px] border border-linea bg-white px-5 py-3 text-right">
          <h1 className="wide text-xl font-semibold">{project.name}</h1>
          <p className="text-sm text-grafito-2">Tu rol: {membership.role}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_30rem]">
        <FileGallery projectId={id} files={items} canUpload={!isClient} />

        <aside className="space-y-6">
          {project.description && <p className="text-grafito-2">{project.description}</p>}

          <section className="space-y-2">
            <h2 className="semi text-lg font-semibold">Fases</h2>
            {isArchitect ? (
          <PhasesEditor projectId={id} phases={phases} />
              ) : (
                <ol className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {phases.map((phase) => (
              <li key={phase.id} className="rounded-md border border-linea bg-white px-3 py-1.5 text-sm">
              {phase.order}. {phase.name}
            <span className="text-grafito-2"> · entrega {formatDate(phase.dueDate)}</span>
          </li>
            ))}
  </ol>
)}
          </section>

          {!isClient && (
            <section className="space-y-2">
              <h2 className="semi text-lg font-semibold">Equipo y cliente</h2>
              <MembersPanel projectId={id} members={members} canInvite={isArchitect} />
            </section>
          )}

          {isArchitect && (
            <form action={archiveProject.bind(null, id)}>
              <Button type="submit" variant="outline">
                Archivar proyecto
              </Button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AppShell>
      <Suspense fallback={<p>Cargando…</p>}>
        <ProjectView params={params} />
      </Suspense>
    </AppShell>
  );
}
