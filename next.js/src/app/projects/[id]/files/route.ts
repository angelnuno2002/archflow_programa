import { prisma } from "@/lib/db";
import { memberAccess } from "@/lib/file-access";
import { MAX_BYTES, sniff } from "@/lib/files";
import { MAX_VIDEO_BYTES } from "@/lib/files";

const MAX_VARIANT = 15 * 1024 * 1024;
const MAX_PER_REQUEST = 5;


async function variantBytes(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size === 0 || value.size > MAX_VARIANT) return null;
  return new Uint8Array(await value.arrayBuffer());
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await ctx.params;

  const access = await memberAccess(projectId);
  if (!access) return new Response("No encontrado", { status: 404 });

  const form = await request.formData();

  const requestValue = form.get("requestId");
  const requestId = typeof requestValue === "string" && requestValue ? requestValue : null;
  let phaseId: string | null = null;

  if (requestId) {
    // Adjunto de una solicitud: solo su autor, que debe ser cliente
    const req = await prisma.changeRequest.findFirst({
      where: { id: requestId, projectId },
      select: { authorId: true },
    });
    if (!req) return new Response("Solicitud no válida", { status: 400 });
    if (access.role !== "CLIENTE" || req.authorId !== access.userId) {
      return new Response("No tienes permiso", { status: 403 });
    }
    const attached = await prisma.projectFile.count({ where: { requestId } });
    if (attached >= MAX_PER_REQUEST) {
      return new Response(`Máximo ${MAX_PER_REQUEST} archivos por solicitud`, { status: 400 });
    }
  } else {
    // Archivo del proyecto: el cliente no puede subir
    if (access.role === "CLIENTE") {
      return new Response("No tienes permiso para subir archivos", { status: 403 });
    }
    const phaseValue = form.get("phaseId");
    if (typeof phaseValue === "string" && phaseValue) {
      const phase = await prisma.phase.findFirst({
        where: { id: phaseValue, projectId },
        select: { id: true },
      });
      if (!phase) return new Response("Fase no válida", { status: 400 });
      phaseId = phase.id;
    }
  }

  const file = form.get("file");
  if (!(file instanceof File)) return new Response("Falta el archivo", { status: 400 });
  if (file.size > MAX_BYTES) return new Response("Pesa más de 50 MB", { status: 413 });

  const original = new Uint8Array(await file.arrayBuffer());
  const type = sniff(original);
  if (!type) return new Response("Solo se aceptan PNG, JPG o DWG", { status: 400 });
    if (type.kind === "VIDEO" && file.size > MAX_VIDEO_BYTES) {
    return new Response("Los videos pesan máximo 5 MB", { status: 413 });
  }

  const web = await variantBytes(form.get("web"));
  const thumb = await variantBytes(form.get("thumb"));

  const created = await prisma.projectFile.create({
    data: {
      projectId,
      phaseId,
      requestId,
      uploadedById: access.userId,
      name: file.name.slice(0, 200),
      mimeType: type.mime,
      kind: type.kind,
      size: file.size,
      hasWeb: !!web,
      hasThumb: !!thumb,
      data: { create: { original, web, thumb } },
    },
    select: { id: true },
  });

  return Response.json({ id: created.id });
}