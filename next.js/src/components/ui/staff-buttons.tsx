import { removeStaff, restoreStaff } from "@/lib/client-actions";
import { Button } from "@/components/ui/button";

export function RemoveStaff({ userId, name }: { userId: string; name: string }) {
  return (
    <details className="relative">
      <summary className="cursor-pointer list-none rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50">
        Eliminar
      </summary>
      <form
        action={removeStaff.bind(null, userId)}
        className="absolute right-0 z-10 mt-2 w-72 space-y-2 rounded-lg border bg-background p-3 shadow-md"
      >
        <p className="text-sm">
          <strong>{name}</strong> dejará de poder entrar. Sus datos y sus proyectos asignados se
          conservan, y puedes restaurarlo.
        </p>
        <Button type="submit" className="w-full bg-red-600 text-white hover:bg-red-700">
          Sí, eliminar
        </Button>
      </form>
    </details>
  );
}

export function RestoreStaff({ userId }: { userId: string }) {
  return (
    <form action={restoreStaff.bind(null, userId)}>
      <Button type="submit" variant="outline">
        Restaurar
      </Button>
    </form>
  );
}