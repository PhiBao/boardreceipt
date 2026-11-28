import Link from "next/link";
import { signOut } from "@/auth/actions";

export function TopBar({ associationName }: { associationName: string }) {
  return (
    <header className="flex items-center justify-between border-b border-[var(--rule)] px-4 py-3">
      <Link href="/workspace" className="text-sm font-semibold tracking-[0.12em]">BOARDRECEIPT</Link>
      <div className="flex items-center gap-4">
        <span className="text-xs text-[var(--ink-soft)]">{associationName}</span>
        <form action={signOut}>
          <button className="text-xs underline underline-offset-4" type="submit">Sign out</button>
        </form>
      </div>
    </header>
  );
}
