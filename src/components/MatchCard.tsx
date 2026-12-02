import Link from "next/link";
import { TeamLogo } from "./ui";
import { fmtDateTime, MATCH_STATUS_LABELS } from "@/lib/format";

type T = { id: string; name: string; tag: string; logoUrl: string | null } | null;
export type MatchLike = {
  id: string;
  teamA: T;
  teamB: T;
  scoreA: number;
  scoreB: number;
  status: string;
  bestOf: number;
  scheduledAt: Date | null;
  round: number | null;
  stage: string;
  winnerId: string | null;
  forfeit: boolean;
  group?: { name: string } | null;
};

export function MatchCard({ m, compact = false }: { m: MatchLike; compact?: boolean }) {
  const done = m.status === "COMPLETED";
  const aWin = done && m.winnerId === m.teamA?.id;
  const bWin = done && m.winnerId === m.teamB?.id;
  return (
    <Link href={`/zapasy/${m.id}`} className="card group block min-w-0 p-4 transition hover:border-accent/50">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          {m.stage}
          {m.group ? ` · Skupina ${m.group.name}` : ""}
          {m.round ? ` · Kolo ${m.round}` : ""}
        </span>
        <span className="flex items-center gap-2">
          <span className="badge-muted">BO{m.bestOf}</span>
          {m.status === "LIVE" && <span className="badge-red">● ŽIVĚ</span>}
          {m.status === "CANCELLED" && <span className="badge-muted">{MATCH_STATUS_LABELS.CANCELLED}</span>}
        </span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <div className={`flex items-center gap-3 ${done && !aWin ? "opacity-50" : ""}`}>
          <TeamLogo team={m.teamA} size={compact ? 32 : 40} />
          <div className="min-w-0">
            <div className="truncate font-semibold">{m.teamA?.name ?? "TBD"}</div>
            <div className="text-xs text-muted">{m.teamA?.tag}</div>
          </div>
        </div>
        <div className="text-center">
          {done || m.status === "LIVE" ? (
            <div className="h-display text-2xl font-bold text-fg">
              {m.scoreA} <span className="text-muted">:</span> {m.scoreB}
            </div>
          ) : (
            <div className="text-xs font-semibold text-accent">{fmtDateTime(m.scheduledAt)}</div>
          )}
          {m.forfeit && <div className="text-[10px] uppercase text-muted">kontumace</div>}
        </div>
        <div className={`flex items-center justify-end gap-3 text-right ${done && !bWin ? "opacity-50" : ""}`}>
          <div className="min-w-0">
            <div className="truncate font-semibold">{m.teamB?.name ?? "TBD"}</div>
            <div className="text-xs text-muted">{m.teamB?.tag}</div>
          </div>
          <TeamLogo team={m.teamB} size={compact ? 32 : 40} />
        </div>
      </div>
      {done && m.scheduledAt && <div className="mt-2 text-center text-[11px] text-muted">{fmtDateTime(m.scheduledAt)}</div>}
    </Link>
  );
}
