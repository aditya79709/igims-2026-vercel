import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { LoadingOrb } from "@/components/ui/loading-orb";

import { PageShell } from "@/components/site/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { safeAuthReturnPath } from "@/lib/auth-return-path";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [
      { title: "Secure Sign In | CEREBREXIA" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function finishSignIn() {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
      const providerError = url.searchParams.get("error") || hash.get("error");
      if (providerError) {
        if (active) {
          setError(
            providerError === "access_denied"
              ? "Google sign-in was cancelled. Please try again when you are ready."
              : "Google sign-in could not be completed. Please try again.",
          );
        }
        return;
      }

      try {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!data.session) throw new Error("Google sign-in was not completed.");
        window.location.replace(
          safeAuthReturnPath(url.searchParams.get("next"), window.location.origin),
        );
      } catch {
        if (!active) return;
        setError("Google sign-in could not be completed. Please try again.");
      }
    }

    void finishSignIn();
    return () => {
      active = false;
    };
  }, []);

  return (
    <PageShell
      eyebrow="Secure account"
      title={error ? "Sign-in was not completed" : "Finishing Google sign-in"}
      description={
        error
          ? "Your CEREBREXIA account was not changed. You can safely try again."
          : "Please wait while your secure CEREBREXIA profile is connected."
      }
    >
      <div className="mx-auto max-w-xl rounded-2xl border border-primary/30 bg-card p-8 text-center">
        {error ? (
          <>
            <ShieldAlert aria-hidden="true" className="mx-auto h-10 w-10 text-primary" />
            <p role="alert" className="mt-5 text-sm leading-relaxed text-muted-foreground">
              {error}
            </p>
            <Link
              to="/profile"
              search={{ preview: undefined }}
              className="mt-6 inline-flex min-h-12 items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
            >
              Return to profile
            </Link>
          </>
        ) : (
          <>
            <LoadingOrb size={64} className="mx-auto flex" />
            <p role="status" className="mt-5 text-sm text-muted-foreground">
              Verifying your session and returning you to the requested page…
            </p>
          </>
        )}
      </div>
    </PageShell>
  );
}
