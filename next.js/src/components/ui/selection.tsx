"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type Selection = { currentId: string | null; setCurrentId: (id: string | null) => void };

const SelectionContext = createContext<Selection | null>(null);

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [currentId, setCurrentId] = useState<string | null>(null);
  return (
    <SelectionContext.Provider value={{ currentId, setCurrentId }}>
      {children}
    </SelectionContext.Provider>
  );
}

export function useSelection() {
  const ctx = useContext(SelectionContext);
  if (!ctx) throw new Error("useSelection debe usarse dentro de SelectionProvider");
  return ctx;
}