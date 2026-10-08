import { createClient } from "@supabase/supabase-js";
import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import type { Database } from "./types";
import { serverSupabaseAuthConfiguration } from "./env.server";
import { createSupabaseFetch } from "./fetch.server";

export type SupabaseAuthClaims = Record<string, unknown> & {
  sub: string;
  email?: string;
  app_metadata?: {
    provider?: unknown;
    providers?: unknown;
  };
  user_metadata?: Record<string, unknown>;
};

function authError(message: string, statusCode: 401 | 503) {
  return Object.assign(new Error(message), { statusCode });
}

function googleEmailFromClaims(claims: SupabaseAuthClaims) {
  const provider = claims.app_metadata?.provider;
  const providers = claims.app_metadata?.providers;
  const hasGoogleProvider =
    provider === "google" ||
    (Array.isArray(providers) && providers.some((value) => value === "google"));
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";

  if (!hasGoogleProvider || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 255) {
    throw authError("Unauthorized: A verified Google sign-in is required.", 401);
  }
  return email;
}

export const requireSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const configuration = serverSupabaseAuthConfiguration();
    if (configuration.missing.length) {
      console.error(`[Supabase Auth] Missing configuration: ${configuration.missing.join(", ")}`);
      throw authError("Authentication is not configured yet.", 503);
    }

    const request = getRequest();
    const authHeader = request?.headers.get("authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      throw authError("Unauthorized: Sign in is required.", 401);
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token || token.split(".").length !== 3) {
      throw authError("Unauthorized: The session is invalid.", 401);
    }

    const supabase = createClient<Database>(configuration.url, configuration.publishableKey, {
      global: {
        fetch: createSupabaseFetch(configuration.publishableKey),
        headers: { Authorization: `Bearer ${token}` },
      },
      auth: {
        storage: undefined,
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await supabase.auth.getClaims(token);
    const claims = data?.claims as SupabaseAuthClaims | undefined;
    if (error || !claims?.sub) {
      throw authError("Unauthorized: The session has expired or is invalid.", 401);
    }
    const googleEmail = googleEmailFromClaims(claims);

    return next({
      context: {
        supabase,
        userId: claims.sub,
        googleEmail,
        claims,
      },
    });
  },
);
