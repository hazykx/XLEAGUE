import type { ActionState } from "@/components/ActionForm";

export function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
export function optStr(fd: FormData, key: string) {
  const v = str(fd, key);
  return v === "" ? null : v;
}
export function int(fd: FormData, key: string, def = 0) {
  const n = parseInt(str(fd, key), 10);
  return Number.isNaN(n) ? def : n;
}
export function optInt(fd: FormData, key: string) {
  const n = parseInt(str(fd, key), 10);
  return Number.isNaN(n) ? null : n;
}

/** Obalí akci – chyby převede na zprávu pro formulář */
export async function run(fn: () => Promise<string | void>): Promise<ActionState> {
  try {
    const ok = await fn();
    return { ok: ok || "Uloženo.", at: Date.now() };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw e;
    const msg = e instanceof Error ? e.message : "Něco se pokazilo.";
    if (/duplicate key|unique/i.test(msg)) return { error: "Tato hodnota už existuje (duplicita)." };
    return { error: msg };
  }
}

export class UserError extends Error {}
