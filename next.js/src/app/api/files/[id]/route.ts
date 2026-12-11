import { prisma } from "@/lib/db";
import { memberAccess } from "@/lib/file-access";

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;

  const file = await prisma.projectFile.findUnique({
    where: { id },
    select: { projectId: true, uploadedById: true },
  });
  if (!file) return new Response("No encontrado", { status: 404 });

  const access = await memberAccess(file.projectId);
  if (!access) return new Response("No encontrado", { status: 404 });

  const allowed =
    access.role === "ARQUITECTO" ||
    (access.role === "COLABORADOR" && file.uploadedById === access.userId);
  if (!allowed) {
    return new Response("No tienes permiso para borrar este archivo", { status: 403 });
  }

  // También borra sus bytes (FileData) por el onDelete: Cascade
  await prisma.projectFile.delete({ where: { id } });
  return new Response(null, { status: 204 });
}
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;

  const file = await prisma.projectFile.findUnique({
    where: { id },
    select: { projectId: true, name: true, mimeType: true, kind: true },
  });
  if (!file || !(await memberAccess(file.projectId))) {
    return new Response("No encontrado", { status: 404 });
  }

  const url = new URL(request.url);
  const variant = url.searchParams.get("v");
  let data: Uint8Array | null | undefined;
  let mime = file.mimeType;

  if (variant === "thumb") {
    data = (await prisma.fileData.findUnique({ where: { fileId: id }, select: { thumb: true } }))?.thumb;
    mime = "image/webp";
  } else if (variant === "web") {
    data = (await prisma.fileData.findUnique({ where: { fileId: id }, select: { web: true } }))?.web;
    mime = "image/webp";
  } else {
    data = (await prisma.fileData.findUnique({ where: { fileId: id }, select: { original: true } }))?.original;
  }
  if (!data) return new Response("No encontrado", { status: 404 });

  const headers: Record<string, string> = {
    "Content-Type": mime,
    "Content-Length": String(data.byteLength),
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };
  const asDownload = !variant && (file.kind === "DWG" || url.searchParams.get("download") === "1");
  if (asDownload) {
    headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`;
  }

  return new Response(data as unknown as BodyInit, { headers });
}
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;

  const file = await prisma.projectFile.findUnique({
    where: { id },
    select: { projectId: true, uploadedById: true },
  });
  if (!file) return new Response("No encontrado", { status: 404 });

  const access = await memberAccess(file.projectId);
  if (!access) return new Response("No encontrado", { status: 404 });

  const allowed =
    access.role === "ARQUITECTO" ||
    (access.role === "COLABORADOR" && file.uploadedById === access.userId);
  if (!allowed) return new Response("No tienes permiso", { status: 403 });

  const body = (await request.json().catch(() => null)) as { phaseId?: string | null } | null;
  const target = body?.phaseId ?? null;
  if (target) {
    const phase = await prisma.phase.findFirst({
      where: { id: target, projectId: file.projectId },
      select: { id: true },
    });
    if (!phase) return new Response("Fase no válida", { status: 400 });
  }

  await prisma.projectFile.update({ where: { id }, data: { phaseId: target } });
  return new Response(null, { status: 204 });
}