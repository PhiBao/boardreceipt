import Link from "next/link";
import { checkDatabase } from "@/db/client";

export const dynamic = "force-dynamic";

export default async function Home() {
  const databaseReady = await checkDatabase().catch(() => false);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-8 py-16">
      <p className="text-xs tracking-[0.24em] text-[var(--ink-soft)]">HOA EVIDENCE AGENT</p>
      <h1 className="mt-5 text-4xl font-semibold tracking-tight">BOARDRECEIPT</h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--ink-soft)]">
        The agent that stops a bad HOA invoice before the board pays it.
      </p>
      <div className="mt-10 flex flex-wrap items-center gap-4">
        <Link
          href="/sign-in"
          className="bg-[var(--ink)] px-5 py-3 text-sm font-semibold text-white"
        >
          Sign in to the demo
        </Link>
        <Link href="/proof" className="text-sm font-semibold underline underline-offset-4">
          View public proof
        </Link>
      </div>
      <p className="mt-5 text-sm text-[var(--ink-soft)]">
        Demo account: <span className="font-mono">treasurer@example.test</span> / <span className="font-mono">BoardReceiptDemo!2026</span>
      </p>
      <div className="mt-10 border-l-4 border-[var(--hold)] bg-[var(--paper-raised)] p-5">
        <p className="text-sm font-semibold">HOLD</p>
        <p className="mt-2 text-sm text-[var(--ink-soft)]">
          Every decision will show the invoice line, contract clause, approval record, and rule that justify it.
        </p>
      </div>
      <p className="mt-8 font-mono text-xs text-[var(--ink-soft)]">
        DATABASE: {databaseReady ? "READY" : "UNAVAILABLE"}
      </p>
    </main>
  );
}
