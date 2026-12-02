import Link from "next/link";
import { getChampionStats, getPlayerStats, getTeamStats, getTotalGames, resolveSplit } from "@/lib/queries";
import { getStaticData } from "@/lib/ddragon";
import { Avatar, ChampIcon, Empty, PageHeader, TeamLogo } from "@/components/ui";
import { SplitSelect } from "@/components/SplitSelect";
import { discordAvatar, fmtDuration, fmtK, kda, pct, POSITION_LABELS } from "@/lib/format";

export const metadata = { title: "Statistiky" };

type SP = { split?: string; tab?: string; sort?: string; min?: string };

export default async function StatsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { splits, split } = await resolveSplit(sp.split === "vse" ? undefined : sp.split);
  const allTime = sp.split === "vse";
  const splitId = allTime ? null : (split?.id ?? null);
  const tab = sp.tab ?? "hraci";
  const dd = await getStaticData();
  const total = await getTotalGames(splitId);

  const link = (p: Partial<SP>) => {
    const q = new URLSearchParams();
    const merged = { split: sp.split, tab, sort: sp.sort, min: sp.min, ...p };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    return `/statistiky?${q.toString()}`;
  };

  const tabs = [
    ["hraci", "Hráči"],
    ["tymy", "Týmy"],
    ["championi", "Championi"],
  ];

  return (
    <>
      <PageHeader title="Statistiky" subtitle={`${allTime ? "Všechny splity" : split?.name ?? ""} · ${total} odehraných her`}>
        <div className="flex rounded-lg border border-line bg-panel p-1">
          {tabs.map(([k, l]) => (
            <Link key={k} href={link({ tab: k, sort: undefined })} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${tab === k ? "bg-accent text-bg" : "text-muted hover:text-fg"}`}>
              {l}
            </Link>
          ))}
        </div>
        <SplitSelect splits={[...splits.map((s) => ({ id: s.id, name: s.name })), { id: "vse", name: "Všechny splity" }]} value={allTime ? "vse" : split?.id} />
      </PageHeader>
      <div className="container-page py-8">
        {total === 0 ? (
          <Empty>Zatím nejsou nahrané žádné hry se statistikami.</Empty>
        ) : tab === "tymy" ? (
          <TeamTable splitId={splitId} sort={sp.sort} link={link} />
        ) : tab === "championi" ? (
          <ChampTable splitId={splitId} sort={sp.sort} link={link} dd={dd} total={total} />
        ) : (
          <PlayerTable splitId={splitId} sort={sp.sort} min={Number(sp.min ?? 1)} link={link} />
        )}
      </div>
    </>
  );
}

function SortTh({ k, label, sort, link, def }: { k: string; label: string; sort?: string; link: (p: Partial<SP>) => string; def?: boolean }) {
  const active = sort === k || (!sort && def);
  return (
    <th className="text-center">
      <Link href={link({ sort: k })} className={active ? "text-accent" : "hover:text-fg"}>
        {label}
        {active ? " ▼" : ""}
      </Link>
    </th>
  );
}

async function PlayerTable({ splitId, sort, min, link }: { splitId: string | null; sort?: string; min: number; link: (p: Partial<SP>) => string }) {
  const raw = await getPlayerStats(splitId);
  const rows = raw
    .filter((r) => r.games >= min)
    .map((r) => {
      const m = Math.max(1, r.minutes);
      return {
        ...r,
        kdaN: r.deaths === 0 ? r.kills + r.assists + 100 : (r.kills + r.assists) / r.deaths,
        wr: r.wins / r.games,
        csm: r.cs / m,
        gpm: r.gold / m,
        dpm: r.damage / m,
        vpm: r.vision / m,
        kp: r.teamKills ? (r.kills + r.assists) / r.teamKills : 0,
      };
    });
  const key = (sort ?? "kda") as string;
  const sorters: Record<string, (r: (typeof rows)[number]) => number> = {
    games: (r) => r.games,
    wr: (r) => r.wr,
    kda: (r) => r.kdaN,
    k: (r) => r.kills / r.games,
    d: (r) => -r.deaths / r.games,
    a: (r) => r.assists / r.games,
    csm: (r) => r.csm,
    gpm: (r) => r.gpm,
    dpm: (r) => r.dpm,
    vpm: (r) => r.vpm,
    kp: (r) => r.kp,
  };
  rows.sort((a, b) => (sorters[key] ?? sorters.kda)(b) - (sorters[key] ?? sorters.kda)(a));
  const p = { sort, link };
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3 text-sm text-muted">
        Min. her:
        {[1, 3, 5, 10].map((n) => (
          <Link key={n} href={link({ min: String(n) })} className={min === n ? "badge-accent" : "badge-muted"}>
            {n}+
          </Link>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Hráč</th>
              <th>Tým</th>
              <th>Pozice</th>
              <SortTh k="games" label="Hry" {...p} />
              <SortTh k="wr" label="WR" {...p} />
              <SortTh k="kda" label="KDA" def {...p} />
              <SortTh k="k" label="K" {...p} />
              <SortTh k="d" label="D" {...p} />
              <SortTh k="a" label="A" {...p} />
              <SortTh k="kp" label="KP" {...p} />
              <SortTh k="csm" label="CS/m" {...p} />
              <SortTh k="gpm" label="Zlato/m" {...p} />
              <SortTh k="dpm" label="DMG/m" {...p} />
              <SortTh k="vpm" label="Vize/m" {...p} />
              <th className="text-center">Champs</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={(r.userId ?? r.riotName) + i}>
                <td className="text-muted">{i + 1}</td>
                <td>
                  {r.userId ? (
                    <Link href={`/hraci/${r.userId}`} className="flex items-center gap-2 font-semibold hover:text-accent">
                      <Avatar src={discordAvatar({ discordId: r.discordId!, avatar: r.avatar })} size={24} />
                      {r.displayName || r.username}
                    </Link>
                  ) : (
                    <span className="text-muted">{r.riotName}</span>
                  )}
                </td>
                <td>
                  {r.teamId && (
                    <Link href={`/tymy/${r.teamId}`} className="flex items-center gap-1.5 hover:text-accent">
                      <TeamLogo team={{ id: r.teamId, name: r.teamTag ?? "", tag: r.teamTag ?? "", logoUrl: r.teamLogo }} size={20} />
                      <span className="text-xs">{r.teamTag}</span>
                    </Link>
                  )}
                </td>
                <td className="text-xs text-muted">{r.position ? POSITION_LABELS[r.position] : "–"}</td>
                <td className="text-center">{r.games}</td>
                <td className="text-center">{pct(r.wins, r.games)}</td>
                <td className="text-center font-bold text-accent">{kda(r.kills, r.deaths, r.assists)}</td>
                <td className="text-center">{(r.kills / r.games).toFixed(1)}</td>
                <td className="text-center">{(r.deaths / r.games).toFixed(1)}</td>
                <td className="text-center">{(r.assists / r.games).toFixed(1)}</td>
                <td className="text-center">{Math.round(r.kp * 100)} %</td>
                <td className="text-center">{r.csm.toFixed(1)}</td>
                <td className="text-center">{Math.round(r.gpm)}</td>
                <td className="text-center">{Math.round(r.dpm)}</td>
                <td className="text-center">{r.vpm.toFixed(2)}</td>
                <td className="text-center">{r.champions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function TeamTable({ splitId, sort, link }: { splitId: string | null; sort?: string; link: (p: Partial<SP>) => string }) {
  const rows = await getTeamStats(splitId);
  const s: Record<string, (r: (typeof rows)[number]) => number> = {
    games: (r) => r.games,
    wr: (r) => r.wins / r.games,
    k: (r) => r.kills / r.games,
    d: (r) => -r.deaths / r.games,
    gold: (r) => r.gold / r.games,
    drag: (r) => r.dragons / r.games,
    baron: (r) => r.barons / r.games,
    tower: (r) => r.towers / r.games,
    dur: (r) => -r.avgDuration,
  };
  const key = sort && s[sort] ? sort : "wr";
  rows.sort((a, b) => s[key](b) - s[key](a));
  const p = { sort: sort ?? "wr", link };
  return (
    <div className="card overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            <th>#</th>
            <th>Tým</th>
            <SortTh k="games" label="Hry" {...p} />
            <SortTh k="wr" label="Winrate" {...p} />
            <SortTh k="k" label="Kills/hra" {...p} />
            <SortTh k="d" label="Deaths/hra" {...p} />
            <SortTh k="gold" label="Zlato/hra" {...p} />
            <SortTh k="drag" label="Draci/hra" {...p} />
            <SortTh k="baron" label="Baroni/hra" {...p} />
            <SortTh k="tower" label="Věže/hra" {...p} />
            <SortTh k="dur" label="Prům. délka" {...p} />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.teamId}>
              <td className="text-muted">{i + 1}</td>
              <td>
                <Link href={`/tymy/${r.teamId}`} className="flex items-center gap-2 font-semibold hover:text-accent">
                  <TeamLogo team={{ id: r.teamId, name: r.name, tag: r.tag, logoUrl: r.logoUrl }} size={26} />
                  {r.name}
                </Link>
              </td>
              <td className="text-center">{r.games}</td>
              <td className="text-center font-bold text-accent">{pct(r.wins, r.games)}</td>
              <td className="text-center">{(r.kills / r.games).toFixed(1)}</td>
              <td className="text-center">{(r.deaths / r.games).toFixed(1)}</td>
              <td className="text-center">{fmtK(r.gold / r.games)}</td>
              <td className="text-center">{(r.dragons / r.games).toFixed(1)}</td>
              <td className="text-center">{(r.barons / r.games).toFixed(1)}</td>
              <td className="text-center">{(r.towers / r.games).toFixed(1)}</td>
              <td className="text-center">{fmtDuration(Math.round(r.avgDuration))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function ChampTable({
  splitId,
  sort,
  link,
  dd,
  total,
}: {
  splitId: string | null;
  sort?: string;
  link: (p: Partial<SP>) => string;
  dd: Awaited<ReturnType<typeof getStaticData>>;
  total: number;
}) {
  const rows = await getChampionStats(splitId);
  const s: Record<string, (r: (typeof rows)[number]) => number> = {
    picks: (r) => r.picks,
    wr: (r) => r.wins / r.picks + r.picks / 1e6,
    kda: (r) => (r.deaths ? (r.kills + r.assists) / r.deaths : 999),
    players: (r) => r.players,
  };
  const key = sort && s[sort] ? sort : "picks";
  rows.sort((a, b) => s[key](b) - s[key](a));
  const p = { sort: sort ?? "picks", link };
  return (
    <div className="card overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            <th>#</th>
            <th>Champion</th>
            <SortTh k="picks" label="Picky" {...p} />
            <th className="text-center">Pick rate</th>
            <SortTh k="wr" label="Winrate" {...p} />
            <SortTh k="kda" label="KDA" {...p} />
            <th className="text-center">Ø K / D / A</th>
            <SortTh k="players" label="Hráčů" {...p} />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.champion}>
              <td className="text-muted">{i + 1}</td>
              <td>
                <div className="flex items-center gap-2">
                  <ChampIcon v={dd.version} champ={r.champion} size={28} name={dd.champions[r.champion]} />
                  <span className="font-semibold">{dd.champions[r.champion] ?? r.champion}</span>
                </div>
              </td>
              <td className="text-center">{r.picks}</td>
              <td className="text-center">{pct(r.picks, total)}</td>
              <td className={`text-center font-bold ${r.wins / r.picks >= 0.5 ? "text-accent" : "text-red-300"}`}>{pct(r.wins, r.picks)}</td>
              <td className="text-center">{kda(r.kills, r.deaths, r.assists)}</td>
              <td className="text-center text-muted">
                {(r.kills / r.picks).toFixed(1)} / {(r.deaths / r.picks).toFixed(1)} / {(r.assists / r.picks).toFixed(1)}
              </td>
              <td className="text-center">{r.players}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
