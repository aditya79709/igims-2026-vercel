import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { safeAuthReturnPath } from "@/lib/auth-return-path";
import {
  getCurrentAccount,
  saveCurrentProfile,
  type AccountIdentity,
  type CerebrexiaProfile,
  type ProfileInput,
  type ProfileRegistration,
} from "@/lib/profile.functions";

export type CerebrexiaAccountStatus = "loading" | "signed-out" | "signed-in" | "error";

type AccountState = {
  status: CerebrexiaAccountStatus;
  user: AccountIdentity | null;
  profile: CerebrexiaProfile | null;
  registration: ProfileRegistration | null;
  registrations: ProfileRegistration[];
  error: string | null;
  busy: boolean;
};

const initialState: AccountState = {
  status: "loading",
  user: null,
  profile: null,
  registration: null,
  registrations: [],
  error: null,
  busy: false,
};

function friendlyAuthError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/cancel|denied|closed/i.test(message))
    return "Google sign-in was cancelled. Please try again.";
  if (/network|fetch/i.test(message))
    return "The network is unavailable. Check your connection and retry.";
  if (/not configured/i.test(message)) return "Google sign-in is not available yet.";
  return message.replace(/^.*?:\s*/, "") || "Your account could not be loaded. Please try again.";
}

export function useCerebrexiaAccount(defaultReturnTo = "/profile") {
  const [state, setState] = useState<AccountState>(initialState);
  const requestVersion = useRef(0);

  const loadAccount = useCallback(async (session: Session | null, showLoading = true) => {
    const version = ++requestVersion.current;
    if (!session) {
      setState({ ...initialState, status: "signed-out" });
      return;
    }

    if (showLoading) {
      setState((current) => ({ ...current, status: "loading", error: null }));
    }
    try {
      const snapshot = await getCurrentAccount();
      if (requestVersion.current !== version) return;
      setState({
        status: "signed-in",
        user: snapshot.user,
        profile: snapshot.profile,
        registration: snapshot.registration,
        registrations: snapshot.registrations,
        error: null,
        busy: false,
      });
    } catch (error) {
      if (requestVersion.current !== version) return;
      const message = friendlyAuthError(error);
      if (/unauthorized|session.*expired|session.*invalid/i.test(String(error))) {
        await supabase.auth.signOut({ scope: "local" });
        setState({ ...initialState, status: "signed-out", error: message });
        return;
      }
      setState({ ...initialState, status: "error", error: message });
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      await loadAccount(data.session, false);
    } catch (error) {
      setState((current) => ({ ...current, status: "error", error: friendlyAuthError(error) }));
    }
  }, [loadAccount]);

  useEffect(() => {
    let active = true;
    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) throw error;
        return loadAccount(data.session);
      })
      .catch((error) => {
        if (!active) return;
        setState({ ...initialState, status: "error", error: friendlyAuthError(error) });
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      // Supabase holds its internal auth lock while notifying listeners. Defer
      // serverFn work because the global bearer-token middleware calls getSession().
      window.setTimeout(() => {
        if (active) void loadAccount(session);
      }, 0);
    });

    return () => {
      active = false;
      requestVersion.current += 1;
      listener.subscription.unsubscribe();
    };
  }, [loadAccount]);

  const signInWithGoogle = useCallback(
    async (returnTo = defaultReturnTo) => {
      setState((current) => ({ ...current, busy: true, error: null }));
      try {
        const callbackUrl = new URL("/auth/callback", window.location.origin);
        callbackUrl.searchParams.set("next", safeAuthReturnPath(returnTo, window.location.origin));
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: callbackUrl.toString(),
            skipBrowserRedirect: true,
            scopes: "openid email profile",
          },
        });
        if (error) throw error;
        if (!data.url) throw new Error("Google sign-in could not be started.");
        window.location.assign(data.url);
      } catch (error) {
        setState((current) => ({
          ...current,
          busy: false,
          error: friendlyAuthError(error),
        }));
      }
    },
    [defaultReturnTo],
  );

  const signOut = useCallback(async () => {
    setState((current) => ({ ...current, busy: true, error: null }));
    const { error } = await supabase.auth.signOut();
    if (error) {
      setState((current) => ({ ...current, busy: false, error: friendlyAuthError(error) }));
      return;
    }
    setState({ ...initialState, status: "signed-out" });
  }, []);

  const saveProfile = useCallback(async (input: ProfileInput) => {
    setState((current) => ({ ...current, busy: true, error: null }));
    try {
      const profile = await saveCurrentProfile({ data: input });
      setState((current) => ({
        ...current,
        status: "signed-in",
        profile,
        busy: false,
        error: null,
      }));
    } catch (error) {
      const message = friendlyAuthError(error);
      setState((current) => ({ ...current, busy: false, error: message }));
      throw new Error(message);
    }
  }, []);

  return {
    ...state,
    profileComplete: Boolean(state.profile),
    signInWithGoogle,
    signOut,
    saveProfile,
    refresh,
  };
}

export type CerebrexiaAccount = ReturnType<typeof useCerebrexiaAccount>;
