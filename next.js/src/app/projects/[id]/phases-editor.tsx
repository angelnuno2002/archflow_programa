import type { Phase } from "@/generated/prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addPhase, updatePhase, deletePhase, movePhase } from "../phase-actions";

export function PhasesEditor({ projectId, phases }: { projectId: string; phases: Phase[] }) {
  return (
    <div className="space-y-2">
      <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
        {phases.map((phase, index) => (
          <div
            key={phase.id}
            className="flex items-center gap-1.5 rounded-md border border-linea bg-white p-1.5"
          >
            <div className="flex gap-0.5">
              <form action={movePhase.bind(null, phase.id, "up")}>
                <Button
                  type="submit"
                  variant="outline"
                  className="h-8 w-7 px-0"
                  disabled={index === 0}
                  aria-label="Subir fase"
                >
                  ↑
                </Button>
              </form>
              <form action={movePhase.bind(null, phase.id, "down")}>
                <Button
                  type="submit"
                  variant="outline"
                  className="h-8 w-7 px-0"
                  disabled={index === phases.length - 1}
                  aria-label="Bajar fase"
                >
                  ↓
                </Button>
              </form>
            </div>

            <form
              action={updatePhase.bind(null, phase.id)}
              className="flex min-w-0 flex-1 items-center gap-1.5"
            >
              <span className="w-4 text-xs font-medium">{phase.order}.</span>
              <Input
                name="name"
                defaultValue={phase.name}
                required
                minLength={2}
                maxLength={80}
                className="h-8 min-w-0 flex-1 text-sm"
              />
              <Input
                name="dueDate"
                type="date"
                required
                defaultValue={phase.dueDate.toISOString().slice(0, 10)}
                className="h-8 w-36 text-sm"
              />
              <Button type="submit" className="h-8 px-3 text-xs">
                Guardar
              </Button>
            </form>

            <form action={deletePhase.bind(null, phase.id)}>
              <Button
                type="submit"
                variant="outline"
                className="h-8 w-8 px-0"
                aria-label="Eliminar fase"
              >
                ✕
              </Button>
            </form>
          </div>
        ))}
      </div>

      <form
        action={addPhase.bind(null, projectId)}
        className="flex items-center gap-1.5 rounded-md border border-dashed border-linea p-1.5"
      >
        <Input
          name="name"
          placeholder="Nueva fase"
          required
          minLength={2}
          maxLength={80}
          className="h-8 min-w-0 flex-1 text-sm"
        />
        <Input name="dueDate" type="date" required className="h-8 w-36 text-sm" />
        <Button type="submit" variant="outline" className="h-8 px-3 text-xs">
          Añadir
        </Button>
      </form>
    </div>
  );
}