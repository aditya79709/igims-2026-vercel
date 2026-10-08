import { useEffect, useRef } from "react";

type TurnstileApi = {
  render: (
    target: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme: "dark" | "light" | "auto";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => string;
  remove: (widgetId: string) => void;
};

let scriptPromise: Promise<void> | null = null;

function turnstileApi() {
  return (window as typeof window & { turnstile?: TurnstileApi }).turnstile;
}

function loadTurnstile() {
  if (turnstileApi()) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const existing = document.getElementById("cerebrexia-turnstile") as HTMLScriptElement | null;
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("The security check could not be loaded.")),
      { once: true },
    );
    if (!existing) {
      script.id = "cerebrexia-turnstile";
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      document.head.appendChild(script);
    }
  });
  return scriptPromise;
}

export function SponsorTurnstile({
  siteKey,
  onToken,
  onError,
}: {
  siteKey: string;
  onToken: (token: string) => void;
  onError: (message: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let widgetId = "";
    onToken("");

    void loadTurnstile()
      .then(() => {
        const api = turnstileApi();
        if (!active || !container.current || !api) throw new Error("Security check unavailable");
        widgetId = api.render(container.current, {
          sitekey: siteKey,
          action: "sponsor_inquiry",
          theme: "dark",
          callback: (token) => active && onToken(token),
          "expired-callback": () => active && onToken(""),
          "error-callback": () => {
            if (!active) return;
            onToken("");
            onError("The security check failed. Please refresh it and try again.");
          },
        });
      })
      .catch(() => {
        if (active) onError("The security check could not load. Please use email or WhatsApp.");
      });

    return () => {
      active = false;
      const api = turnstileApi();
      if (widgetId && api) api.remove(widgetId);
    };
  }, [onError, onToken, siteKey]);

  return (
    <div
      ref={container}
      aria-label="Sponsorship enquiry security check"
      className="min-h-[65px] max-w-full overflow-hidden rounded-lg"
    />
  );
}
