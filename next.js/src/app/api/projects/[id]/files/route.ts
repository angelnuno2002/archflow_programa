import { prisma } from "@/lib/db";
import { memberAccess } from "@/lib/file-access";
import { MAX_BYTES, sniff } from "@/lib/files";

const MAX_VARIANT = 15 * 1024 * 1024;

async function variantBytes(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size === 0 || value.size > MAX_VARIANT) return null;
  return new Uint8Array(await value.arrayBuffer());
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await ctx.params;

  const access = await memberAccess(projectId);
  if (!access) return new Response("No encontrado", { status: 404 });
  if (access.role === "CLIENTE") {
    return new Response("No tienes permiso para subir archivos", { status: 403 });
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return new Response("Falta el archivo", { status: 400 });
  if (file.size > MAX_BYTES) return new Response("Pesa más de 50 MB", { status: 413 });

  const phaseValue = form.get("phaseId");
  let phaseId: string | null = null;
  if (typeof phaseValue === "string" && phaseValue) {
    const phase = await prisma.phase.findFirst({
      where: { id: phaseValue, projectId },
      select: { id: true },
    });
    if (!phase) return new Response("Fase no válida", { status: 400 });
    phaseId = phase.id;
  }

  const original = new Uint8Array(await file.arrayBuffer());
  const type = sniff(original);
  if (!type) return new Response("Solo se aceptan PNG, JPG o DWG", { status: 400 });

  const web = await variantBytes(form.get("web"));
  const thumb = await variantBytes(form.get("thumb"));

  const created = await prisma.projectFile.create({
    data: {
      projectId,
      phaseId,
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