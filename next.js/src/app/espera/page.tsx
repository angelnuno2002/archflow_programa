import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/ui/auth-shell";
import { ApprovalWatcher } from "@/components/ui/approval-watcher";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { requireSignedIn } from "@/lib/permissions";
import { logout } from "@/lib/auth-actions";

const COPY = {
  PENDIENTE: [
    "Solicitud en revisión",
    "Un administrador debe confirmar tu registro. Te avisaremos por correo cuando esté listo.",
  ],
  RECHAZADO: [
    "Solicitud rechazada",
    "El estudio no aprobó tu acceso. Si crees que es un error, contacta con el estudio.",
  ],
  INACTIVO: [
    "Acceso desactivado",
    "Tu acceso a ArchFlow está desactivado. Si vuelves a trabajar con el estudio, pídele que lo restaure.",
  ],
} as const;

async function Status() {
  const user = await requireSignedIn();
  const me = await prisma.user.findUnique({
    where: { id: user.id },
    select: { status: true },
  });
  if (me?.status === "APROBADO") redirect("/dashboard");

  const key = me?.status === "RECHAZADO" || me?.status === "INACTIVO" ? me.status : "PENDIENTE";
  const [title, text] = COPY[key];

  return (
    <>
      <ApprovalWatcher current={key} />
      <div className="space-y-2">
        <h1 className="wide text-4xl font-semibold tracking-tight text-grafito">{title}</h1>
        <p className="text-grafito-2">{text}</p>
      </div>
      <form action={logout}>
        <Button type="submit" variant="outline">
          Cerrar sesión
        </Button>
      </form>
    </>
  );
}

export default function WaitingPage() {
  return (
    <AuthShell>
      <Suspense fallback={<p>Cargando…</p>}>
        <Status />
      </Suspense>
    </AuthShell>
  );
}