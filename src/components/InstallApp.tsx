"use client";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Registers the service worker and shows an "Install app" button when the browser allows it. */
export function InstallApp({ variant = "button" }: { variant?: "button" | "card" }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstalled(standalone);
    setIsIOS(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return variant === "card" ? <p className="text-sm text-brand-700">✅ MatchDay is installed on this device.</p> : null;

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
  };

  if (variant === "button") {
    return prompt ? (
      <button onClick={install} className="btn-secondary btn-sm" aria-label="Install MatchDay app">
        <Download size={14} aria-hidden /> <span className="hidden lg:inline">Install app</span>
      </button>
    ) : null;
  }

  return (
    <div className="space-y-2 text-sm">
      {prompt ? (
        <button onClick={install} className="btn-primary"><Download size={16} aria-hidden /> Install MatchDay app</button>
      ) : isIOS ? (
        <p>On iPhone/iPad (Safari): tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>.</p>
      ) : (
        <p>On Android (Chrome): open the <strong>⋮</strong> menu and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
          On a computer (Chrome/Edge): click the <strong>install icon</strong> in the address bar.</p>
      )}
    </div>
  );
}
