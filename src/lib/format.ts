export const POSITION_LABELS: Record<string, string> = {
  TOP: "Top",
  JUNGLE: "Jungle",
  MID: "Mid",
  ADC: "ADC",
  SUPPORT: "Support",
  FILL: "Fill",
};
export const POSITIONS = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT", "FILL"] as const;

export const TEAM_ROLE_LABELS: Record<string, string> = {
  CAPTAIN: "Kapitán",
  PLAYER: "Hráč",
  SUBSTITUTE: "Náhradník",
};

export const SPLIT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Koncept",
  REGISTRATION: "Registrace",
  ONGOING: "Probíhá",
  FINISHED: "Ukončen",
};

export const MATCH_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: "Naplánováno",
  LIVE: "Živě",
  COMPLETED: "Odehráno",
  CANCELLED: "Zrušeno",
};

export const REG_STATUS_LABELS: Record<string, string> = {
  PENDING: "Čeká na schválení",
  APPROVED: "Schváleno",
  REJECTED: "Zamítnuto",
};

const TZ = "Europe/Prague";

export function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "–";
  return new Date(d).toLocaleDateString("cs-CZ", { timeZone: TZ, day: "numeric", month: "numeric", year: "numeric" });
}
export function fmtDateTime(d: Date | string | null | undefined) {
  if (!d) return "Termín neurčen";
  return new Date(d).toLocaleString("cs-CZ", {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function fmtDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
export function kda(k: number, d: number, a: number) {
  return d === 0 ? (k + a > 0 ? "Perfect" : "0.00") : ((k + a) / d).toFixed(2);
}
export function fmtNum(n: number) {
  return n.toLocaleString("cs-CZ");
}
export function fmtK(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n));
}
export function pct(a: number, b: number) {
  return b === 0 ? "–" : `${Math.round((a / b) * 100)} %`;
}
/** Pro <input type="datetime-local"> v pražském čase */
export function toLocalInput(d: Date | string | null | undefined) {
  if (!d) return "";
  const date = new Date(d);
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  return parts.replace(" ", "T");
}
/** Převod hodnoty z datetime-local (pražský čas) na Date */
export function fromLocalInput(v: string | null | undefined): Date | null {
  if (!v) return null;
  const [datePart, timePart = "00:00"] = v.split("T");
  const [y, mo, d] = datePart.split("-").map(Number);
  const [h, mi] = timePart.split(":").map(Number);
  // spočítat offset Prahy pro dané datum
  const guess = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const pragueStr = guess.toLocaleString("sv-SE", { timeZone: TZ });
  const asUtc = new Date(pragueStr.replace(" ", "T") + "Z");
  const offset = asUtc.getTime() - guess.getTime();
  return new Date(guess.getTime() - offset);
}
export function discordAvatar(u: { discordId: string; avatar: string | null }) {
  if (u.avatar) return `https://cdn.discordapp.com/avatars/${u.discordId}/${u.avatar}.png?size=128`;
  const idx = Number((BigInt(u.discordId.replace(/\D/g, "") || "0") >> BigInt(22)) % BigInt(6));
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}
export function userName(u: { displayName: string | null; username: string }) {
  return u.displayName || u.username;
}
