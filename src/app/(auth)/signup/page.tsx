import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { AuthCard } from "../AuthCard";
import { signup } from "../actions";

export const metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <AuthCard title="Create your account" subtitle="Free for players. Find a turf, build your squad, play more.">
      <ActionForm action={signup} className="space-y-4">
        <div>
          <label className="label" htmlFor="display_name">Your name</label>
          <input id="display_name" name="display_name" required maxLength={60} className="input" autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required className="input" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required minLength={8} className="input" autoComplete="new-password" />
          <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
        </div>
        <div>
          <label className="label" htmlFor="confirm">Confirm password</label>
          <input id="confirm" name="confirm" type="password" required minLength={8} className="input" autoComplete="new-password" />
        </div>
        <SubmitButton className="btn-primary w-full" pendingText="Creating account…">Sign up</SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account? <Link href="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link>
      </p>
    </AuthCard>
  );
}
