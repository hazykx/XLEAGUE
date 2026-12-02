import { SPLIT_STATUS_LABELS, toLocalInput } from "@/lib/format";

type S = {
  name?: string;
  year?: number;
  number?: number;
  status?: string;
  description?: string | null;
  startDate?: Date | null;
  endDate?: Date | null;
  registrationDeadline?: Date | null;
  pointsWin?: number;
  pointsLoss?: number;
  minRoster?: number;
  maxRoster?: number;
};

export function SplitFields({ s = {} }: { s?: S }) {
  const y = new Date().getFullYear();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="sm:col-span-2">
        <label className="label">Název</label>
        <input name="name" className="input" defaultValue={s.name ?? `Split ${y}`} required />
      </div>
      <div>
        <label className="label">Rok</label>
        <input name="year" type="number" className="input" defaultValue={s.year ?? y} />
      </div>
      <div>
        <label className="label">Číslo splitu (1–3)</label>
        <select name="number" className="input" defaultValue={s.number ?? 1}>
          <option value={1}>1. split</option>
          <option value={2}>2. split</option>
          <option value={3}>3. split</option>
        </select>
      </div>
      <div>
        <label className="label">Stav</label>
        <select name="status" className="input" defaultValue={s.status ?? "DRAFT"}>
          {Object.entries(SPLIT_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Začátek</label>
        <input name="startDate" type="datetime-local" className="input" defaultValue={toLocalInput(s.startDate)} />
      </div>
      <div>
        <label className="label">Konec</label>
        <input name="endDate" type="datetime-local" className="input" defaultValue={toLocalInput(s.endDate)} />
      </div>
      <div>
        <label className="label">Uzávěrka registrací</label>
        <input name="registrationDeadline" type="datetime-local" className="input" defaultValue={toLocalInput(s.registrationDeadline)} />
      </div>
      <div>
        <label className="label">Body za výhru</label>
        <input name="pointsWin" type="number" className="input" defaultValue={s.pointsWin ?? 3} />
      </div>
      <div>
        <label className="label">Body za prohru</label>
        <input name="pointsLoss" type="number" className="input" defaultValue={s.pointsLoss ?? 0} />
      </div>
      <div>
        <label className="label">Min. soupiska</label>
        <input name="minRoster" type="number" className="input" defaultValue={s.minRoster ?? 5} />
      </div>
      <div>
        <label className="label">Max. soupiska</label>
        <input name="maxRoster" type="number" className="input" defaultValue={s.maxRoster ?? 8} />
      </div>
      <div className="sm:col-span-2 lg:col-span-4">
        <label className="label">Popis (zobrazí se u registrace)</label>
        <textarea name="description" className="input min-h-20" defaultValue={s.description ?? ""} />
      </div>
    </div>
  );
}
