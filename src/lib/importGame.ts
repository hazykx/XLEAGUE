import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { games, lolAccounts, matches, playerGameStats, splitRegistrations, teamMembers } from "@/db/schema";
import { parseRofl, riotIdKey } from "@/lib/rofl";
import { recomputeMatch } from "@/lib/queries";
import { saveUpload } from "@/lib/uploads";

export async function importGameFromRofl(opts: {
  matchId: string;
  buf: Buffer;
  fileName: string;
  gameNumber?: number | null;
  blueTeam: "auto" | "A" | "B";
  keepFile?: boolean;
}) {
  const match = await db.query.matches.findFirst({ where: eq(matches.id, opts.matchId), with: { games: true } });
  if (!match) throw new Error("Zápas nenalezen.");
  if (!match.teamAId || !match.teamBId) throw new Error("Zápas nemá přiřazené oba týmy.");
  const teamAId = match.teamAId;
  const teamBId = match.teamBId;
  const parsed = parseRofl(opts.buf);
  if (parsed.players.length < 2) throw new Error("Replay neobsahuje dost hráčů.");

  const gameNumber = opts.gameNumber ?? match.games.length + 1;
  if (match.games.some((g) => g.gameNumber === gameNumber)) throw new Error(`Hra č. ${gameNumber} už je nahraná. Nejdřív ji smaž.`);

  // párování hráčů podle Riot ID
  const keys = parsed.players.map((p) => riotIdKey(p.riotName, p.riotTag));
  const accs = await db.select().from(lolAccounts).where(inArray(lolAccounts.riotIdKey, keys));
  const accMap = new Map(accs.map((a) => [a.riotIdKey, a.userId]));

  // příslušnost k týmům: soupiska splitu, pak aktuální členové
  const userTeam = new Map<string, string>();
  const regs = await db.query.splitRegistrations.findMany({
    where: and(eq(splitRegistrations.splitId, match.splitId), inArray(splitRegistrations.teamId, [teamAId, teamBId])),
    with: { roster: true },
  });
  for (const r of regs) for (const e of r.roster) userTeam.set(e.userId, r.teamId);
  const memberRows = await db.select().from(teamMembers).where(inArray(teamMembers.teamId, [teamAId, teamBId]));
  for (const m of memberRows) if (!userTeam.has(m.userId)) userTeam.set(m.userId, m.teamId);

  let blueTeamId: string;
  if (opts.blueTeam === "A") blueTeamId = teamAId;
  else if (opts.blueTeam === "B") blueTeamId = teamBId;
  else {
    let score = 0; // >0 => tým A na modré
    parsed.players.forEach((p, i) => {
      const uid = accMap.get(keys[i]);
      const t = uid ? userTeam.get(uid) : undefined;
      if (!t) return;
      const blue = p.side === "BLUE";
      if (t === teamAId) score += blue ? 1 : -1;
      if (t === teamBId) score += blue ? -1 : 1;
    });
    if (score === 0)
      throw new Error(
        "Nepodařilo se automaticky určit, který tým hrál na modré straně (hráči nemají v profilech odpovídající Riot ID). Vyber stranu ručně.",
      );
    blueTeamId = score > 0 ? teamAId : teamBId;
  }
  const redTeamId = blueTeamId === teamAId ? teamBId : teamAId;
  const winnerTeamId = parsed.winningSide === "BLUE" ? blueTeamId : parsed.winningSide === "RED" ? redTeamId : null;

  let roflPath: string | null = null;
  if (opts.keepFile) roflPath = (await saveUpload("replays", `${match.id}-g${gameNumber}-${opts.fileName}`, opts.buf)).relPath;

  const [game] = await db
    .insert(games)
    .values({
      matchId: match.id,
      gameNumber,
      blueTeamId,
      redTeamId,
      winnerTeamId,
      winningSide: parsed.winningSide,
      durationSec: parsed.durationSec,
      patch: parsed.patch,
      roflFileName: opts.fileName,
      roflPath,
      rawStats: parsed.raw,
    })
    .returning();

  await db.insert(playerGameStats).values(
    parsed.players.map((p, i) => ({
      gameId: game.id,
      userId: accMap.get(keys[i]) ?? null,
      teamId: p.side === "BLUE" ? blueTeamId : redTeamId,
      ...p,
    })),
  );
  await recomputeMatch(match.id);
  return { gameNumber, players: parsed.players.length, unmatched: parsed.players.filter((_, i) => !accMap.get(keys[i])).length };
}
