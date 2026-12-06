import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { AuthCard } from "../AuthCard";
import { resetPassword } from "../actions";

export const metadata = { title: "Choose a new password" };

export default function ResetPage() {
  return (
    <AuthCard title="Choose a new password">
      <ActionForm action={resetPassword} className="space-y-4">
        <div>
          <label className="label" htmlFor="password">New password</label>
          <input id="password" name="password" type="password" required minLength={8} className="input" autoComplete="new-password" />
        </div>
        <div>
          <label className="label" htmlFor="confirm">Confirm new password</label>
          <input id="confirm" name="confirm" type="password" required minLength={8} className="input" autoComplete="new-password" />
        </div>
        <SubmitButton className="btn-primary w-full">Update password</SubmitButton>
      </ActionForm>
    </AuthCard>
  );
}
