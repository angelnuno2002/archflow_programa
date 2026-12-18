import { prisma } from "@/lib/db";
import { projectScope } from "@/lib/roles";
import type { UserRole } from "@/generated/prisma/enums";

export type Activity = {
  id: string;
  at: Date;
  kind: "request" | "resolved";
  projectId: string;
  projectName: string;
  who: string;
  text: string;
};

const select = {
  id: true,
  text: true,
  createdAt: true,
  resolvedAt: true,
  project: { select: { id: true, name: true } },
  author: { select: { name: true, email: true } },
} as const;

export async function getActivity(userId: string, role: UserRole, limit: number) {
  const where = { project: { status: "ACTIVO" as const, ...projectScope(userId, role) } };

  const [created, resolved] = await Promise.all([
    prisma.changeRequest.findMany({ where, orderBy: { createdAt: "desc" }, take: limit, select }),
    prisma.changeRequest.findMany({
      where: { ...where, resolvedAt: { not: null } },
      orderBy: { resolvedAt: "desc" },
      take: limit,
      select,
    }),
  ]);

  const build = (r: (typeof created)[number], kind: Activity["kind"], at: Date): Activity => ({
    id: `${r.id}:${kind}`,
    at,
    kind,
    projectId: r.project.id,
    projectName: r.project.name,
    who: r.author?.name ?? r.author?.email ?? "Cliente",
    text: r.text,
  });

  return [
    ...created.map((r) => build(r, "request", r.createdAt)),
    ...resolved.map((r) => build(r, "resolved", r.resolvedAt ?? r.createdAt)),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, limit);
}