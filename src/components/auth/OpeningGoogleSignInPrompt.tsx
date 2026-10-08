import { useEffect, useState } from "react";

import { GoogleSignInCard } from "@/components/auth/GoogleSignInCard";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCerebrexiaAccount } from "@/hooks/use-cerebrexia-account";

const DISMISSED_FOR_VISIT_KEY = "cerebrexia:opening-google-prompt-dismissed";
// Let the first-visit entrance and the homepage character reveal finish before
// inviting visitors to sign in. The Google sign-in flow itself is unchanged.
const OPEN_AFTER_MS = 7_500;

export function OpeningGoogleSignInPrompt() {
  const account = useCerebrexiaAccount("/");
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    let dismissedForVisit = false;
    try {
      dismissedForVisit = window.sessionStorage.getItem(DISMISSED_FOR_VISIT_KEY) === "1";
    } catch {
      // The prompt still works when storage is unavailable.
    }
    setDismissed(dismissedForVisit);

    const timer = window.setTimeout(() => setReady(true), OPEN_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const dismissForVisit = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISSED_FOR_VISIT_KEY, "1");
    } catch {
      // Closing the prompt must never depend on browser storage.
    }
  };

  const open = ready && !dismissed && account.status === "signed-out";

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && open) dismissForVisit();
      }}
    >
      <DialogContent
        hideClose
        className="w-[calc(100%-1.5rem)] max-w-2xl gap-3 border-0 bg-transparent p-0 shadow-none"
      >
        <DialogTitle className="sr-only">Sign in with Google</DialogTitle>
        <DialogDescription className="sr-only">
          Sign in to securely access your CEREBREXIA profile, registration and Delegate Pass.
        </DialogDescription>

        <GoogleSignInCard
          account={account}
          returnTo="/"
          className="w-full max-w-none border-primary/55 bg-background/95 shadow-2xl backdrop-blur-xl"
        />

        <DialogClose asChild>
          <button
            type="button"
            onClick={dismissForVisit}
            className="mx-auto min-h-11 rounded-full border border-white/20 bg-background/95 px-7 text-sm font-semibold text-foreground shadow-lg backdrop-blur-xl transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Not now
          </button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
