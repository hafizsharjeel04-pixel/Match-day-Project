import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Notice } from "@/components/ui";
import { AuthCard } from "../AuthCard";
import { login } from "../actions";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <AuthCard title="Welcome back" subtitle="Log in to book venues and manage your squads.">
      {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}
      <ActionForm action={login} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" />
        </div>
        <div>
          <div className="flex justify-between">
            <label className="label" htmlFor="password">Password</label>
            <Link href="/forgot-password" className="text-sm text-brand-700 hover:underline">Forgot password?</Link>
          </div>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
        </div>
        <SubmitButton className="btn-primary w-full" pendingText="Logging in…">Log in</SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-slate-600">
        New to MatchDay? <Link href="/signup" className="font-semibold text-brand-700 hover:underline">Create an account</Link>
      </p>
    </AuthCard>
  );
}
