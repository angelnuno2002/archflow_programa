import type { UserRole } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROLE_LABEL, seesAllProjects } from "@/lib/roles";
import { inviteMember, removeMember } from "../member-actions";

type Member = {
  id: string;
  user: { name: string | null; email: string; role: UserRole };
};

export function MembersPanel({
  projectId,
  members,
  canInvite,
  viewerRole,
}: {
  projectId: string;
  members: Member[];
  canInvite: boolean;
  viewerRole: UserRole;
}) {
  const isAdminLevel = seesAllProjects(viewerRole);
  const canRemove = (role: UserRole) =>
    canInvite && (role === "CLIENTE" || (role === "ARQUITECTO" && isAdminLevel));

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {members.map((member) => (
          <li
            key={member.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-linea bg-white p-3"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{member.user.name ?? member.user.email}</p>
              <p className="truncate text-sm text-muted-foreground">
                {member.user.name && `${member.user.email} · `}
                {ROLE_LABEL[member.user.role]}
              </p>
            </div>
            {canRemove(member.user.role) && (
              <form action={removeMember.bind(null, member.id)}>
                <Button type="submit" variant="outline">
                  Quitar
                </Button>
              </form>
            )}
          </li>
        ))}
      </ul>

      {canInvite && (
        <form
          action={inviteMember.bind(null, projectId)}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-3"
        >
          <Input
            name="email"
            type="email"
            placeholder="correo@ejemplo.com"
            required
            className="min-w-56 flex-1"
          />
          <select
            name="role"
            defaultValue="CLIENTE"
            className="h-9 rounded-md border bg-transparent px-3 text-sm"
          >
            <option value="CLIENTE">Cliente</option>
            {isAdminLevel && <option value="COLABORADOR">Arquitecto</option>}
          </select>
          <Button type="submit">{isAdminLevel ? "Asignar" : "Invitar"}</Button>
        </form>
      )}
    </div>
  );
}