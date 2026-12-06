import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { AuthCard } from "../AuthCard";
import { forgotPassword } from "../actions";

export const metadata = { title: "Reset password" };

export default function ForgotPage() {
  return (
    <AuthCard title="Forgot your password?" subtitle="Enter your email and we will send you a reset link.">
      <ActionForm action={forgotPassword} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required className="input" />
        </div>
        <SubmitButton className="btn-primary w-full" pendingText="Sending…">Send reset link</SubmitButton>
      </ActionForm>
    </AuthCard>
  );
}
