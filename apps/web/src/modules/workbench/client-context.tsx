"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { listClients, type ClientResponse } from "@/modules/workbench/api";

export type Quarter = "Q1" | "Q2" | "Q3" | "Q4";

function defaultPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function deriveIndianFy(period: string): string {
  const [yStr, mStr] = period.split("-");
  const y = Number.parseInt(yStr ?? "", 10);
  const m = Number.parseInt(mStr ?? "", 10);
  if (Number.isNaN(y) || Number.isNaN(m)) {
    const now = new Date();
    const start = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
  }
  const fyStart = m >= 4 ? y : y - 1;
  return `${fyStart}-${String((fyStart + 1) % 100).padStart(2, "0")}`;
}

export function deriveAssessmentYear(fy: string): string {
  const start = Number.parseInt(fy.slice(0, 4), 10);
  if (Number.isNaN(start)) return fy;
  const ayStart = start + 1;
  return `${ayStart}-${String((ayStart + 1) % 100).padStart(2, "0")}`;
}

export function deriveIndianQuarter(period: string): Quarter {
  const m = Number.parseInt(period.split("-")[1] ?? "4", 10);
  if (m >= 4 && m <= 6) return "Q1";
  if (m >= 7 && m <= 9) return "Q2";
  if (m >= 10 && m <= 12) return "Q3";
  return "Q4";
}

type ClientWorkspaceState = {
  clients: ClientResponse[];
  activeClientId: number | null;
  activeClient: ClientResponse | null;
  setActiveClientId: (clientId: number | null) => void;
  period: string;
  setPeriod: (period: string) => void;
  financialYear: string;
  assessmentYear: string;
  quarter: Quarter;
  isLoading: boolean;
  error: string | null;
  refreshClients: () => Promise<void>;
  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  copilotRequest: { id: string; prompt: string } | null;
  openCopilot: (prompt?: string) => void;
};

const ClientWorkspaceContext = createContext<ClientWorkspaceState | null>(null);

export function ClientWorkspaceProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [period, setPeriod] = useState<string>(defaultPeriod);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotRequest, setCopilotRequest] = useState<{ id: string; prompt: string } | null>(null);

  const openCopilot = (prompt?: string) => {
    setCopilotOpen(true);
    if (prompt?.trim()) {
      setCopilotRequest({ id: crypto.randomUUID(), prompt: prompt.trim() });
    }
  };

  const clientsQuery = useQuery({
    queryKey: ["clients"],
    queryFn: listClients,
  });

  const clients = useMemo(() => clientsQuery.data ?? [], [clientsQuery.data]);
  const resolvedId = useMemo(() => {
    if (selectedId !== null && clients.some((c) => c.id === selectedId)) {
      return selectedId;
    }
    return clients[0]?.id ?? null;
  }, [clients, selectedId]);

  const activeClient = useMemo(
    () => clients.find((c) => c.id === resolvedId) ?? null,
    [clients, resolvedId],
  );

  const financialYear = useMemo(() => deriveIndianFy(period), [period]);
  const assessmentYear = useMemo(() => deriveAssessmentYear(financialYear), [financialYear]);
  const quarter = useMemo(() => deriveIndianQuarter(period), [period]);

  const value: ClientWorkspaceState = {
    clients,
    activeClientId: resolvedId,
    activeClient,
    setActiveClientId: setSelectedId,
    period,
    setPeriod,
    financialYear,
    assessmentYear,
    quarter,
    isLoading: clientsQuery.isLoading,
    error: clientsQuery.error instanceof Error ? clientsQuery.error.message : null,
    refreshClients: async () => {
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      await queryClient.invalidateQueries({ queryKey: ["clients-summary"] });
    },
    copilotOpen,
    setCopilotOpen,
    copilotRequest,
    openCopilot,
  };

  return (
    <ClientWorkspaceContext.Provider value={value}>
      {children}
    </ClientWorkspaceContext.Provider>
  );
}

export function useClientWorkspace(): ClientWorkspaceState {
  const ctx = useContext(ClientWorkspaceContext);
  if (!ctx) {
    throw new Error("useClientWorkspace must be used inside ClientWorkspaceProvider.");
  }
  return ctx;
}
