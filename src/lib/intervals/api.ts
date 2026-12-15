import type { IntervalsEvent } from "./workout";

const API = "https://intervals.icu/api/v1";

export interface IcuActivity {
  id: string | number;
  type?: string;
  name?: string;
  start_date_local?: string;
  distance?: number;
  moving_time?: number;
  elapsed_time?: number;
  average_heartrate?: number;
  /** Intervals' own scale: 1 strong … 5 weak. */
  feel?: number;
}

export interface IcuEvent { id: number; external_id?: string | null; category?: string }

export class IntervalsError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** A thin client for the parts of the Intervals.icu API we use. */
export function intervalsClient(apiKey: string, athleteId = "0") {
  const auth = "Basic " + Buffer.from(`API_KEY:${apiKey}`).toString("base64");
  const base = `${API}/athlete/${encodeURIComponent(athleteId || "0")}`;

  async function call<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(base + path, {
      ...init,
      headers: { Authorization: auth, "Content-Type": "application/json", ...init?.headers },
      cache: "no-store",
    });
    if (!res.ok) {
      const text = (await res.text()).slice(0, 200);
      throw new IntervalsError(res.status, res.status === 401 || res.status === 403
        ? "Το Intervals.icu δεν δέχτηκε το API key."
        : `Intervals.icu ${res.status}: ${text}`);
    }
    return res.status === 204 ? (undefined as T) : (res.json() as Promise<T>);
  }

  return {
    athlete: () => call<{ id: string; name?: string }>(""),
    activities: (oldest: string, newest: string) => call<IcuActivity[]>(`/activities?oldest=${oldest}&newest=${newest}`),
    events: (oldest: string, newest: string) => call<IcuEvent[]>(`/events?oldest=${oldest}&newest=${newest}&category=WORKOUT`),
    upsertEvents: (events: IntervalsEvent[]) =>
      call<IcuEvent[]>("/events/bulk?upsert=true", { method: "POST", body: JSON.stringify(events) }),
    deleteEvent: (id: number) => call<void>(`/events/${id}`, { method: "DELETE" }),
  };
}

export type IntervalsClient = ReturnType<typeof intervalsClient>;
