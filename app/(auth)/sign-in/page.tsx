import { signIn } from "@/auth/actions";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-8 py-16">
      <p className="text-xs tracking-[0.24em] text-[var(--ink-soft)]">HOA EVIDENCE AGENT</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">BOARDRECEIPT</h1>
      <p className="mt-4 text-sm leading-6 text-[var(--ink-soft)]">
        Sign in to review the evidence behind every invoice decision.
      </p>

      <form action={signIn} className="mt-8 space-y-4 border border-[var(--rule)] bg-[var(--paper-raised)] p-6">
        <label className="block text-sm font-medium" htmlFor="email">
          Email
          <input
            id="email"
            name="email"
            type="email"
            defaultValue="treasurer@example.test"
            autoComplete="email"
            required
            className="mt-2 block w-full rounded-[var(--radius-control)] border border-[var(--rule)] bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm font-medium" htmlFor="password">
          Password
          <input
            id="password"
            name="password"
            type="password"
            defaultValue="BoardReceiptDemo!2026"
            autoComplete="current-password"
            required
            className="mt-2 block w-full rounded-[var(--radius-control)] border border-[var(--rule)] bg-white px-3 py-2"
          />
        </label>
        {error ? <p role="alert" className="text-sm text-[var(--hold)]">Sign-in failed. Check the demo credentials.</p> : null}
        <button
          type="submit"
          className="w-full rounded-[var(--radius-control)] bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-white"
        >
          Sign in
        </button>
      </form>

      <div className="mt-6 border-l-2 border-[var(--evidence)] pl-4 text-xs leading-5 text-[var(--ink-soft)]">
        <p className="font-semibold text-[var(--ink)]">Demo account</p>
        <p>treasurer@example.test</p>
        <p>BoardReceiptDemo!2026</p>
      </div>
    </main>
  );
}
