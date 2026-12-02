"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { lolAccounts, users, type Position } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { addLolAccountFor } from "@/lib/teamUtils";
import type { ActionState } from "@/components/ActionForm";
import { optStr, run, str } from "./helpers";
import { POSITIONS } from "@/lib/format";

async function me() {
  const u = await getCurrentUser();
  if (!u) throw new Error("Nejsi přihlášený.");
  return u;
}

export async function updateProfile(_: ActionState, fd: FormData) {
  return run(async () => {
    const u = await me();
    const mainRole = optStr(fd, "mainRole");
    await db
      .update(users)
      .set({
        displayName: optStr(fd, "displayName")?.slice(0, 40) ?? null,
        bio: optStr(fd, "bio")?.slice(0, 500) ?? null,
        mainRole: mainRole && (POSITIONS as readonly string[]).includes(mainRole) ? (mainRole as Position) : null,
      })
      .where(eq(users.id, u.id));
    revalidatePath("/profil");
    return "Profil uložen.";
  });
}

export async function addLolAccount(_: ActionState, fd: FormData) {
  return run(async () => {
    const u = await me();
    await addLolAccountFor(u.id, str(fd, "riotId"), str(fd, "server"));
    revalidatePath("/profil");
    return "Účet přidán.";
  });
}

export async function removeLolAccount(_: ActionState, fd: FormData) {
  return run(async () => {
    const u = await me();
    await db.delete(lolAccounts).where(and(eq(lolAccounts.id, str(fd, "id")), eq(lolAccounts.userId, u.id)));
    revalidatePath("/profil");
    return "Účet odebrán.";
  });
}

export async function setMainLolAccount(_: ActionState, fd: FormData) {
  return run(async () => {
    const u = await me();
    await db.update(lolAccounts).set({ isMain: false }).where(eq(lolAccounts.userId, u.id));
    await db.update(lolAccounts).set({ isMain: true }).where(and(eq(lolAccounts.id, str(fd, "id")), eq(lolAccounts.userId, u.id)));
    revalidatePath("/profil");
    return "Hlavní účet nastaven.";
  });
}
