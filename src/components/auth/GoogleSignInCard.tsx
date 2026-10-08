import { ArrowRight, ShieldCheck } from "lucide-react";

import cerebrexiaAvatar from "@/assets/cerebrexia-avatar-royal-384.png";
import { Button } from "@/components/ui/button";
import { LoadingOrb } from "@/components/ui/loading-orb";
import type { CerebrexiaAccount } from "@/hooks/use-cerebrexia-account";
import { cn } from "@/lib/utils";

export function GoogleSignInCard({
  account,
  returnTo = "/profile",
  compact = false,
  className,
}: {
  account: CerebrexiaAccount;
  returnTo?: string;
  compact?: boolean;
  className?: string;
}) {
  const loading = account.status === "loading" || account.busy;

  return (
    <section
      aria-labelledby="google-sign-in-title"
      className={cn(
        "relative mx-auto overflow-hidden rounded-2xl border border-primary/35 bg-[linear-gradient(145deg,color-mix(in_oklab,var(--card)_98%,transparent),color-mix(in_oklab,var(--primary)_9%,var(--background)))] p-6 shadow-[0_30px_80px_-48px_color-mix(in_oklab,var(--primary)_90%,transparent)] sm:p-8",
        compact ? "max-w-xl" : "max-w-2xl",
        className,
      )}
    >
      <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
      <div className="relative grid items-center gap-6 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
        <img
          src={cerebrexiaAvatar}
          alt="CEREBREXIA crowned avatar"
          width={384}
          height={384}
          className="mx-auto h-24 w-24 object-contain drop-shadow-[0_0_28px_color-mix(in_oklab,var(--primary)_45%,transparent)] sm:h-28 sm:w-28"
        />
        <div>
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.28em] text-accent">
            Secure delegate account
          </p>
          <h2
            id="google-sign-in-title"
            className="mt-3 font-display text-3xl text-foreground sm:text-4xl"
          >
            Sign in to your CEREBREXIA profile
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Your profile, registration status, Delegate ID and QR pass will be securely available
            whenever you sign in, including on another device.
          </p>

          {account.error ? (
            <p
              role="alert"
              className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {account.error}
            </p>
          ) : null}

          <Button
            type="button"
            size="lg"
            disabled={loading}
            onClick={() => void account.signInWithGoogle(returnTo)}
            className="mt-6 min-h-12 w-full justify-between rounded-md bg-[#c71927] px-5 text-[#f5f2ed] hover:bg-[#ac1522] sm:w-auto sm:min-w-64"
          >
            <span className="inline-flex items-center gap-3">
              <GoogleMark /> {loading ? "Opening Google…" : "Continue with Google"}
            </span>
            {loading ? <LoadingOrb /> : <ArrowRight aria-hidden="true" />}
          </Button>

          <p className="mt-4 inline-flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            Only your basic Google name, profile photo and email are requested.
          </p>
        </div>
      </div>
    </section>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" role="img">
      <path
        fill="#4285F4"
        d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 5-.9 6.6-2.4L15.4 17c-.9.6-2 1-3.4 1a5.8 5.8 0 0 1-5.4-4H3.3v2.6A10 10 0 0 0 12 22Z"
      />
      <path fill="#FBBC05" d="M6.6 14a6 6 0 0 1 0-3.9V7.5H3.3a10 10 0 0 0 0 9.1L6.6 14Z" />
      <path
        fill="#EA4335"
        d="M12 6a5.4 5.4 0 0 1 3.8 1.5l2.9-2.8A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.7 5.5L6.6 10A5.8 5.8 0 0 1 12 6Z"
      />
    </svg>
  );
}
