import { useEffect, useRef, useState } from "react";
import { CheckCircle2, UserRoundCheck } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { LoadingOrb } from "@/components/ui/loading-orb";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CerebrexiaAccount } from "@/hooks/use-cerebrexia-account";
import { PROFILE_YEAR_OPTIONS, type ProfileInput } from "@/lib/profile.functions";

const clientSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120, "Name is too long."),
  college: z
    .string()
    .trim()
    .min(2, "Enter your college or institution.")
    .max(200, "College name is too long."),
  yearOfStudy: z.enum(PROFILE_YEAR_OPTIONS, { message: "Choose your year of study." }),
  city: z.string().trim().min(2, "Enter your city.").max(120, "City name is too long."),
});

type FieldErrors = Partial<Record<keyof ProfileInput, string>>;

const emptyForm: ProfileInput = {
  fullName: "",
  college: "",
  yearOfStudy: "First Year",
  city: "",
};

export function ProfileCompletionDialog({
  account,
  open,
  onOpenChange,
  onCompleted,
}: {
  account: CerebrexiaAccount;
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  onCompleted?: () => void;
}) {
  const [form, setForm] = useState<ProfileInput>(emptyForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submissionError, setSubmissionError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submissionInFlight = useRef(false);
  const requiredCompletion = !account.profile;

  useEffect(() => {
    if (!open) return;
    setForm({
      fullName: account.profile?.fullName ?? account.user?.fullName ?? "",
      college: account.profile?.college ?? "",
      yearOfStudy: account.profile?.yearOfStudy ?? "First Year",
      city: account.profile?.city ?? "",
    });
    setErrors({});
    setSubmissionError("");
  }, [account.profile, account.user, open]);

  function updateField<Key extends keyof ProfileInput>(key: Key, value: ProfileInput[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionInFlight.current || submitting || account.busy) return;

    const parsed = clientSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof ProfileInput;
        nextErrors[field] ??= issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    submissionInFlight.current = true;
    setSubmitting(true);
    setSubmissionError("");
    try {
      await account.saveProfile(parsed.data);
      onCompleted?.();
      onOpenChange?.(false);
    } catch (error) {
      setSubmissionError(
        error instanceof Error ? error.message : "Your profile could not be saved. Please retry.",
      );
    } finally {
      submissionInFlight.current = false;
      setSubmitting(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && requiredCompletion) return;
    onOpenChange?.(nextOpen);
  }

  const busy = submitting || account.busy;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        hideClose={requiredCompletion}
        className="max-h-[92svh] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto rounded-2xl border-primary/30 bg-[linear-gradient(150deg,var(--background),color-mix(in_oklab,var(--primary)_7%,var(--background)))] p-0"
        onEscapeKeyDown={(event) => {
          if (requiredCompletion) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (requiredCompletion) event.preventDefault();
        }}
      >
        <div className="border-b border-border px-5 pb-5 pt-6 sm:px-8 sm:pt-8">
          <DialogHeader>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary">
              <UserRoundCheck aria-hidden="true" />
            </div>
            <DialogTitle className="font-display text-3xl text-foreground sm:text-4xl">
              {requiredCompletion ? "Complete your CEREBREXIA profile" : "Edit your profile"}
            </DialogTitle>
            <DialogDescription className="max-w-xl pt-2 leading-relaxed">
              These details connect your Delegate Registration and QR pass to your secure Google
              account. Every field is required.
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={submit} noValidate className="space-y-5 px-5 pb-6 sm:px-8 sm:pb-8">
          <ProfileField label="Full name" error={errors.fullName} htmlFor="profile-full-name">
            <Input
              id="profile-full-name"
              value={form.fullName}
              autoComplete="name"
              maxLength={120}
              required
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? "profile-full-name-error" : undefined}
              onChange={(event) => updateField("fullName", event.target.value)}
              className="mt-2 min-h-12 bg-background/70"
            />
          </ProfileField>

          <ProfileField label="Google email" htmlFor="profile-email">
            <Input
              id="profile-email"
              value={account.user?.email ?? account.profile?.email ?? ""}
              readOnly
              aria-readonly="true"
              autoComplete="email"
              className="mt-2 min-h-12 bg-secondary/45 text-muted-foreground"
            />
            <p className="mt-2 text-xs text-muted-foreground">
              This verified email comes from Google and cannot be edited here.
            </p>
          </ProfileField>

          <div className="grid gap-5 sm:grid-cols-2">
            <ProfileField
              label="College or institution"
              error={errors.college}
              htmlFor="profile-college"
            >
              <Input
                id="profile-college"
                value={form.college}
                autoComplete="organization"
                maxLength={200}
                required
                aria-invalid={Boolean(errors.college)}
                aria-describedby={errors.college ? "profile-college-error" : undefined}
                onChange={(event) => updateField("college", event.target.value)}
                className="mt-2 min-h-12 bg-background/70"
              />
            </ProfileField>

            <ProfileField label="Year of study" error={errors.yearOfStudy} htmlFor="profile-year">
              <select
                id="profile-year"
                value={form.yearOfStudy}
                required
                aria-invalid={Boolean(errors.yearOfStudy)}
                aria-describedby={errors.yearOfStudy ? "profile-year-error" : undefined}
                onChange={(event) =>
                  updateField("yearOfStudy", event.target.value as ProfileInput["yearOfStudy"])
                }
                className="mt-2 min-h-12 w-full rounded-md border border-input bg-background/70 px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {PROFILE_YEAR_OPTIONS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </ProfileField>
          </div>

          <ProfileField label="City" error={errors.city} htmlFor="profile-city">
            <Input
              id="profile-city"
              value={form.city}
              autoComplete="address-level2"
              maxLength={120}
              required
              aria-invalid={Boolean(errors.city)}
              aria-describedby={errors.city ? "profile-city-error" : undefined}
              onChange={(event) => updateField("city", event.target.value)}
              className="mt-2 min-h-12 bg-background/70"
            />
          </ProfileField>

          {submissionError || account.error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {submissionError || account.error}
            </p>
          ) : null}

          <DialogFooter className="gap-3 border-t border-border pt-5 sm:items-center sm:justify-between sm:space-x-0">
            <p className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-primary" /> Saved securely to
              your account
            </p>
            <Button type="submit" size="lg" disabled={busy} className="min-h-12 px-6">
              {busy ? <LoadingOrb /> : null}
              {busy ? "Saving profile…" : requiredCompletion ? "Save and continue" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ProfileField({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
