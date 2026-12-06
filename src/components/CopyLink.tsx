"use client";
import { useEffect, useState } from "react";

export function CopyLink({ path }: { path: string }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOrigin(window.location.origin), []);
  const url = origin + path;
  return (
    <div className="flex gap-2">
      <input readOnly value={url} className="input font-mono text-xs" aria-label="Invite link" onFocus={(e) => e.target.select()} />
      <button type="button" className="btn-secondary btn-sm whitespace-nowrap" onClick={async () => {
        await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500);
      }}>{copied ? "Copied ✓" : "Copy"}</button>
      <a className="btn-secondary btn-sm whitespace-nowrap" target="_blank" rel="noreferrer"
        href={`https://wa.me/?text=${encodeURIComponent("Join my squad on MatchDay: " + url)}`}>WhatsApp</a>
    </div>
  );
}
