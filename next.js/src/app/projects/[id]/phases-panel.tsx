"use client";
/* eslint-disable @next/next/no-img-element */

import {
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { Phase } from "@/generated/prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSelection } from "@/components/ui/selection";
import { uploadFiles } from "@/lib/upload";
import { addPhase, updatePhase, deletePhase, movePhase, placePhase } from "../phase-actions";
import { createFolder, renameFolder, deleteFolder, moveFolder } from "../folder-actions";

type FileItem = {
  id: string;
  name: string;
kind: "IMAGE" | "DWG" | "VIDEO"
  hasThumb: boolean;
  phaseId: string | null;
};
type FolderItem = { id: string; name: string; parentId: string | null };
type Drag = { kind: "phase" | "folder"; id: string };

const FILE_DRAG = "application/x-archflow-file";

const formatDate = (d: Date) =>
  d.toLocaleDateString("es-MX", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });



function PhaseFiles({
  projectId,
  phaseId,
  files,
  canUpload,
  canMove,
}: {
  projectId: string;
  phaseId: string | null;
  files: FileItem[];
  canUpload: boolean;
  canMove: boolean;
}) {
  const router = useRouter();
  const { currentId, setCurrentId } = useSelection();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0 || busy) return;
    setBusy(true);
    const { failed, ids } = await uploadFiles(projectId, picked, setStatus, phaseId);
    setBusy(false);
    setStatus(failed.length > 0 ? failed.join(" · ") : null);
    if (ids[0]) setCurrentId(ids[0]);
    router.refresh();
  }

  function open(id: string) {
    setCurrentId(id);
    document.getElementById("file-viewer")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  return (
    <div className="space-y-2">
      {files.length === 0 ? (
        <p className="text-xs text-grafito-2">Sin archivos.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {files.map((f) => (
            <div
              key={f.id}
              draggable={canMove}
              onDragStart={(e) => {
                e.dataTransfer.setData(FILE_DRAG, f.id);
                e.dataTransfer.effectAllowed = "move";
              }}
            >
              <button
                type="button"
                onClick={() => open(f.id)}
                title={f.name}
                aria-label={f.name}
                className={`h-12 w-16 overflow-hidden rounded-[2px] border bg-papel ${
                  currentId === f.id ? "ring-2 ring-tinta" : "border-linea"
                }`}
              >
                {f.hasThumb ? (
                  <img
                    src={`/api/files/${f.id}?v=thumb`}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="grid h-full place-items-center text-[10px] font-semibold text-grafito-2">
                    {f.kind === "DWG" ? "DWG" : f.kind === "VIDEO" ? "MP4" : "IMG"}
                  </span>
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {canUpload && (
        <>
          <input
            ref={input}
            type="file"
            multiple
            accept=".png,.jpg,.jpeg,.dwg,.mp4"
            onChange={onPick}
            className="sr-only"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="rounded-md border border-linea px-2 py-1 text-xs font-medium text-tinta hover:bg-papel disabled:opacity-50"
          >
            {busy ? "Subiendo…" : "⬆ Subir aquí"}
          </button>
        </>
      )}
      {status && <p className="text-xs text-grafito-2">{status}</p>}
    </div>
  );
}

export function PhasesPanel({
  projectId,
  phases,
  folders,
  files,
  canEdit,
  canCreate,
  canUpload,
}: {
  projectId: string;
  phases: Phase[];
  folders: FolderItem[];
  files: FileItem[];
  canEdit: boolean;
  canCreate: boolean;
  canUpload: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const subfolders = (parentId: string | null) =>
    folders.filter((f) => f.parentId === parentId).sort((a, b) => a.name.localeCompare(b.name, "es"));
  const phasesIn = (folderId: string | null) =>
    phases.filter((p) => p.folderId === folderId).sort((a, b) => a.order - b.order);
  const countIn = (folderId: string): number =>
    phasesIn(folderId).length + subfolders(folderId).reduce((n, f) => n + countIn(f.id), 0);

  const pathOf = (id: string): string => {
    const f = folders.find((x) => x.id === id);
    if (!f) return "";
    return f.parentId ? `${pathOf(f.parentId)} / ${f.name}` : f.name;
  };
  const folderOptions = folders
    .map((f) => ({ id: f.id, label: pathOf(f.id) }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"));

  const unassigned = files.filter((f) => f.phaseId === null);

  function toggle(key: string) {
    setOpened((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function run(task: () => Promise<unknown>) {
    startTransition(async () => {
      try {
        await task();
      } catch (error) {
        window.alert(error instanceof Error ? error.message : "No se pudo completar la acción");
      }
    });
  }

  async function moveFile(fileId: string, phaseId: string | null) {
    const res = await fetch(`/api/files/${fileId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phaseId }),
    });
    if (res.ok) router.refresh();
    else window.alert(await res.text());
  }

  function startDrag(e: DragEvent<HTMLElement>, d: Drag) {
    setDrag(d);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", d.id);
    const row = e.currentTarget.parentElement;
    if (row) e.dataTransfer.setDragImage(row, 16, 16);
  }

  function endDrag() {
    setDrag(null);
    setOver(null);
  }

  function allow(e: DragEvent<HTMLElement>, key: string, acceptsFiles: boolean) {
    const ok = canEdit && (drag !== null || (acceptsFiles && e.dataTransfer.types.includes(FILE_DRAG)));
    if (!ok) return;
    e.preventDefault();
    setOver(key);
  }

  function dropOnPhase(e: DragEvent<HTMLElement>, target: Phase) {
    e.preventDefault();
    setOver(null);
    const fileId = e.dataTransfer.getData(FILE_DRAG);
    const d = drag;
    setDrag(null);
    if (fileId) {
      run(() => moveFile(fileId, target.id));
      return;
    }
    if (!d) return;
    if (d.kind === "phase" && d.id !== target.id) {
      run(() => placePhase(d.id, target.folderId, target.id));
    } else if (d.kind === "folder") {
      run(() => moveFolder(d.id, target.folderId));
    }
  }

  function dropOnFolder(e: DragEvent<HTMLElement>, target: FolderItem) {
    e.preventDefault();
    setOver(null);
    const d = drag;
    setDrag(null);
    if (!d) return;
    setOpened((prev) => new Set(prev).add(`f:${target.id}`));
    if (d.kind === "phase") run(() => placePhase(d.id, target.id, null));
    else if (d.id !== target.id) run(() => moveFolder(d.id, target.id));
  }

  function dropOnRoot(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    setOver(null);
    const d = drag;
    setDrag(null);
    if (!d) return;
    if (d.kind === "phase") run(() => placePhase(d.id, null, null));
    else run(() => moveFolder(d.id, null));
  }

  const highlight = (key: string, id: string) =>
    over === key && drag?.id !== id ? "border-tinta ring-2 ring-tinta/20" : "border-linea";

  const handle = (d: Drag) => (
    <span
      draggable
      onDragStart={(e) => startDrag(e, d)}
      onDragEnd={endDrag}
      title="Arrastra para mover"
      aria-label="Arrastrar"
      className="cursor-grab select-none px-1 text-grafito-2 active:cursor-grabbing"
    >
      ⠿
    </span>
  );

  const folderRow = (folder: FolderItem): ReactNode => {
    const key = `f:${folder.id}`;
    const isOpen = opened.has(key);
    const empty = subfolders(folder.id).length + phasesIn(folder.id).length === 0;

    return (
      <div key={folder.id}>
        <div
          onDragOver={(e) => allow(e, key, false)}
          onDragLeave={() => setOver(null)}
          onDrop={(e) => dropOnFolder(e, folder)}
          className={`flex items-center gap-1.5 rounded-md border bg-white p-1.5 ${highlight(key, folder.id)} ${
            drag?.id === folder.id ? "opacity-50" : ""
          }`}
        >
          {canEdit && handle({ kind: "folder", id: folder.id })}

          {renaming === folder.id ? (
            <form
              action={async (formData) => {
                await renameFolder(folder.id, formData);
                setRenaming(null);
              }}
              className="flex min-w-0 flex-1 items-center gap-1.5"
            >
              <Input
                name="name"
                defaultValue={folder.name}
                required
                maxLength={60}
                autoFocus
                className="h-8 min-w-0 flex-1 text-sm"
              />
              <Button type="submit" className="h-8 px-3 text-xs">
                Guardar
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-8 px-3 text-xs"
                onClick={() => setRenaming(null)}
              >
                Cancelar
              </Button>
            </form>
          ) : (
            <>
              <button
                type="button"
                onClick={() => toggle(key)}
                aria-expanded={isOpen}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm font-medium"
              >
                <span>{isOpen ? "▾" : "▸"}</span>
                <span>📁</span>
                <span className="truncate">{folder.name}</span>
                <span className="shrink-0 font-normal text-grafito-2">({countIn(folder.id)})</span>
              </button>
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => setRenaming(folder.id)}
                    title="Renombrar carpeta"
                    aria-label="Renombrar carpeta"
                    className="h-8 w-8 rounded-md border border-linea text-sm hover:bg-muted"
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          `Se eliminará la carpeta «${folder.name}». Sus fases y subcarpetas pasan al nivel de arriba.`,
                        )
                      ) {
                        run(() => deleteFolder(folder.id));
                      }
                    }}
                    title="Eliminar carpeta"
                    aria-label="Eliminar carpeta"
                    className="h-8 w-8 rounded-md border border-linea text-sm hover:bg-muted"
                  >
                    ✕
                  </button>
                </>
              )}
            </>
          )}
        </div>

        {isOpen && (
          <div className="ml-3 mt-1.5 space-y-1.5 border-l border-linea pl-2">
            {renderLevel(folder.id)}
            {empty && (
              <p className="text-xs text-grafito-2">
                {canEdit ? "Carpeta vacía. Arrastra fases aquí." : "Carpeta vacía."}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  const phaseRow = (phase: Phase, index: number, total: number): ReactNode => {
    const key = `p:${phase.id}`;
    const isOpen = opened.has(key);
    const list = files.filter((f) => f.phaseId === phase.id);

    return (
      <div
        key={phase.id}
        onDragOver={(e) => allow(e, key, true)}
        onDragLeave={() => setOver(null)}
        onDrop={(e) => dropOnPhase(e, phase)}
        className={`rounded-md border bg-white p-1.5 ${highlight(key, phase.id)} ${
          drag?.id === phase.id ? "opacity-50" : ""
        }`}
      >
        <div className="flex items-center gap-1.5">
          {canEdit && handle({ kind: "phase", id: phase.id })}
          <button
            type="button"
            onClick={() => toggle(key)}
            aria-expanded={isOpen}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm"
          >
            <span>{isOpen ? "▾" : "▸"}</span>
            <span className="truncate font-medium">
              {index + 1}. {phase.name}
            </span>
            <span className="shrink-0 text-xs text-grafito-2">· {formatDate(phase.dueDate)}</span>
          </button>
          <span className="shrink-0 rounded-[2px] bg-papel px-1.5 text-xs text-grafito-2">
            🖼 {list.length}
          </span>
        </div>

        {isOpen && (
          <div className="mt-2 space-y-2 border-t border-linea pt-2">
            {canEdit && (
              <>
                <form
                  action={updatePhase.bind(null, phase.id)}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <Input
                    name="name"
                    defaultValue={phase.name}
                    required
                    minLength={2}
                    maxLength={80}
                    className="h-8 min-w-0 flex-1 basis-40 text-sm"
                  />
                  <Input
                    name="dueDate"
                    type="date"
                    required
                    defaultValue={phase.dueDate.toISOString().slice(0, 10)}
                    className="h-8 w-36 text-sm"
                  />
                  <select
                    name="folderId"
                    defaultValue={phase.folderId ?? ""}
                    className="h-8 rounded-md border border-linea bg-white px-2 text-sm"
                  >
                    <option value="">Sin carpeta</option>
                    {folderOptions.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" className="h-8 px-3 text-xs">
                    Guardar
                  </Button>
                </form>
                <div className="flex flex-wrap gap-1.5">
                  <form action={movePhase.bind(null, phase.id, "up")}>
                    <Button
                      type="submit"
                      variant="outline"
                      className="h-8 px-3 text-xs"
                      disabled={index === 0}
                    >
                      ↑ Subir
                    </Button>
                  </form>
                  <form action={movePhase.bind(null, phase.id, "down")}>
                    <Button
                      type="submit"
                      variant="outline"
                      className="h-8 px-3 text-xs"
                      disabled={index === total - 1}
                    >
                      ↓ Bajar
                    </Button>
                  </form>
                  <form action={deletePhase.bind(null, phase.id)}>
                    <Button
                      type="submit"
                      variant="outline"
                      className="h-8 px-3 text-xs"
                      onClick={(e) => {
                        if (!window.confirm(`¿Eliminar la fase «${phase.name}»? Sus archivos pasan a «Sin fase».`)) {
                          e.preventDefault();
                        }
                      }}
                    >
                      ✕ Eliminar fase
                    </Button>
                  </form>
                </div>
              </>
            )}
            <PhaseFiles
              projectId={projectId}
              phaseId={phase.id}
              files={list}
              canUpload={canUpload}
              canMove={canEdit}
            />
          </div>
        )}
      </div>
    );
  };

  const renderLevel = (parentId: string | null): ReactNode[] => {
    const level = phasesIn(parentId);
    return [
      ...subfolders(parentId).map(folderRow),
      ...level.map((p, i) => phaseRow(p, i, level.length)),
    ];
  };

  return (
    <div className={`space-y-2 ${pending ? "opacity-70" : ""}`}>
      <div className="max-h-[32rem] space-y-1.5 overflow-y-auto pr-1">
        {renderLevel(null)}

        {phases.length + folders.length === 0 && (
          <p className="text-sm text-grafito-2">Aún no hay fases.</p>
        )}

        {unassigned.length > 0 && (
          <div className="rounded-md border border-linea bg-white p-1.5">
            <button
              type="button"
              onClick={() => toggle("none")}
              aria-expanded={opened.has("none")}
              className="flex w-full items-center gap-1.5 text-left text-sm text-grafito-2"
            >
              <span>{opened.has("none") ? "▾" : "▸"}</span>
              <span>Sin fase ({unassigned.length})</span>
            </button>
            {opened.has("none") && (
              <div className="mt-2 border-t border-linea pt-2">
                <PhaseFiles
                  projectId={projectId}
                  phaseId={null}
                  files={unassigned}
                  canUpload={false}
                  canMove={canEdit}
                />
              </div>
            )}
          </div>
        )}

        {canEdit && drag && (
          <div
            onDragOver={(e) => allow(e, "root", false)}
            onDragLeave={() => setOver(null)}
            onDrop={dropOnRoot}
            className={`rounded-md border border-dashed p-2 text-center text-xs ${
              over === "root" ? "border-tinta bg-tinta/5 text-tinta" : "border-linea text-grafito-2"
            }`}
          >
            Suelta aquí para sacarla de las carpetas
          </div>
        )}
      </div>

      {canCreate && (
        <div className="space-y-1.5">
          <form
            action={createFolder.bind(null, projectId)}
            className="flex items-center gap-1.5 rounded-md border border-dashed border-linea p-1.5"
          >
            <Input
              name="name"
              placeholder="Nueva carpeta"
              required
              maxLength={60}
              className="h-8 min-w-0 flex-1 text-sm"
            />
            <Button type="submit" variant="outline" className="h-8 px-3 text-xs">
              📁 Crear
            </Button>
          </form>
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
      )}
    </div>
  );
}