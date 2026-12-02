"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function SplitSelect({ splits, value }: { splits: { id: string; name: string }[]; value?: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  if (splits.length === 0) return null;
  return (
    <select
      className="input w-auto"
      value={value}
      onChange={(e) => {
        const p = new URLSearchParams(sp.toString());
        p.set("split", e.target.value);
        router.push(`${path}?${p.toString()}`);
      }}
    >
      {splits.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  );
}
