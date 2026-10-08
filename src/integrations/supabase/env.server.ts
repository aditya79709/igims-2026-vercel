function resolveServerSupabaseUrl() {
  const storageUrl = process.env.STORAGE_SUPABASE_URL?.trim() ?? "";
  const applicationUrl = process.env.SUPABASE_URL?.trim() ?? "";

  if (storageUrl && applicationUrl) {
    let storageOrigin = storageUrl;
    let applicationOrigin = applicationUrl;
    try {
      storageOrigin = new URL(storageUrl).origin;
      applicationOrigin = new URL(applicationUrl).origin;
    } catch {
      throw new Error("Supabase URL configuration is invalid.");
    }
    if (storageOrigin !== applicationOrigin) {
      throw new Error(
        "Supabase configuration points to different projects. Align STORAGE_SUPABASE_URL and SUPABASE_URL before starting the server.",
      );
    }
  }

  return storageUrl || applicationUrl;
}

export function serverSupabaseConfiguration() {
  const url = resolveServerSupabaseUrl();
  const serviceKey =
    process.env.STORAGE_SUPABASE_SECRET_KEY ??
    process.env.STORAGE_SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    "";

  const missing: string[] = [];
  if (!url) missing.push("STORAGE_SUPABASE_URL (or SUPABASE_URL)");
  if (!serviceKey) {
    missing.push(
      "STORAGE_SUPABASE_SECRET_KEY, STORAGE_SUPABASE_SERVICE_ROLE_KEY, or SUPABASE_SERVICE_ROLE_KEY",
    );
  }

  return { url, serviceKey, missing };
}

export function serverSupabaseAuthConfiguration() {
  const url = resolveServerSupabaseUrl();
  const publishableKey =
    process.env.STORAGE_SUPABASE_PUBLISHABLE_KEY ??
    process.env.STORAGE_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    "";

  const missing: string[] = [];
  if (!url) missing.push("STORAGE_SUPABASE_URL (or SUPABASE_URL)");
  if (!publishableKey) {
    missing.push(
      "STORAGE_SUPABASE_PUBLISHABLE_KEY, STORAGE_SUPABASE_ANON_KEY, or SUPABASE_PUBLISHABLE_KEY",
    );
  }

  return { url, publishableKey, missing };
}
