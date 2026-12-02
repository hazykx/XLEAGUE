"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";

export function LoginButtons({ dev }: { dev: boolean }) {
  const [id, setId] = useState("");
  return (
    <div className="mt-6 space-y-4">
      <button className="btn-discord w-full py-3" onClick={() => signIn("discord", { callbackUrl: "/profil" })}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4-2 1 1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7ZM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z" />
        </svg>
        Přihlásit přes Discord
      </button>
      {dev && (
        <div className="border-t border-line pt-4 text-left">
          <label className="label">Dev přihlášení (jen lokálně)</label>
          <div className="flex gap-2">
            <input className="input" value={id} onChange={(e) => setId(e.target.value)} placeholder="Discord ID" />
            <button className="btn-secondary" onClick={() => signIn("dev", { discordId: id, callbackUrl: "/profil" })}>
              Přihlásit
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
