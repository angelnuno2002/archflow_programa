"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function UnregisteredDialog() {
  const router = useRouter();
  const primary = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.replace("/login");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
      onClick={() => router.replace("/login")}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unregistered-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-4 rounded-[10px] bg-white p-6 shadow-xl"
      >
        <h2 id="unregistered-title" className="wide text-2xl font-semibold text-grafito">
          Esta cuenta no está registrada
        </h2>
        <p className="text-grafito-2">
          El correo que escribiste no existe en ArchFlow. Regístrate y un administrador revisará
          tu solicitud de acceso.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            ref={primary}
            href="/registro"
            className="rounded-md bg-tinta px-4 py-2 text-sm font-semibold text-white hover:bg-tinta/90"
          >
            Registrarme
          </Link>
          <button
            type="button"
            onClick={() => router.replace("/login")}
            className="rounded-md border border-linea px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}