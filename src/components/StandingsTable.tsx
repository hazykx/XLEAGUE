import Link from "next/link";
import type { StandingRow } from "@/lib/queries";
import { TeamLogo } from "./ui";

export function StandingsTable({ name, rows, compact = false }: { name: string; rows: StandingRow[]; compact?: boolean }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line bg-panel-2/60 px-4 py-3">
        <h3 className="h-display font-bold uppercase text-gold-2">Skupina {name}</h3>
        <span className="text-xs text-muted">{rows.length} týmů</span>
      </div>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th className="w-8">#</th>
              <th>Tým</th>
              <th className="text-center">Z</th>
              <th className="text-center">V</th>
              <th className="text-center">P</th>
              {!compact && <th className="text-center">Hry</th>}
              {!compact && <th className="text-center">Forma</th>}
              <th className="text-center">Body</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.team.id}>
                <td className={`font-bold ${i < 2 ? "text-teal" : "text-muted"}`}>{i + 1}</td>
                <td>
                  <Link href={`/tymy/${r.team.id}`} className="flex items-center gap-2 hover:text-gold">
                    <TeamLogo team={r.team} size={26} />
                    <span className="font-semibold">{compact ? r.team.tag : r.team.name}</span>
                  </Link>
                </td>
                <td className="text-center">{r.played}</td>
                <td className="text-center text-emerald-300">{r.wins}</td>
                <td className="text-center text-red-300">{r.losses}</td>
                {!compact && (
                  <td className="text-center text-muted">
                    {r.gameWins}–{r.gameLosses}
                  </td>
                )}
                {!compact && (
                  <td>
                    <div className="flex justify-center gap-1">
                      {r.form.map((f, j) => (
                        <span key={j} className={`grid h-5 w-5 place-items-center rounded text-[10px] font-bold ${f === "W" ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"}`}>
                          {f === "W" ? "V" : "P"}
                        </span>
                      ))}
                    </div>
                  </td>
                )}
                <td className="text-center font-bold text-gold">{r.points}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center text-muted">Zatím bez týmů</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
