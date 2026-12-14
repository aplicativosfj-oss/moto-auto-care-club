import { useSyncExternalStore } from "react";

/** Vehicle kind: car or motorcycle. */
export type VehicleKind = "carro" | "moto";

export interface Vehicle {
  id: string;
  kind: VehicleKind;
  name: string;
  plate: string;
  currentKm: number;
}

export interface ServiceRecord {
  id: string;
  vehicleId: string;
  type: string;
  date: string; // YYYY-MM-DD
  km: number;
  cost: number;
  notes: string;
  nextKm?: number;
  nextDate?: string;
}

export interface GarageData {
  vehicles: Vehicle[];
  services: ServiceRecord[];
}

export type ReminderStatus = "atrasado" | "em-breve" | "ok" | "sem-lembrete";

const SOON_KM = 500;
const SOON_DAYS = 30;
const DAY_MS = 86_400_000;

/**
 * A reminder is overdue when the vehicle reached the next km or the next date passed;
 * "em breve" within 500 km or 30 days; otherwise ok.
 */
export function reminderStatus(service: ServiceRecord, currentKm: number, today: Date): ReminderStatus {
  if (service.nextKm === undefined && service.nextDate === undefined) return "sem-lembrete";
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  let overdue = false;
  let soon = false;
  if (service.nextKm !== undefined) {
    const left = service.nextKm - currentKm;
    if (left <= 0) overdue = true;
    else if (left <= SOON_KM) soon = true;
  }
  if (service.nextDate !== undefined) {
    const [y, m, d] = service.nextDate.split("-").map(Number);
    const due = Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1);
    const days = (due - t) / DAY_MS;
    if (days < 0) overdue = true;
    else if (days <= SOON_DAYS) soon = true;
  }
  return overdue ? "atrasado" : soon ? "em-breve" : "ok";
}

/** Only the latest record of each service type per vehicle drives a reminder. */
export function latestByType(services: ServiceRecord[]): ServiceRecord[] {
  const map = new Map<string, ServiceRecord>();
  for (const s of services) {
    const key = `${s.vehicleId}::${s.type.trim().toLowerCase()}`;
    const prev = map.get(key);
    if (!prev || s.date > prev.date || (s.date === prev.date && s.km > prev.km)) map.set(key, s);
  }
  return [...map.values()];
}

// ---- Device storage ----
const KEY = "garagem-data-v1";
const EMPTY: GarageData = { vehicles: [], services: [] };
let cache: GarageData | null = null;
const listeners = new Set<() => void>();

function read(): GarageData {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as GarageData) : EMPTY;
    cache = { vehicles: parsed.vehicles ?? [], services: parsed.services ?? [] };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: GarageData): void {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: keep in memory */
  }
  listeners.forEach((l) => l());
}

export function useGarage(): GarageData {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => EMPTY,
  );
}

const uid = () => crypto.randomUUID();

export const garage = {
  addVehicle(v: Omit<Vehicle, "id">) {
    const d = read();
    write({ ...d, vehicles: [...d.vehicles, { ...v, id: uid() }] });
  },
  removeVehicle(id: string) {
    const d = read();
    write({ vehicles: d.vehicles.filter((v) => v.id !== id), services: d.services.filter((s) => s.vehicleId !== id) });
  },
  addService(s: Omit<ServiceRecord, "id">) {
    const d = read();
    const vehicles = d.vehicles.map((v) => (v.id === s.vehicleId && s.km > v.currentKm ? { ...v, currentKm: s.km } : v));
    write({ vehicles, services: [...d.services, { ...s, id: uid() }] });
  },
  removeService(id: string) {
    const d = read();
    write({ ...d, services: d.services.filter((s) => s.id !== id) });
  },
  updateKm(id: string, km: number) {
    const d = read();
    write({ ...d, vehicles: d.vehicles.map((v) => (v.id === id ? { ...v, currentKm: km } : v)) });
  },
};

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtKm = (n: number) => `${n.toLocaleString("pt-BR")} km`;
export const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};
