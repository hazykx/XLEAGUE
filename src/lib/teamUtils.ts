import { eq } from "drizzle-orm";
import { db } from "@/db";
import { lolAccounts } from "@/db/schema";
import { riotIdKey } from "@/lib/rofl";
import { IMAGE_TYPES, saveUpload } from "@/lib/uploads";

export function validateTeam(name: string, tag: string) {
  if (name.length < 3 || name.length > 32) throw new Error("Název týmu musí mít 3–32 znaků.");
  if (!/^[A-Z0-9]{3}$/.test(tag)) throw new Error("Zkratka musí mít přesně 3 znaky (A–Z, 0–9).");
}

export async function processLogo(file: FormDataEntryValue | null, teamTag: string) {
  if (!file || typeof file === "string" || file.size === 0) return null;
  const ext = IMAGE_TYPES[file.type];
  if (!ext) throw new Error("Logo musí být obrázek PNG, JPG, WEBP, GIF nebo SVG.");
  if (file.size > 2 * 1024 * 1024) throw new Error("Logo může mít maximálně 2 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  const { url } = await saveUpload("logos", `${teamTag}-${Date.now()}.${ext}`, buf);
  return url;
}

export async function addLolAccountFor(userId: string, riotId: string, server: string) {
  const [gameName, tagLine] = riotId.split("#").map((s) => s?.trim());
  if (!gameName || !tagLine) throw new Error("Zadej Riot ID ve tvaru Jméno#TAG.");
  if (gameName.length > 16 || tagLine.length > 5) throw new Error("Neplatné Riot ID.");
  const key = riotIdKey(gameName, tagLine);
  const exists = await db.query.lolAccounts.findFirst({ where: eq(lolAccounts.riotIdKey, key) });
  if (exists) throw new Error("Tento LoL účet už má někdo přiřazený.");
  const count = (await db.select().from(lolAccounts).where(eq(lolAccounts.userId, userId))).length;
  if (count >= 10) throw new Error("Maximálně 10 účtů.");
  const [row] = await db
    .insert(lolAccounts)
    .values({ userId, gameName, tagLine, riotIdKey: key, server: server || "EUNE", isMain: count === 0 })
    .returning();
  return row.id;
}

