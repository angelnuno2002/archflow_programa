import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/permissions";
import { archiveProject } from "../actions";
import { AppShell } from "@/components/ui/app-shell";
import { FileGallery } from "@/components/ui/file-gallery";
import { SelectionProvider } from "@/components/ui/selection";
import { RequestForm } from "@/components/ui/request-form";
import { RequestsPanel } from "@/components/ui/requests-panel";
import { PhasesPanel } from "./phases-panel";
import { MembersPanel } from "./members-panel";
import { Button } from "@/components/ui/button";
import { ROLE_LABEL } from "@/lib/roles";

async function ProjectView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, project, membership } = await requireMember(id);
  const isArchitect = membership.role === "ARQUITECTO";
  const isClient = membership.role === "CLIENTE";

  const [phases, members, files, folders, requests] = await Promise.all([
    prisma.phase.findMany({ where: { projectId: id }, orderBy: { order: "asc" } }),
    isClient
      ? Promise.resolve([])
      :prisma.projectMember.findMany({
          where: { projectId: id, user: { status: "APROBADO" } },
          include: { user: { select: { name: true, email: true, role: true } } },
          orderBy: { createdAt: "asc" },
}),
    // Los adjuntos de solicitudes (requestId) no van en el visor del proyecto
    prisma.projectFile.findMany({
      where: { projectId: id, requestId: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        kind: true,
        size: true,
        hasWeb: true,
        hasThumb: true,
        uploadedById: true,
        phaseId: true,
      },
    }),
    prisma.phaseFolder.findMany({
      where: { projectId: id },
      select: { id: true, name: true, parentId: true },
    }),
    prisma.changeRequest.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        text: true,
        status: true,
        createdAt: true,
        author: { select: { name: true, email: true } },
        files: {
          orderBy: { createdAt: "asc" },
          select: { id: true, name: true, kind: true, hasThumb: true },
        },
      },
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
          <p className="text-sm text-grafito-2">Tu rol: {ROLE_LABEL[user.role]}</p>
        </div>
      </div>

      <SelectionProvider>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(24rem,34%)]">
          <div className="min-w-0 space-y-6">
            <FileGallery
              projectId={id}
              files={items}
              phases={phases.map((p) => ({ id: p.id, name: p.name }))}
              canUpload={!isClient}
            />

            <section className="space-y-3">
              <h2 className="semi text-lg font-semibold">
                Solicitudes de cambio ({requests.length})
              </h2>
              {isClient && <RequestForm projectId={id} />}
              <RequestsPanel requests={requests} canResolve={!isClient} />
            </section>
          </div>

          <aside className="min-w-0 space-y-6">
            {project.description && <p className="text-grafito-2">{project.description}</p>}

            <section className="space-y-2">
              <h2 className="semi text-lg font-semibold">Fases</h2>
              <PhasesPanel
                projectId={id}
                phases={phases}
                folders={folders}
                files={items}
                canEdit={isArchitect}
                canCreate={!isClient}
                canUpload={!isClient}
              />
            </section>

            {!isClient && (
              <section className="space-y-2">
                <h2 className="semi text-lg font-semibold">Equipo y cliente</h2>
                <MembersPanel
                    projectId={id}
                    members={members}
                    canInvite={isArchitect}
                    viewerRole={user.role}
                  />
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
      </SelectionProvider>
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