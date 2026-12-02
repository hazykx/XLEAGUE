import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { lolAccounts } from "@/db/schema";

/** Server → platforma Riot API */
const PLATFORM: Record<string, string> = {
  EUNE: "eun1",
  EUW: "euw1",
  NA: "na1",
  KR: "kr",
  TR: "tr1",
  RU: "ru",
  BR: "br1",
  LAN: "la1",
  LAS: "la2",
  OCE: "oc1",
  JP: "jp1",
};
const REGION: Record<string, string> = {
  EUNE: "europe",
  EUW: "europe",
  TR: "europe",
  RU: "europe",
  NA: "americas",
  BR: "americas",
  LAN: "americas",
  LAS: "americas",
  OCE: "americas",
  KR: "asia",
  JP: "asia",
};

/** Jak dlouho je rank v cache platný */
export const RANK_TTL_MS = 1000 * 60 * 60 * 3;

export const riotEnabled = () => Boolean(process.env.RIOT_API_KEY);

class RiotError extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

async function riotGet<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { "X-Riot-Token": (process.env.RIOT_API_KEY ?? "").trim() },
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const endpoint = new URL(url).pathname.split("/").slice(0, 5).join("/");
    console.error(`[riot] ${res.status} ${new URL(url).host}${endpoint} ${body.slice(0, 200)}`);
    const msg =
      res.status === 404
        ? "Účet nenalezen – zkontroluj Riot ID a server."
        : res.status === 401 || res.status === 403
          ? `Riot API odmítl klíč (${res.status} u ${endpoint.includes("account") ? "účtu" : endpoint.includes("league") ? "ranku" : "summonera"}).`
          : res.status === 429
            ? "Riot API: příliš mnoho požadavků, zkus to za chvíli."
            : `Riot API chyba ${res.status}`;
    throw new RiotError(res.status, msg);
  }
  return res.json() as Promise<T>;
}

type LeagueEntry = { queueType: string; tier: string; rank: string; leaguePoints: number; wins: number; losses: number };

/** Načte z Riot API rank, level a ikonu pro jeden účet a uloží je do DB */
export async function refreshAccount(accountId: string) {
  const acc = await db.query.lolAccounts.findFirst({ where: eq(lolAccounts.id, accountId) });
  if (!acc || !riotEnabled()) return;
  const platform = PLATFORM[acc.server] ?? "eun1";
  const region = REGION[acc.server] ?? "europe";
  try {
    let puuid = acc.puuid;
    if (!puuid) {
      const a = await riotGet<{ puuid: string; gameName: string; tagLine: string }>(
        `https://${region}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(acc.gameName)}/${encodeURIComponent(acc.tagLine)}`,
      );
      puuid = a.puuid;
    }
    const [summoner, entries] = await Promise.all([
      riotGet<{ summonerLevel: number; profileIconId: number }>(
        `https://${platform}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${puuid}`,
      ),
      riotGet<LeagueEntry[]>(`https://${platform}.api.riotgames.com/lol/league/v4/entries/by-puuid/${puuid}`),
    ]);
    const solo = entries.find((e) => e.queueType === "RANKED_SOLO_5x5");
    const flex = entries.find((e) => e.queueType === "RANKED_FLEX_SR");
    await db
      .update(lolAccounts)
      .set({
        puuid,
        summonerLevel: summoner.summonerLevel,
        profileIconId: summoner.profileIconId,
        soloTier: solo?.tier ?? null,
        soloRank: solo?.rank ?? null,
        soloLp: solo?.leaguePoints ?? null,
        soloWins: solo?.wins ?? null,
        soloLosses: solo?.losses ?? null,
        flexTier: flex?.tier ?? null,
        flexRank: flex?.rank ?? null,
        flexLp: flex?.leaguePoints ?? null,
        flexWins: flex?.wins ?? null,
        flexLosses: flex?.losses ?? null,
        riotError: null,
        rankUpdatedAt: new Date(),
      })
      .where(eq(lolAccounts.id, acc.id));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Chyba Riot API";
    // při 404 zahodíme PUUID (účet mohl být přejmenován)
    await db
      .update(lolAccounts)
      .set({ riotError: msg, rankUpdatedAt: new Date(), ...(e instanceof RiotError && e.status === 404 ? { puuid: null } : {}) })
      .where(eq(lolAccounts.id, acc.id));
  }
}

/** Obnoví účty, kterým vypršela cache (sekvenčně kvůli rate limitu) */
export async function refreshStale(accountIds: string[], force = false) {
  if (!riotEnabled() || accountIds.length === 0) return;
  const accs = await db.select().from(lolAccounts).where(inArray(lolAccounts.id, accountIds));
  const stale = accs.filter((a) => {
    if (force || !a.rankUpdatedAt) return true;
    const age = Date.now() - a.rankUpdatedAt.getTime();
    // neúspěšné načtení zkusíme znovu po 2 minutách
    return age > (a.riotError ? 2 * 60 * 1000 : RANK_TTL_MS);
  });
  for (const a of stale.slice(0, 10)) await refreshAccount(a.id);
}

// ---------- zobrazení ----------
export const TIER_ORDER = ["IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM", "EMERALD", "DIAMOND", "MASTER", "GRANDMASTER", "CHALLENGER"];
const TIER_CS: Record<string, string> = {
  IRON: "Iron",
  BRONZE: "Bronze",
  SILVER: "Silver",
  GOLD: "Gold",
  PLATINUM: "Platinum",
  EMERALD: "Emerald",
  DIAMOND: "Diamond",
  MASTER: "Master",
  GRANDMASTER: "Grandmaster",
  CHALLENGER: "Challenger",
};
const ROMAN: Record<string, string> = { I: "1", II: "2", III: "3", IV: "4" };

export function rankLabel(tier: string | null, div: string | null) {
  if (!tier) return "Unranked";
  const apex = ["MASTER", "GRANDMASTER", "CHALLENGER"].includes(tier);
  return apex ? TIER_CS[tier] : `${TIER_CS[tier] ?? tier} ${ROMAN[div ?? ""] ?? div ?? ""}`.trim();
}
export function rankCrest(tier: string | null) {
  return `https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/${(tier ?? "unranked").toLowerCase()}.svg`;
}
export function rankScore(tier: string | null, div: string | null, lp: number | null) {
  if (!tier) return -1;
  return TIER_ORDER.indexOf(tier) * 1000 + (4 - Number(ROMAN[div ?? ""] ?? 4)) * 100 + (lp ?? 0);
}
export function profileIcon(version: string, id: number | null) {
  return id ? `https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${id}.png` : null;
}
