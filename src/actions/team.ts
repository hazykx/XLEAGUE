"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  splitRegistrations,
  splitRosterEntries,
  splits,
  teamInvites,
  teamMembers,
  teams,
  type Position,
  type TeamRole,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { deleteUpload } from "@/lib/uploads";
import { processLogo, validateTeam } from "@/lib/teamUtils";
import type { ActionState } from "@/components/ActionForm";
import { optStr, run, str } from "./helpers";
import { POSITIONS } from "@/lib/format";

async function me() {
  const u = await getCurrentUser();
  if (!u) throw new Error("Nejsi přihlášený.");
  return u;
}

async function myMembership(userId: string) {
  return db.query.teamMembers.findFirst({ where: eq(teamMembers.userId, userId), with: { team: true } });
}

async function requireCaptain() {
  const u = await me();
  const m = await myMembership(u.id);
  if (!m) throw new Error("Nejsi v žádném týmu.");
  if (m.role !== "CAPTAIN") throw new Error("Tuto akci může provést jen kapitán.");
  return { user: u, membership: m, team: m.team };
}

export async function createTeam(_: ActionState, fd: FormData) {
  return run(async () => {
    const u = await me();
    if (await myMembership(u.id)) throw new Error("Už jsi členem týmu. Nejdřív z něj odejdi.");
    const name = str(fd, "name");
    const tag = str(fd, "tag").toUpperCase();
    validateTeam(name, tag);
    const logoUrl = await processLogo(fd.get("logo"), tag);
    const [team] = await db
      .insert(teams)
      .values({ name, tag, logoUrl, description: optStr(fd, "description")?.slice(0, 500) })
      .returning();
    await db.insert(teamMembers).values({ teamId: team.id, userId: u.id, role: "CAPTAIN", position: u.mainRole });
    await db
      .update(teamInvites)
      .set({ status: "CANCELLED" })
      .where(and(eq(teamInvites.userId, u.id), eq(teamInvites.status, "PENDING")));
    revalidatePath("/muj-tym");
    revalidatePath("/tymy");
    return "Tým založen!";
  });
}

export async function updateTeam(_: ActionState, fd: FormData) {
  return run(async () => {
    const { team } = await requireCaptain();
    const name = str(fd, "name");
    const tag = str(fd, "tag").toUpperCase();
    validateTeam(name, tag);
    const logoUrl = await processLogo(fd.get("logo"), tag);
    if (logoUrl) await deleteUpload(team.logoUrl);
    await db
      .update(teams)
      .set({ name, tag, description: optStr(fd, "description")?.slice(0, 500), ...(logoUrl ? { logoUrl } : {}) })
      .where(eq(teams.id, team.id));
    revalidatePath("/muj-tym");
    return "Tým upraven.";
  });
}

export async function invitePlayer(_: ActionState, fd: FormData) {
  return run(async () => {
    const { user, team } = await requireCaptain();
    const userId = str(fd, "userId");
    if (userId === user.id) throw new Error("Nemůžeš pozvat sám sebe.");
    if (await myMembership(userId)) throw new Error("Hráč už je v jiném týmu.");
    const existing = await db.query.teamInvites.findFirst({
      where: and(eq(teamInvites.teamId, team.id), eq(teamInvites.userId, userId), eq(teamInvites.status, "PENDING")),
    });
    if (existing) throw new Error("Pozvánka už byla odeslána.");
    await db.insert(teamInvites).values({ teamId: team.id, userId, invitedById: user.id });
    revalidatePath("/muj-tym");
    return "Pozvánka odeslána.";
  });
}

export async function cancelInvite(_: ActionState, fd: FormData) {
  return run(async () => {
    const { team } = await requireCaptain();
    await db
      .update(teamInvites)
      .set({ status: "CANCELLED" })
      .where(and(eq(teamInvites.id, str(fd, "id")), eq(teamInvites.teamId, team.id)));
    revalidatePath("/muj-tym");
    return "Pozvánka zrušena.";
  });
}

export async function respondInvite(_: ActionState, fd: FormData) {
  return run(async () => {
    const u = await me();
    const inv = await db.query.teamInvites.findFirst({
      where: and(eq(teamInvites.id, str(fd, "id")), eq(teamInvites.userId, u.id), eq(teamInvites.status, "PENDING")),
      with: { team: true },
    });
    if (!inv) throw new Error("Pozvánka neexistuje.");
    if (str(fd, "accept") === "1") {
      if (await myMembership(u.id)) throw new Error("Už jsi v týmu. Nejdřív z něj odejdi.");
      if (inv.team.disbanded) throw new Error("Tým byl rozpuštěn.");
      await db.insert(teamMembers).values({ teamId: inv.teamId, userId: u.id, role: "PLAYER", position: u.mainRole });
      await db.update(teamInvites).set({ status: "ACCEPTED" }).where(eq(teamInvites.id, inv.id));
      await db
        .update(teamInvites)
        .set({ status: "CANCELLED" })
        .where(and(eq(teamInvites.userId, u.id), eq(teamInvites.status, "PENDING")));
    } else {
      await db.update(teamInvites).set({ status: "DECLINED" }).where(eq(teamInvites.id, inv.id));
    }
    revalidatePath("/", "layout");
    return str(fd, "accept") === "1" ? `Vítej v týmu ${inv.team.name}!` : "Pozvánka odmítnuta.";
  });
}

export async function updateMember(_: ActionState, fd: FormData) {
  return run(async () => {
    const { team, user } = await requireCaptain();
    const memberId = str(fd, "memberId");
    const role = str(fd, "role") as TeamRole;
    const position = optStr(fd, "position");
    const target = await db.query.teamMembers.findFirst({
      where: and(eq(teamMembers.id, memberId), eq(teamMembers.teamId, team.id)),
    });
    if (!target) throw new Error("Člen nenalezen.");
    const pos = position && (POSITIONS as readonly string[]).includes(position) ? (position as Position) : null;
    if (role === "CAPTAIN" && target.userId !== user.id) {
      // předání kapitánství
      await db.update(teamMembers).set({ role: "PLAYER" }).where(and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, user.id)));
      await db.update(teamMembers).set({ role: "CAPTAIN", position: pos }).where(eq(teamMembers.id, memberId));
    } else if (target.userId === user.id) {
      await db.update(teamMembers).set({ position: pos }).where(eq(teamMembers.id, memberId));
    } else {
      await db
        .update(teamMembers)
        .set({ role: role === "SUBSTITUTE" ? "SUBSTITUTE" : "PLAYER", position: pos })
        .where(eq(teamMembers.id, memberId));
    }
    revalidatePath("/muj-tym");
    return "Uloženo.";
  });
}

export async function kickMember(_: ActionState, fd: FormData) {
  return run(async () => {
    const { team, user } = await requireCaptain();
    const target = await db.query.teamMembers.findFirst({
      where: and(eq(teamMembers.id, str(fd, "memberId")), eq(teamMembers.teamId, team.id)),
    });
    if (!target) throw new Error("Člen nenalezen.");
    if (target.userId === user.id) throw new Error("Kapitán nemůže vyhodit sám sebe.");
    await db.delete(teamMembers).where(eq(teamMembers.id, target.id));
    revalidatePath("/muj-tym");
    return "Hráč odebrán z týmu.";
  });
}

export async function leaveTeam(_: ActionState) {
  return run(async () => {
    const u = await me();
    const m = await myMembership(u.id);
    if (!m) throw new Error("Nejsi v týmu.");
    const others = await db.select().from(teamMembers).where(eq(teamMembers.teamId, m.teamId));
    if (m.role === "CAPTAIN" && others.length > 1)
      throw new Error("Jako kapitán musíš nejdřív předat kapitánství jinému hráči (nebo tým rozpustit).");
    await db.delete(teamMembers).where(eq(teamMembers.id, m.id));
    if (others.length === 1) await db.update(teams).set({ disbanded: true }).where(eq(teams.id, m.teamId));
    revalidatePath("/", "layout");
    return "Opustil jsi tým.";
  });
}

export async function disbandTeam(_: ActionState) {
  return run(async () => {
    const { team } = await requireCaptain();
    await db.delete(teamMembers).where(eq(teamMembers.teamId, team.id));
    await db.update(teamInvites).set({ status: "CANCELLED" }).where(and(eq(teamInvites.teamId, team.id), eq(teamInvites.status, "PENDING")));
    // data z odehraných zápasů zůstávají, tým se jen označí jako rozpuštěný
    await db.update(teams).set({ disbanded: true }).where(eq(teams.id, team.id));
    revalidatePath("/", "layout");
    return "Tým rozpuštěn.";
  });
}

export async function registerForSplit(_: ActionState, fd: FormData) {
  return run(async () => {
    const { team } = await requireCaptain();
    const split = await db.query.splits.findFirst({ where: eq(splits.id, str(fd, "splitId")) });
    if (!split || split.status !== "REGISTRATION") throw new Error("Registrace do tohoto splitu není otevřená.");
    if (split.registrationDeadline && new Date() > split.registrationDeadline) throw new Error("Termín registrace vypršel.");
    const ids = fd.getAll("players").map(String);
    if (ids.length < split.minRoster) throw new Error(`Soupiska musí mít alespoň ${split.minRoster} hráčů.`);
    if (ids.length > split.maxRoster) throw new Error(`Soupiska může mít maximálně ${split.maxRoster} hráčů.`);
    const members = await db.select().from(teamMembers).where(and(eq(teamMembers.teamId, team.id), inArray(teamMembers.userId, ids)));
    if (members.length !== ids.length) throw new Error("Na soupisce může být jen člen týmu.");

    const existing = await db.query.splitRegistrations.findFirst({
      where: and(eq(splitRegistrations.splitId, split.id), eq(splitRegistrations.teamId, team.id)),
    });
    let regId = existing?.id;
    if (existing) {
      if (existing.status === "APPROVED") throw new Error("Registrace už byla schválena – změny soupisky řeší admin.");
      await db.update(splitRegistrations).set({ status: "PENDING" }).where(eq(splitRegistrations.id, existing.id));
      await db.delete(splitRosterEntries).where(eq(splitRosterEntries.registrationId, existing.id));
    } else {
      const [r] = await db.insert(splitRegistrations).values({ splitId: split.id, teamId: team.id }).returning();
      regId = r.id;
    }
    await db.insert(splitRosterEntries).values(
      members.map((m) => ({ registrationId: regId!, userId: m.userId, role: m.role, position: m.position })),
    );
    revalidatePath("/", "layout");
    return "Tým je přihlášen! Registrace čeká na schválení adminem.";
  });
}

export async function withdrawRegistration(_: ActionState, fd: FormData) {
  return run(async () => {
    const { team } = await requireCaptain();
    const reg = await db.query.splitRegistrations.findFirst({
      where: and(eq(splitRegistrations.id, str(fd, "id")), eq(splitRegistrations.teamId, team.id)),
      with: { split: true },
    });
    if (!reg) throw new Error("Registrace nenalezena.");
    if (reg.split.status !== "REGISTRATION") throw new Error("Split už začal, odhlášení řeší admin.");
    await db.delete(splitRegistrations).where(eq(splitRegistrations.id, reg.id));
    revalidatePath("/", "layout");
    return "Tým odhlášen ze splitu.";
  });
}
