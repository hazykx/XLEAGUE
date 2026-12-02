"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  games,
  groups,
  groupTeams,
  lolAccounts,
  matches,
  playerGameStats,
  settings,
  splitRegistrations,
  splitRosterEntries,
  splits,
  teamMembers,
  teams,
  users,
  type MatchStatus,
  type SplitStatus,
  type TeamRole,
} from "@/db/schema";
import { assertAdmin } from "@/lib/auth";
import { riotIdKey } from "@/lib/rofl";
import { importGameFromRofl } from "@/lib/importGame";
import { recomputeMatch, DEFAULT_SETTINGS } from "@/lib/queries";
import { deleteUpload, saveUpload } from "@/lib/uploads";
import { fromLocalInput } from "@/lib/format";
import type { ActionState } from "@/components/ActionForm";
import { int, optInt, optStr, run, str } from "./helpers";
import { addLolAccountFor, processLogo, validateTeam } from "@/lib/teamUtils";

const revalidateAll = () => revalidatePath("/", "layout");

// ---------- nastavení ----------
export async function saveSettings(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      const value = str(fd, key);
      await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
    }
    revalidateAll();
    return "Nastavení uloženo.";
  });
}

// ---------- splity ----------
function splitValues(fd: FormData) {
  const name = str(fd, "name");
  if (!name) throw new Error("Zadej název splitu.");
  const number = int(fd, "number", 1);
  if (number < 1 || number > 3) throw new Error("Číslo splitu musí být 1–3.");
  return {
    name,
    year: int(fd, "year", new Date().getFullYear()),
    number,
    status: (str(fd, "status") || "DRAFT") as SplitStatus,
    description: optStr(fd, "description"),
    startDate: fromLocalInput(str(fd, "startDate")),
    endDate: fromLocalInput(str(fd, "endDate")),
    registrationDeadline: fromLocalInput(str(fd, "registrationDeadline")),
    pointsWin: int(fd, "pointsWin", 3),
    pointsLoss: int(fd, "pointsLoss", 0),
    minRoster: int(fd, "minRoster", 5),
    maxRoster: int(fd, "maxRoster", 8),
  };
}

export async function createSplit(_: ActionState, fd: FormData) {
  let id = "";
  const res = await run(async () => {
    await assertAdmin();
    const [s] = await db.insert(splits).values(splitValues(fd)).returning();
    id = s.id;
  });
  if (id) redirect(`/admin/splity/${id}`);
  return res;
}

export async function updateSplit(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    await db.update(splits).set(splitValues(fd)).where(eq(splits.id, str(fd, "id")));
    revalidateAll();
    return "Split uložen.";
  });
}

export async function deleteSplit(_: ActionState, fd: FormData) {
  const res = await run(async () => {
    await assertAdmin();
    if (str(fd, "confirm") !== "SMAZAT") throw new Error('Pro potvrzení napiš SMAZAT.');
    await db.delete(splits).where(eq(splits.id, str(fd, "id")));
  });
  if (res?.ok) redirect("/admin/splity");
  return res;
}

export async function setRegistrationStatus(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const status = str(fd, "status");
    if (status === "DELETE") {
      await db.delete(splitRegistrations).where(eq(splitRegistrations.id, str(fd, "id")));
    } else {
      await db
        .update(splitRegistrations)
        .set({ status: status as "APPROVED" | "REJECTED" | "PENDING" })
        .where(eq(splitRegistrations.id, str(fd, "id")));
    }
    revalidateAll();
    return "Uloženo.";
  });
}

export async function adminRegisterTeam(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const splitId = str(fd, "splitId");
    const teamId = str(fd, "teamId");
    if (!teamId) throw new Error("Vyber tým.");
    const [reg] = await db
      .insert(splitRegistrations)
      .values({ splitId, teamId, status: "APPROVED" })
      .onConflictDoUpdate({ target: [splitRegistrations.splitId, splitRegistrations.teamId], set: { status: "APPROVED" } })
      .returning();
    const members = await db.select().from(teamMembers).where(eq(teamMembers.teamId, teamId));
    await db.delete(splitRosterEntries).where(eq(splitRosterEntries.registrationId, reg.id));
    if (members.length)
      await db
        .insert(splitRosterEntries)
        .values(members.map((m) => ({ registrationId: reg.id, userId: m.userId, role: m.role, position: m.position })));
    revalidateAll();
    return "Tým přidán do splitu.";
  });
}

export async function syncRoster(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const reg = await db.query.splitRegistrations.findFirst({ where: eq(splitRegistrations.id, str(fd, "id")) });
    if (!reg) throw new Error("Registrace nenalezena.");
    const members = await db.select().from(teamMembers).where(eq(teamMembers.teamId, reg.teamId));
    await db.delete(splitRosterEntries).where(eq(splitRosterEntries.registrationId, reg.id));
    if (members.length)
      await db
        .insert(splitRosterEntries)
        .values(members.map((m) => ({ registrationId: reg.id, userId: m.userId, role: m.role, position: m.position })));
    revalidateAll();
    return "Soupiska aktualizována podle aktuálních členů týmu.";
  });
}

// ---------- skupiny ----------
export async function createGroup(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const name = str(fd, "name");
    if (!name) throw new Error("Zadej název skupiny.");
    await db.insert(groups).values({ splitId: str(fd, "splitId"), name, order: int(fd, "order", 0) });
    revalidateAll();
    return "Skupina vytvořena.";
  });
}

export async function deleteGroup(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    await db.delete(groups).where(eq(groups.id, str(fd, "id")));
    revalidateAll();
    return "Skupina smazána.";
  });
}

export async function addTeamToGroup(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const teamId = str(fd, "teamId");
    if (!teamId) throw new Error("Vyber tým.");
    await db.insert(groupTeams).values({ groupId: str(fd, "groupId"), teamId }).onConflictDoNothing();
    revalidateAll();
    return "Tým přidán.";
  });
}

export async function removeTeamFromGroup(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    await db.delete(groupTeams).where(eq(groupTeams.id, str(fd, "id")));
    revalidateAll();
    return "Tým odebrán.";
  });
}

/** Rozlosuje každý s každým (circle method) pro skupinu */
export async function generateRoundRobin(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const groupId = str(fd, "groupId");
    const group = await db.query.groups.findFirst({ where: eq(groups.id, groupId), with: { teams: true } });
    if (!group) throw new Error("Skupina nenalezena.");
    const teamIds = group.teams.map((t) => t.teamId);
    if (teamIds.length < 2) throw new Error("Skupina musí mít alespoň 2 týmy.");
    const bestOf = int(fd, "bestOf", 1);
    const doubleRound = str(fd, "double") === "1";
    const start = fromLocalInput(str(fd, "start"));
    const intervalDays = int(fd, "intervalDays", 7);
    const stage = str(fd, "stage") || "Základní část";

    const list: (string | null)[] = [...teamIds];
    if (list.length % 2 === 1) list.push(null);
    const n = list.length;
    const rounds: [string, string][][] = [];
    const arr = [...list];
    for (let r = 0; r < n - 1; r++) {
      const pairs: [string, string][] = [];
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i];
        const b = arr[n - 1 - i];
        if (a && b) pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
      }
      rounds.push(pairs);
      arr.splice(1, 0, arr.pop()!);
    }
    const all = doubleRound ? [...rounds, ...rounds.map((r) => r.map(([a, b]) => [b, a] as [string, string]))] : rounds;
    const values = all.flatMap((pairs, ri) =>
      pairs.map(([a, b]) => ({
        splitId: group.splitId,
        groupId,
        stage,
        round: ri + 1,
        teamAId: a,
        teamBId: b,
        bestOf,
        scheduledAt: start ? new Date(start.getTime() + ri * intervalDays * 86400000) : null,
      })),
    );
    await db.insert(matches).values(values);
    revalidateAll();
    return `Vytvořeno ${values.length} zápasů v ${all.length} kolech.`;
  });
}

// ---------- zápasy ----------
function matchValues(fd: FormData) {
  return {
    groupId: optStr(fd, "groupId"),
    stage: str(fd, "stage") || "Základní část",
    round: optInt(fd, "round"),
    teamAId: optStr(fd, "teamAId"),
    teamBId: optStr(fd, "teamBId"),
    bestOf: int(fd, "bestOf", 1),
    scheduledAt: fromLocalInput(str(fd, "scheduledAt")),
    vodUrl: optStr(fd, "vodUrl"),
    note: optStr(fd, "note"),
  };
}

export async function createMatch(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const v = matchValues(fd);
    if (v.teamAId && v.teamAId === v.teamBId) throw new Error("Tým nemůže hrát sám proti sobě.");
    await db.insert(matches).values({ ...v, splitId: str(fd, "splitId") });
    revalidateAll();
    return "Zápas vytvořen.";
  });
}

export async function updateMatch(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const v = matchValues(fd);
    if (v.teamAId && v.teamAId === v.teamBId) throw new Error("Tým nemůže hrát sám proti sobě.");
    await db
      .update(matches)
      .set({ ...v, status: (str(fd, "status") || "SCHEDULED") as MatchStatus })
      .where(eq(matches.id, str(fd, "id")));
    revalidateAll();
    return "Zápas uložen.";
  });
}

export async function setMatchResult(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const m = await db.query.matches.findFirst({ where: eq(matches.id, str(fd, "id")) });
    if (!m) throw new Error("Zápas nenalezen.");
    const scoreA = int(fd, "scoreA");
    const scoreB = int(fd, "scoreB");
    if (scoreA === scoreB) throw new Error("Výsledek nemůže být remíza.");
    await db
      .update(matches)
      .set({
        scoreA,
        scoreB,
        forfeit: str(fd, "forfeit") === "1",
        status: "COMPLETED",
        winnerId: scoreA > scoreB ? m.teamAId : m.teamBId,
      })
      .where(eq(matches.id, m.id));
    revalidateAll();
    return "Výsledek uložen.";
  });
}

export async function resetMatchResult(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    await db
      .update(matches)
      .set({ scoreA: 0, scoreB: 0, winnerId: null, status: "SCHEDULED", forfeit: false })
      .where(eq(matches.id, str(fd, "id")));
    revalidateAll();
    return "Výsledek vynulován.";
  });
}

export async function deleteMatch(_: ActionState, fd: FormData) {
  const res = await run(async () => {
    await assertAdmin();
    const m = await db.query.matches.findFirst({ where: eq(matches.id, str(fd, "id")), with: { games: true } });
    for (const g of m?.games ?? []) if (g.roflPath) await deleteUpload(`/api/files/${g.roflPath}`);
    await db.delete(matches).where(eq(matches.id, str(fd, "id")));
  });
  if (res?.ok) redirect(`/admin/splity/${str(fd, "splitId")}`);
  return res;
}

// ---------- hry / ROFL ----------
export async function uploadRofl(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const file = fd.get("rofl");
    if (!file || typeof file === "string" || file.size === 0) throw new Error("Vyber soubor .rofl.");
    if (!file.name.toLowerCase().endsWith(".rofl")) throw new Error("Soubor musí mít příponu .rofl.");
    const buf = Buffer.from(await file.arrayBuffer());
    const choice = str(fd, "blueTeam");
    const res = await importGameFromRofl({
      matchId: str(fd, "matchId"),
      buf,
      fileName: file.name,
      gameNumber: optInt(fd, "gameNumber"),
      blueTeam: choice === "A" || choice === "B" ? choice : "auto",
      keepFile: str(fd, "keepFile") === "1",
    });
    revalidateAll();
    return `Hra ${res.gameNumber} nahrána (${res.players} hráčů${res.unmatched ? `, ${res.unmatched} nespárovaných – přiřaď je níže` : ""}).`;
  });
}

export async function deleteGame(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const g = await db.query.games.findFirst({ where: eq(games.id, str(fd, "id")) });
    if (!g) throw new Error("Hra nenalezena.");
    if (g.roflPath) await deleteUpload(`/api/files/${g.roflPath}`);
    await db.delete(games).where(eq(games.id, g.id));
    const rest = await db.select().from(games).where(eq(games.matchId, g.matchId));
    if (rest.length === 0)
      await db.update(matches).set({ scoreA: 0, scoreB: 0, winnerId: null, status: "SCHEDULED" }).where(eq(matches.id, g.matchId));
    else await recomputeMatch(g.matchId);
    revalidateAll();
    return "Hra smazána.";
  });
}

export async function swapGameSides(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const g = await db.query.games.findFirst({ where: eq(games.id, str(fd, "id")) });
    if (!g) throw new Error("Hra nenalezena.");
    const blue = g.redTeamId;
    const red = g.blueTeamId;
    await db
      .update(games)
      .set({
        blueTeamId: blue,
        redTeamId: red,
        winnerTeamId: g.winningSide === "BLUE" ? blue : g.winningSide === "RED" ? red : null,
      })
      .where(eq(games.id, g.id));
    await db.update(playerGameStats).set({ teamId: blue }).where(and(eq(playerGameStats.gameId, g.id), eq(playerGameStats.side, "BLUE")));
    await db.update(playerGameStats).set({ teamId: red }).where(and(eq(playerGameStats.gameId, g.id), eq(playerGameStats.side, "RED")));
    await recomputeMatch(g.matchId);
    revalidateAll();
    return "Strany prohozeny.";
  });
}

export async function linkPlayerStat(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const stat = await db.query.playerGameStats.findFirst({ where: eq(playerGameStats.id, str(fd, "statId")) });
    if (!stat) throw new Error("Záznam nenalezen.");
    const userId = optStr(fd, "userId");
    await db.update(playerGameStats).set({ userId }).where(eq(playerGameStats.id, stat.id));
    // zapamatovat si účet pro příští importy
    if (userId && str(fd, "remember") === "1" && stat.riotTag) {
      const key = riotIdKey(stat.riotName, stat.riotTag);
      const exists = await db.query.lolAccounts.findFirst({ where: eq(lolAccounts.riotIdKey, key) });
      if (!exists) {
        const count = (await db.select().from(lolAccounts).where(eq(lolAccounts.userId, userId))).length;
        await db
          .insert(lolAccounts)
          .values({ userId, gameName: stat.riotName, tagLine: stat.riotTag, riotIdKey: key, isMain: count === 0 });
      }
      // doplnit i ostatní nespárované záznamy se stejným Riot ID
      const others = await db.select().from(playerGameStats).where(eq(playerGameStats.riotName, stat.riotName));
      for (const o of others)
        if (!o.userId && (o.riotTag ?? "") === (stat.riotTag ?? ""))
          await db.update(playerGameStats).set({ userId }).where(eq(playerGameStats.id, o.id));
    }
    revalidateAll();
    return "Hráč přiřazen.";
  });
}

// ---------- týmy ----------
export async function adminCreateTeam(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const name = str(fd, "name");
    const tag = str(fd, "tag").toUpperCase();
    validateTeam(name, tag);
    const logoUrl = await processLogo(fd.get("logo"), tag);
    await db.insert(teams).values({ name, tag, logoUrl });
    revalidateAll();
    return "Tým vytvořen.";
  });
}

export async function adminUpdateTeam(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const team = await db.query.teams.findFirst({ where: eq(teams.id, str(fd, "id")) });
    if (!team) throw new Error("Tým nenalezen.");
    const name = str(fd, "name");
    const tag = str(fd, "tag").toUpperCase();
    validateTeam(name, tag);
    const logoUrl = await processLogo(fd.get("logo"), tag);
    if (logoUrl) await deleteUpload(team.logoUrl);
    const removeLogo = str(fd, "removeLogo") === "1";
    if (removeLogo) await deleteUpload(team.logoUrl);
    await db
      .update(teams)
      .set({
        name,
        tag,
        description: optStr(fd, "description"),
        disbanded: str(fd, "disbanded") === "1",
        ...(logoUrl ? { logoUrl } : removeLogo ? { logoUrl: null } : {}),
      })
      .where(eq(teams.id, team.id));
    revalidateAll();
    return "Tým uložen.";
  });
}

export async function adminAddMember(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const userId = str(fd, "userId");
    if (!userId) throw new Error("Vyber hráče.");
    const existing = await db.query.teamMembers.findFirst({ where: eq(teamMembers.userId, userId), with: { team: true } });
    if (existing) throw new Error(`Hráč už je v týmu ${existing.team.name}.`);
    await db.insert(teamMembers).values({ teamId: str(fd, "teamId"), userId, role: (str(fd, "role") || "PLAYER") as TeamRole });
    revalidateAll();
    return "Hráč přidán.";
  });
}

export async function adminUpdateMember(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    const role = str(fd, "role") as TeamRole;
    const member = await db.query.teamMembers.findFirst({ where: eq(teamMembers.id, str(fd, "memberId")) });
    if (!member) throw new Error("Člen nenalezen.");
    if (role === "CAPTAIN")
      await db.update(teamMembers).set({ role: "PLAYER" }).where(and(eq(teamMembers.teamId, member.teamId), eq(teamMembers.role, "CAPTAIN")));
    await db.update(teamMembers).set({ role }).where(eq(teamMembers.id, member.id));
    revalidateAll();
    return "Uloženo.";
  });
}

export async function adminRemoveMember(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    await db.delete(teamMembers).where(eq(teamMembers.id, str(fd, "memberId")));
    revalidateAll();
    return "Hráč odebrán.";
  });
}

export async function adminDeleteTeam(_: ActionState, fd: FormData) {
  const res = await run(async () => {
    await assertAdmin();
    if (str(fd, "confirm") !== "SMAZAT") throw new Error("Pro potvrzení napiš SMAZAT.");
    const team = await db.query.teams.findFirst({ where: eq(teams.id, str(fd, "id")) });
    await deleteUpload(team?.logoUrl);
    await db.delete(teams).where(eq(teams.id, str(fd, "id")));
  });
  if (res?.ok) redirect("/admin/tymy");
  return res;
}

// ---------- uživatelé ----------
export async function setUserRole(_: ActionState, fd: FormData) {
  return run(async () => {
    const me = await assertAdmin();
    const id = str(fd, "id");
    if (id === me.id) throw new Error("Nemůžeš měnit roli sám sobě.");
    await db.update(users).set({ role: str(fd, "role") === "ADMIN" ? "ADMIN" : "USER" }).where(eq(users.id, id));
    revalidateAll();
    return "Role změněna.";
  });
}

export async function adminAddLolAccount(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    await addLolAccountFor(str(fd, "userId"), str(fd, "riotId"), str(fd, "server"));
    revalidateAll();
    return "Účet přidán.";
  });
}

export async function adminRemoveLolAccount(_: ActionState, fd: FormData) {
  return run(async () => {
    await assertAdmin();
    await db.delete(lolAccounts).where(eq(lolAccounts.id, str(fd, "id")));
    revalidateAll();
    return "Účet odebrán.";
  });
}
