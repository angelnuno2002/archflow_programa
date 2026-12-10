"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/permissions";

async function setClientStatus(
  clientId: string,
  from: "APROBADO" | "INACTIVO",
  to: "APROBADO" | "INACTIVO",
) {
  await requireSuperAdmin();

  // Solo actúa sobre clientes que estén en el estado esperado
  await prisma.user.update({
    where: { id: clientId, role: "CLIENTE", status: from },
    data: { status: to },
  });

  // Si se desactiva, también cierra sus sesiones abiertas
  if (to === "INACTIVO") await prisma.session.deleteMany({ where: { userId: clientId } });

  revalidatePath("/clients");
  redirect("/clients");
}

export async function removeClient(clientId: string) {
  await setClientStatus(clientId, "APROBADO", "INACTIVO");
}

export async function restoreClient(clientId: string) {
  await setClientStatus(clientId, "INACTIVO", "APROBADO");
}