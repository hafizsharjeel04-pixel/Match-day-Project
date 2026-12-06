import { ActionForm } from "./ActionForm";
import { SubmitButton } from "./SubmitButton";
import { reportContent } from "@/app/branches/[id]/actions";

export function ReportForm({ targetType, targetId, label = "Report" }: { targetType: string; targetId: string; label?: string }) {
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-slate-500 hover:text-red-600">{label}</summary>
      <ActionForm action={reportContent} className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-white p-3" resetOnSuccess>
        <input type="hidden" name="target_type" value={targetType} />
        <input type="hidden" name="target_id" value={targetId} />
        <select name="reason" className="input" required defaultValue="">
          <option value="" disabled>Choose a reason</option>
          <option value="abusive">Abusive or offensive</option>
          <option value="fake">Fake</option>
          <option value="irrelevant">Irrelevant</option>
          <option value="retaliatory">Retaliatory</option>
          <option value="spam">Spam</option>
          <option value="other">Other</option>
        </select>
        <textarea name="details" maxLength={1000} rows={2} className="input" placeholder="Details (optional)" />
        <SubmitButton className="btn-secondary btn-sm" pendingText="Sending…">Send report</SubmitButton>
      </ActionForm>
    </details>
  );
}
