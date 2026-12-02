/**
 * Parser souborů .rofl (League of Legends replay).
 *
 * .rofl obsahuje JSON metadata s výsledkovou tabulkou na konci hry (statsJson).
 * Podporuje starý formát (ROFL v1 – metadata podle offsetů v hlavičce)
 * i nový formát (ROFL v2 – metadata na konci souboru, posledních 4 bajtů = délka).
 * Jako záloha se JSON hledá přímo v souboru.
 */

export type RoflPlayer = {
  side: "BLUE" | "RED";
  win: boolean;
  riotName: string;
  riotTag: string | null;
  puuid: string | null;
  champion: string;
  position: string | null;
  level: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  gold: number;
  damage: number;
  damageTaken: number;
  visionScore: number;
  wardsPlaced: number;
  wardsKilled: number;
  controlWards: number;
  turretKills: number;
  dragonKills: number;
  baronKills: number;
  largestMultiKill: number;
  pentaKills: number;
  items: number[];
  keystone: number | null;
  secondaryTree: number | null;
  spell1: number | null;
  spell2: number | null;
};

export type RoflGame = {
  durationSec: number;
  gameVersion: string | null;
  patch: string | null;
  winningSide: "BLUE" | "RED" | null;
  players: RoflPlayer[];
  raw: unknown[];
};

type RoflMetadata = {
  gameLength?: number;
  gameVersion?: string;
  statsJson?: string | unknown[];
};

function tryParseMetadata(text: string): RoflMetadata | null {
  try {
    const obj = JSON.parse(text);
    if (obj && typeof obj === "object" && "statsJson" in obj) return obj as RoflMetadata;
  } catch {
    /* ignore */
  }
  return null;
}

/** Najde JSON objekt začínající na daném indexu (respektuje řetězce a escapování). */
function extractJsonObject(text: string, start: number): string | null {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

export function readRoflMetadata(buf: Buffer): RoflMetadata {
  if (buf.length < 300 || buf.subarray(0, 4).toString("latin1") !== "RIOT") {
    throw new Error("Soubor není platný .rofl replay (chybí hlavička RIOT).");
  }

  // ROFL v2: metadata na konci souboru, poslední 4 bajty = délka metadat (LE)
  {
    const len = buf.readUInt32LE(buf.length - 4);
    if (len > 2 && len < buf.length - 4) {
      const meta = tryParseMetadata(buf.subarray(buf.length - 4 - len, buf.length - 4).toString("utf8"));
      if (meta) return meta;
    }
  }

  // ROFL v1: 6 B magic + 256 B podpis, pak hlavička s offsety
  {
    try {
      const metadataOffset = buf.readUInt32LE(268);
      const metadataLength = buf.readUInt32LE(272);
      if (metadataOffset > 0 && metadataLength > 0 && metadataOffset + metadataLength <= buf.length) {
        const meta = tryParseMetadata(
          buf.subarray(metadataOffset, metadataOffset + metadataLength).toString("utf8"),
        );
        if (meta) return meta;
      }
    } catch {
      /* ignore */
    }
  }

  // Záloha: vyhledání JSONu s klíčem gameLength
  const text = buf.toString("latin1");
  const markers = ['{"gameLength"', '{"gameVersion"', '{"lastGameChunkId"'];
  for (const m of markers) {
    let idx = text.lastIndexOf(m);
    while (idx !== -1) {
      const json = extractJsonObject(text, idx);
      if (json) {
        const meta = tryParseMetadata(Buffer.from(json, "latin1").toString("utf8"));
        if (meta) return meta;
      }
      idx = text.lastIndexOf(m, idx - 1);
    }
  }
  throw new Error("V souboru .rofl se nepodařilo najít statistiky zápasu.");
}

const num = (p: Record<string, unknown>, ...keys: string[]): number => {
  for (const k of keys) {
    const v = p[k];
    if (v !== undefined && v !== null && v !== "") {
      const n = Number(v);
      if (!Number.isNaN(n)) return n;
    }
  }
  return 0;
};
const optNum = (p: Record<string, unknown>, ...keys: string[]): number | null => {
  for (const k of keys) {
    const v = p[k];
    if (v !== undefined && v !== null && v !== "") {
      const n = Number(v);
      if (!Number.isNaN(n) && n !== 0) return n;
    }
  }
  return null;
};
const str = (p: Record<string, unknown>, ...keys: string[]): string | null => {
  for (const k of keys) {
    const v = p[k];
    if (typeof v === "string" && v.trim() !== "") return v.trim();
  }
  return null;
};

const POSITION_MAP: Record<string, string> = {
  TOP: "TOP",
  JUNGLE: "JUNGLE",
  MIDDLE: "MID",
  MID: "MID",
  BOTTOM: "ADC",
  ADC: "ADC",
  UTILITY: "SUPPORT",
  SUPPORT: "SUPPORT",
};

export function parseRofl(buf: Buffer): RoflGame {
  const meta = readRoflMetadata(buf);
  const stats: Record<string, unknown>[] =
    typeof meta.statsJson === "string" ? JSON.parse(meta.statsJson) : ((meta.statsJson as never) ?? []);

  if (!Array.isArray(stats) || stats.length === 0) {
    throw new Error("Replay neobsahuje žádné statistiky hráčů.");
  }

  const players: RoflPlayer[] = stats.map((p) => {
    const team = String(p.TEAM ?? "");
    const side: "BLUE" | "RED" = team === "200" ? "RED" : "BLUE";
    const rawPos = str(p, "TEAM_POSITION", "INDIVIDUAL_POSITION", "PLAYER_POSITION");
    const items = [0, 1, 2, 3, 4, 5, 6].map((i) => num(p, `ITEM${i}`));
    return {
      side,
      win: String(p.WIN ?? "").toLowerCase() === "win",
      riotName: str(p, "RIOT_ID_GAME_NAME", "NAME", "SUMMONER_NAME") ?? "Neznámý",
      riotTag: str(p, "RIOT_ID_TAG_LINE"),
      puuid: str(p, "PUUID"),
      champion: str(p, "SKIN", "CHAMPION") ?? "Unknown",
      position: rawPos ? (POSITION_MAP[rawPos.toUpperCase()] ?? null) : null,
      level: num(p, "LEVEL"),
      kills: num(p, "CHAMPIONS_KILLED"),
      deaths: num(p, "NUM_DEATHS"),
      assists: num(p, "ASSISTS"),
      cs: num(p, "MINIONS_KILLED") + num(p, "NEUTRAL_MINIONS_KILLED"),
      gold: num(p, "GOLD_EARNED"),
      damage: num(p, "TOTAL_DAMAGE_DEALT_TO_CHAMPIONS"),
      damageTaken: num(p, "TOTAL_DAMAGE_TAKEN"),
      visionScore: num(p, "VISION_SCORE"),
      wardsPlaced: num(p, "WARD_PLACED"),
      wardsKilled: num(p, "WARD_KILLED"),
      controlWards: num(p, "VISION_WARDS_BOUGHT_IN_GAME"),
      turretKills: num(p, "TURRETS_KILLED"),
      dragonKills: num(p, "DRAGON_KILLS"),
      baronKills: num(p, "BARON_KILLS"),
      largestMultiKill: num(p, "LARGEST_MULTI_KILL"),
      pentaKills: num(p, "PENTA_KILLS"),
      items,
      keystone: optNum(p, "PERK0", "KEYSTONE_ID"),
      secondaryTree: optNum(p, "PERK_SUB_STYLE"),
      spell1: optNum(p, "SUMMONER_SPELL_1", "SUMMONER_SPELL1", "SUMMONER_ID_1"),
      spell2: optNum(p, "SUMMONER_SPELL_2", "SUMMONER_SPELL2", "SUMMONER_ID_2"),
    };
  });

  const blueWin = players.find((p) => p.side === "BLUE")?.win;
  const redWin = players.find((p) => p.side === "RED")?.win;
  const winningSide = blueWin ? "BLUE" : redWin ? "RED" : null;
  const gameVersion = meta.gameVersion ?? null;
  const patch = gameVersion ? gameVersion.split(".").slice(0, 2).join(".") : null;

  return {
    durationSec: Math.round(Number(meta.gameLength ?? 0) / 1000),
    gameVersion,
    patch,
    winningSide,
    players,
    raw: stats,
  };
}

export function riotIdKey(gameName: string, tagLine?: string | null) {
  const n = gameName.toLowerCase().replace(/\s+/g, "");
  const t = (tagLine ?? "").toLowerCase().replace(/\s+/g, "").replace(/^#/, "");
  return `${n}#${t}`;
}
