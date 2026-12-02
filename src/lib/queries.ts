import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  games,
  groups,
  groupTeams,
  matches,
  playerGameStats,
  settings,
  splits,
  teams,
  users,
} from "@/db/schema";

// ---------- nastavení webu ----------
export const DEFAULT_SETTINGS = {
  leagueName: "Česká LoL Liga",
  tagline: "Amatérská League of Legends liga pro týmy z Česka a Slovenska",
  intro:
    "Vítej v naší lize! Hrajeme tři splity ročně, každý se základní částí ve skupinách a playoff. Přihlas se přes Discord, založ tým, pozvi spoluhráče a přihlas se do nadcházejícího splitu.",
  discordUrl: "https://discord.gg/nw5DvRP27a",
  rules: "",
};
export type Settings = typeof DEFAULT_SETTINGS;

export async function getSettings(): Promise<Settings> {
  const rows = await db.select().from(settings);
  const s = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in s) (s as Record<string, string>)[r.key] = r.value;
  return s;
}

// ---------- splity ----------
export async function getPublicSplits() {
  return db.query.splits.findMany({
    where: ne(splits.status, "DRAFT"),
    orderBy: [desc(splits.year), desc(splits.number)],
  });
}

/** Aktuální split = probíhající, jinak v registraci, jinak poslední ukončený */
export async function getCurrentSplit() {
  const list = await getPublicSplits();
  return (
    list.find((s) => s.status === "ONGOING") ??
    list.find((s) => s.status === "REGISTRATION") ??
    list[0] ??
    null
  );
}

export async function resolveSplit(splitId?: string | null) {
  const list = await getPublicSplits();
  const current =
    list.find((s) => s.status === "ONGOING") ?? list.find((s) => s.status === "REGISTRATION") ?? list[0] ?? null;
  const selected = (splitId && list.find((s) => s.id === splitId)) || current;
  return { splits: list, split: selected ?? null };
}

// ---------- tabulky ----------
export type StandingRow = {
  team: typeof teams.$inferSelect;
  played: number;
  wins: number;
  losses: number;
  gameWins: number;
  gameLosses: number;
  points: number;
  form: ("W" | "L")[];
};

export async function getStandings(splitId: string) {
  const split = await db.query.splits.findFirst({ where: eq(splits.id, splitId) });
  if (!split) return [];
  const groupList = await db.query.groups.findMany({
    where: eq(groups.splitId, splitId),
    orderBy: [asc(groups.order), asc(groups.name)],
    with: { teams: { with: { team: true } } },
  });
  const done = await db.query.matches.findMany({
    where: and(eq(matches.splitId, splitId), eq(matches.status, "COMPLETED")),
    orderBy: [asc(matches.scheduledAt)],
  });

  return groupList.map((g) => {
    const rows = new Map<string, StandingRow>();
    for (const gt of g.teams)
      rows.set(gt.teamId, {
        team: gt.team,
        played: 0,
        wins: 0,
        losses: 0,
        gameWins: 0,
        gameLosses: 0,
        points: 0,
        form: [],
      });
    for (const m of done) {
      if (m.groupId !== g.id || !m.teamAId || !m.teamBId) continue;
      const a = rows.get(m.teamAId);
      const b = rows.get(m.teamBId);
      if (!a || !b) continue;
      a.played++;
      b.played++;
      a.gameWins += m.scoreA;
      a.gameLosses += m.scoreB;
      b.gameWins += m.scoreB;
      b.gameLosses += m.scoreA;
      const aWon = m.winnerId ? m.winnerId === m.teamAId : m.scoreA > m.scoreB;
      const winner = aWon ? a : b;
      const loser = aWon ? b : a;
      winner.wins++;
      loser.losses++;
      winner.points += split.pointsWin;
      loser.points += split.pointsLoss;
      winner.form.push("W");
      loser.form.push("L");
    }
    const sorted = [...rows.values()].sort(
      (x, y) =>
        y.points - x.points ||
        y.gameWins - y.gameLosses - (x.gameWins - x.gameLosses) ||
        y.gameWins - x.gameWins ||
        x.team.name.localeCompare(y.team.name, "cs"),
    );
    for (const r of sorted) r.form = r.form.slice(-5);
    return { group: { id: g.id, name: g.name }, rows: sorted };
  });
}

// ---------- zápasy ----------
export const matchWith = {
  teamA: true,
  teamB: true,
  group: true,
  split: true,
} as const;

export async function getMatches(splitId: string) {
  return db.query.matches.findMany({
    where: eq(matches.splitId, splitId),
    orderBy: [asc(matches.scheduledAt), asc(matches.round), asc(matches.createdAt)],
    with: matchWith,
  });
}

export async function getUpcomingMatches(splitId: string, limit = 6) {
  return db.query.matches.findMany({
    where: and(eq(matches.splitId, splitId), inArray(matches.status, ["SCHEDULED", "LIVE"])),
    orderBy: [sql`${matches.scheduledAt} asc nulls last`, asc(matches.round)],
    limit,
    with: matchWith,
  });
}

export async function getRecentResults(splitId: string, limit = 6) {
  return db.query.matches.findMany({
    where: and(eq(matches.splitId, splitId), eq(matches.status, "COMPLETED")),
    orderBy: [sql`${matches.scheduledAt} desc nulls last`, desc(matches.createdAt)],
    limit,
    with: matchWith,
  });
}

export async function getTeamMatches(teamId: string, splitId?: string) {
  const cond = or(eq(matches.teamAId, teamId), eq(matches.teamBId, teamId));
  return db.query.matches.findMany({
    where: splitId ? and(cond, eq(matches.splitId, splitId)) : cond,
    orderBy: [sql`${matches.scheduledAt} desc nulls last`],
    with: matchWith,
  });
}

/** Přepočítá skóre série podle nahraných her */
export async function recomputeMatch(matchId: string) {
  const m = await db.query.matches.findFirst({ where: eq(matches.id, matchId), with: { games: true } });
  if (!m) return;
  if (m.games.length === 0) return;
  const scoreA = m.games.filter((g) => g.winnerTeamId && g.winnerTeamId === m.teamAId).length;
  const scoreB = m.games.filter((g) => g.winnerTeamId && g.winnerTeamId === m.teamBId).length;
  const need = Math.ceil(m.bestOf / 2);
  const finished = scoreA >= need || scoreB >= need || scoreA + scoreB >= m.bestOf;
  await db
    .update(matches)
    .set({
      scoreA,
      scoreB,
      status: finished ? "COMPLETED" : "LIVE",
      winnerId: finished ? (scoreA > scoreB ? m.teamAId : scoreB > scoreA ? m.teamBId : null) : null,
    })
    .where(eq(matches.id, matchId));
}

// ---------- statistiky ----------
function splitFilter(splitId?: string | null) {
  return splitId ? sql`${matches.splitId} = ${splitId}` : sql`true`;
}

export type PlayerStatRow = {
  userId: string | null;
  riotName: string;
  username: string | null;
  displayName: string | null;
  discordId: string | null;
  avatar: string | null;
  teamId: string | null;
  teamTag: string | null;
  teamLogo: string | null;
  games: number;
  wins: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  gold: number;
  damage: number;
  vision: number;
  minutes: number;
  teamKills: number;
  champions: number;
  position: string | null;
};

export async function getPlayerStats(splitId?: string | null, userId?: string): Promise<PlayerStatRow[]> {
  const res = await db.execute(sql`
    with tk as (
      select game_id, team_id, side, sum(kills) as team_kills from ${playerGameStats} group by game_id, team_id, side
    )
    select
      p.user_id as "userId",
      max(p.riot_name) as "riotName",
      u.username, u.display_name as "displayName", u.discord_id as "discordId", u.avatar,
      (array_agg(p.team_id order by g.created_at desc))[1] as "teamId",
      count(*)::int as games,
      sum(case when p.win then 1 else 0 end)::int as wins,
      sum(p.kills)::int as kills, sum(p.deaths)::int as deaths, sum(p.assists)::int as assists,
      sum(p.cs)::int as cs, sum(p.gold)::int as gold, sum(p.damage)::int as damage,
      sum(p.vision_score)::int as vision,
      (sum(g.duration_sec) / 60.0)::float as minutes,
      sum(tk.team_kills)::int as "teamKills",
      count(distinct p.champion)::int as champions,
      mode() within group (order by p.position) as position
    from ${playerGameStats} p
    join ${games} g on g.id = p.game_id
    join ${matches} on ${matches.id} = g.match_id
    left join ${users} u on u.id = p.user_id
    left join tk on tk.game_id = p.game_id and tk.side = p.side
    where ${splitFilter(splitId)} ${userId ? sql`and p.user_id = ${userId}` : sql``}
    group by p.user_id, u.username, u.display_name, u.discord_id, u.avatar,
      case when p.user_id is null then lower(p.riot_name) else null end
    order by games desc
  `);
  const rows = res.rows as unknown as PlayerStatRow[];
  const teamIds = [...new Set(rows.map((r) => r.teamId).filter(Boolean))] as string[];
  const teamRows = teamIds.length ? await db.select().from(teams).where(inArray(teams.id, teamIds)) : [];
  const tmap = new Map(teamRows.map((t) => [t.id, t]));
  return rows.map((r) => ({
    ...r,
    teamTag: r.teamId ? (tmap.get(r.teamId)?.tag ?? null) : null,
    teamLogo: r.teamId ? (tmap.get(r.teamId)?.logoUrl ?? null) : null,
  }));
}

export type TeamStatRow = {
  teamId: string;
  name: string;
  tag: string;
  logoUrl: string | null;
  games: number;
  wins: number;
  kills: number;
  deaths: number;
  gold: number;
  damage: number;
  dragons: number;
  barons: number;
  towers: number;
  avgDuration: number;
};

export async function getTeamStats(splitId?: string | null): Promise<TeamStatRow[]> {
  const res = await db.execute(sql`
    with per_game as (
      select p.game_id, p.team_id, bool_or(p.win) as win,
        sum(p.kills) as kills, sum(p.deaths) as deaths, sum(p.gold) as gold, sum(p.damage) as damage,
        sum(p.dragon_kills) as dragons, sum(p.baron_kills) as barons, sum(p.turret_kills) as towers
      from ${playerGameStats} p where p.team_id is not null group by p.game_id, p.team_id
    )
    select t.id as "teamId", t.name, t.tag, t.logo_url as "logoUrl",
      count(*)::int as games,
      sum(case when pg.win then 1 else 0 end)::int as wins,
      sum(pg.kills)::int as kills, sum(pg.deaths)::int as deaths, sum(pg.gold)::int as gold,
      sum(pg.damage)::int as damage, sum(pg.dragons)::int as dragons, sum(pg.barons)::int as barons,
      sum(pg.towers)::int as towers, avg(g.duration_sec)::float as "avgDuration"
    from per_game pg
    join ${teams} t on t.id = pg.team_id
    join ${games} g on g.id = pg.game_id
    join ${matches} on ${matches.id} = g.match_id
    where ${splitFilter(splitId)}
    group by t.id
    order by wins desc, games desc
  `);
  return res.rows as unknown as TeamStatRow[];
}

export type ChampionStatRow = {
  champion: string;
  picks: number;
  wins: number;
  kills: number;
  deaths: number;
  assists: number;
  players: number;
};

export async function getChampionStats(
  splitId?: string | null,
  opts: { userId?: string; teamId?: string } = {},
): Promise<ChampionStatRow[]> {
  const res = await db.execute(sql`
    select p.champion, count(*)::int as picks, sum(case when p.win then 1 else 0 end)::int as wins,
      sum(p.kills)::int as kills, sum(p.deaths)::int as deaths, sum(p.assists)::int as assists,
      count(distinct coalesce(p.user_id, p.riot_name))::int as players
    from ${playerGameStats} p
    join ${games} g on g.id = p.game_id
    join ${matches} on ${matches.id} = g.match_id
    where ${splitFilter(splitId)}
      ${opts.userId ? sql`and p.user_id = ${opts.userId}` : sql``}
      ${opts.teamId ? sql`and p.team_id = ${opts.teamId}` : sql``}
    group by p.champion
    order by picks desc, wins desc
  `);
  return res.rows as unknown as ChampionStatRow[];
}

export async function getTotalGames(splitId?: string | null) {
  const res = await db.execute(sql`
    select count(*)::int as n from ${games} g join ${matches} on ${matches.id} = g.match_id where ${splitFilter(splitId)}
  `);
  return (res.rows[0] as { n: number }).n;
}

export async function getPlayerHistory(userId: string, limit = 30) {
  return db.query.playerGameStats.findMany({
    where: eq(playerGameStats.userId, userId),
    with: {
      team: true,
      game: { with: { match: { with: { teamA: true, teamB: true, split: true } } } },
    },
    orderBy: [desc(playerGameStats.id)],
    limit: 200,
  }).then((rows) =>
    rows
      .sort((a, b) => +new Date(b.game.createdAt) - +new Date(a.game.createdAt))
      .slice(0, limit),
  );
}
