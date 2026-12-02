/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { StaticData } from "@/lib/ddragon";
import { itemIcon, runeIcon, spellIcon } from "@/lib/ddragon";
import { ChampIcon, TeamLogo } from "./ui";
import { fmtDuration, fmtK, kda, POSITION_LABELS } from "@/lib/format";

type Team = { id: string; name: string; tag: string; logoUrl: string | null } | null;
type P = {
  id: string;
  userId: string | null;
  user: { displayName: string | null; username: string } | null;
  side: string;
  riotName: string;
  riotTag: string | null;
  champion: string;
  position: string | null;
  win: boolean;
  level: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  gold: number;
  damage: number;
  visionScore: number;
  wardsPlaced: number;
  controlWards: number;
  turretKills: number;
  dragonKills: number;
  baronKills: number;
  items: number[];
  keystone: number | null;
  secondaryTree: number | null;
  spell1: number | null;
  spell2: number | null;
};
type G = {
  gameNumber: number;
  durationSec: number;
  patch: string | null;
  winningSide: string | null;
  blueTeam: Team;
  redTeam: Team;
  players: P[];
  roflPath: string | null;
};

const POS_ORDER = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

function sum(ps: P[], k: keyof P) {
  return ps.reduce((a, p) => a + (p[k] as number), 0);
}

export function Scoreboard({ game, dd }: { game: G; dd: StaticData }) {
  const rank = (p: P) => {
    const i = POS_ORDER.indexOf(p.position ?? "");
    return i === -1 ? 99 : i;
  };
  const order = (ps: P[]) => [...ps].sort((a, b) => rank(a) - rank(b));
  const blue = order(game.players.filter((p) => p.side === "BLUE"));
  const red = order(game.players.filter((p) => p.side === "RED"));
  const maxDmg = Math.max(1, ...game.players.map((p) => p.damage));
  const minutes = Math.max(1, game.durationSec / 60);

  const teamHeader = (side: "BLUE" | "RED", team: Team, ps: P[]) => {
    const won = game.winningSide === side;
    return (
      <div className={`flex flex-wrap items-center gap-4 border-b border-line px-4 py-3 ${side === "BLUE" ? "bg-blue-side/10" : "bg-red-side/10"}`}>
        <div className={`h-8 w-1 rounded ${side === "BLUE" ? "bg-blue-side" : "bg-red-side"}`} />
        <TeamLogo team={team} size={32} />
        <div>
          <div className="font-bold">{team?.name ?? (side === "BLUE" ? "Modrý tým" : "Červený tým")}</div>
          <div className={`text-xs font-bold uppercase ${won ? "text-emerald-300" : "text-red-300"}`}>{won ? "Výhra" : "Prohra"}</div>
        </div>
        <div className="ml-auto flex gap-5 text-sm">
          <Stat label="K / D / A" value={`${sum(ps, "kills")} / ${sum(ps, "deaths")} / ${sum(ps, "assists")}`} />
          <Stat label="Zlato" value={fmtK(sum(ps, "gold"))} />
          <Stat label="Věže" value={sum(ps, "turretKills")} />
          <Stat label="Draci" value={sum(ps, "dragonKills")} />
          <Stat label="Baroni" value={sum(ps, "baronKills")} />
        </div>
      </div>
    );
  };

  const rows = (ps: P[]) => (
    <div className="overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            <th>Hráč</th>
            <th className="text-center">KDA</th>
            <th className="text-center">CS</th>
            <th className="text-center">Zlato</th>
            <th>Poškození</th>
            <th className="text-center">Vize</th>
            <th>Předměty</th>
          </tr>
        </thead>
        <tbody>
          {ps.map((p) => (
            <tr key={p.id}>
              <td>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <ChampIcon v={dd.version} champ={p.champion} size={38} name={dd.champions[p.champion]} />
                    <span className="absolute -bottom-1 -right-1 rounded bg-bg px-1 text-[10px] font-bold text-gold-2">{p.level}</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {[p.spell1, p.spell2].map((s, i) =>
                      s && dd.spells[s] ? <img key={i} src={spellIcon(dd.version, dd.spells[s])} alt="" className="h-4 w-4 rounded-sm" /> : null,
                    )}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {p.keystone && dd.runes[p.keystone] && <img src={runeIcon(dd.runes[p.keystone])} alt="" className="h-5 w-5 rounded-full bg-bg" />}
                    {p.secondaryTree && dd.runes[p.secondaryTree] && <img src={runeIcon(dd.runes[p.secondaryTree])} alt="" className="h-3.5 w-3.5" />}
                  </div>
                  <div className="min-w-0">
                    {p.userId ? (
                      <Link href={`/hraci/${p.userId}`} className="font-semibold hover:text-gold">
                        {p.user?.displayName || p.user?.username || p.riotName}
                      </Link>
                    ) : (
                      <span className="font-semibold">{p.riotName}</span>
                    )}
                    <div className="text-[11px] text-muted">
                      {dd.champions[p.champion] ?? p.champion}
                      {p.position ? ` · ${POSITION_LABELS[p.position] ?? p.position}` : ""}
                    </div>
                  </div>
                </div>
              </td>
              <td className="text-center">
                <div className="font-semibold">
                  {p.kills} / <span className="text-red-300">{p.deaths}</span> / {p.assists}
                </div>
                <div className="text-[11px] text-muted">{kda(p.kills, p.deaths, p.assists)} KDA</div>
              </td>
              <td className="text-center">
                <div>{p.cs}</div>
                <div className="text-[11px] text-muted">{(p.cs / minutes).toFixed(1)}/min</div>
              </td>
              <td className="text-center">{fmtK(p.gold)}</td>
              <td className="min-w-32">
                <div className="text-xs">{p.damage.toLocaleString("cs-CZ")}</div>
                <div className="mt-1 h-1.5 rounded bg-line">
                  <div className={`h-1.5 rounded ${p.side === "BLUE" ? "bg-blue-side" : "bg-red-side"}`} style={{ width: `${(p.damage / maxDmg) * 100}%` }} />
                </div>
              </td>
              <td className="text-center">
                <div>{p.visionScore}</div>
                <div className="text-[11px] text-muted">{p.controlWards} CW</div>
              </td>
              <td>
                <div className="flex gap-0.5">
                  {p.items.map((it, i) =>
                    it ? (
                      <img key={i} src={itemIcon(dd.version, it)} alt="" className={`h-6 w-6 rounded ${i === 6 ? "ml-1 rounded-full" : ""}`} />
                    ) : (
                      <span key={i} className={`h-6 w-6 rounded bg-panel-2 ${i === 6 ? "ml-1 rounded-full" : ""}`} />
                    ),
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3 text-sm">
        <span className="h-display font-bold uppercase text-gold-2">Hra {game.gameNumber}</span>
        <span className="flex items-center gap-3 text-muted">
          <span>⏱ {fmtDuration(game.durationSec)}</span>
          {game.patch && <span>Patch {game.patch}</span>}
          {game.roflPath && (
            <a href={`/api/files/${game.roflPath}`} className="link">
              Stáhnout replay
            </a>
          )}
        </span>
      </div>
      {teamHeader("BLUE", game.blueTeam, blue)}
      {rows(blue)}
      {teamHeader("RED", game.redTeam, red)}
      {rows(red)}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="text-center">
      <div className="font-bold text-gold-2">{value}</div>
      <div className="text-[10px] uppercase text-muted">{label}</div>
    </div>
  );
}
