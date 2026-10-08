import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  RegistrationCelebration,
  type RegistrationCompletion,
} from "@/components/registration/RegistrationCelebration";
import {
  ArrowRight,
  BadgeCheck,
  BedDouble,
  Check,
  ChevronDown,
  CircleUserRound,
  Crown,
  CreditCard,
  LockKeyhole,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  TicketCheck,
  X,
} from "lucide-react";

import cerebrexiaAvatar from "@/assets/cerebrexia-avatar-royal-384.png";
import { DelegatePassCard } from "@/components/auth/DelegatePassCard";
import { GoogleSignInCard } from "@/components/auth/GoogleSignInCard";
import { ProfileCompletionDialog } from "@/components/auth/ProfileCompletionDialog";
import {
  CheckoutHeader,
  CheckoutPassChoice,
  CheckoutTicket,
  CheckoutTotal,
  type CheckoutPreviewProps,
} from "@/components/registration/CheckoutDesign";
import { CheckoutEvents } from "@/components/registration/CheckoutEvents";
import { Button } from "@/components/ui/button";
import { LoadingOrb } from "@/components/ui/loading-orb";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DELEGATE_REGISTRATION_FEE_INR,
  DELEGATE_REGISTRATION_TYPE,
  DELEGATE_AND_EVENTS_REGISTRATION_TYPE,
  EVENT_PARTICIPANT_REGISTRATION_TYPE,
  registrationTypeForSelection,
  type RegistrationProductType,
} from "@/config/delegate-registration";
import {
  eventCatalogue,
  eventParticipationFee,
  PREMIUM_EVENT_FEE_INR,
  STANDARD_EVENT_FEE_INR,
  type CatalogueEvent,
} from "@/data/eventCatalogue";
import { fest } from "@/data/festData";
import { useCerebrexiaAccount, type CerebrexiaAccount } from "@/hooks/use-cerebrexia-account";
import { useEventBasket } from "@/hooks/use-event-basket";
import {
  applyBasketChanges,
  getEventBasketSnapshot,
  syncRegistrationEventBasket,
  validBasketIds,
} from "@/lib/event-basket";
import { isValidParticipantPhone, normalizeParticipantPhone } from "@/lib/participant-phone";
import {
  getMyDelegateRegistration,
  submitRegistration,
  validateRegistrationCoupon,
  verifyRazorpayPayment,
} from "@/lib/payment.functions";

const EVENT_SELECTION_STORAGE_PREFIX = "cerebrexia.registration-events.";
const DELEGATE_SELECTION_STORAGE_PREFIX = "cerebrexia.registration-delegate-pass.";
const BOOKING_INTENT_STORAGE_PREFIX = "cerebrexia.registration-intent.";

const eventImageModules = import.meta.glob<{ default: string }>("@/assets/events/*.jpg", {
  eager: true,
});

const eventImage: Record<string, string> = Object.fromEntries(
  Object.entries(eventImageModules).map(([path, mod]) => [
    path
      .split("/")
      .pop()!
      .replace(/\.jpg$/, ""),
    mod.default,
  ]),
);

const LOCAL_BUILDER_PREVIEW_ACCOUNT: CerebrexiaAccount = {
  status: "signed-in",
  user: {
    id: "local-registration-builder-preview",
    email: "delegate.preview@example.com",
    fullName: "Aarav Sharma",
    profileImageUrl: null,
  },
  profile: {
    id: "local-registration-builder-preview",
    email: "delegate.preview@example.com",
    fullName: "Aarav Sharma",
    profileImageUrl: null,
    college: "IGIMS Patna",
    yearOfStudy: "Third Year",
    city: "Patna",
    createdAt: "2026-08-03T00:00:00.000Z",
    updatedAt: "2026-08-03T00:00:00.000Z",
  },
  registration: null,
  registrations: [],
  error: null,
  busy: false,
  profileComplete: true,
  signInWithGoogle: async () => {},
  signOut: async () => {},
  saveProfile: async () => {},
  refresh: async () => {},
};

type CheckoutResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  image?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  retry?: { enabled: boolean };
  handler: (response: CheckoutResponse) => void | Promise<void>;
  modal?: { ondismiss?: () => void; escape?: boolean; confirm_close?: boolean };
};

type RazorpayFailureResponse = {
  error?: {
    description?: string;
    reason?: string;
  };
};

type RazorpayInstance = {
  open: () => void;
  on?: (event: "payment.failed", callback: (response: RazorpayFailureResponse) => void) => void;
};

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

type SelectedEventSummary = {
  id: string;
  name: string;
  category: string;
  fee: number;
};

type AuthoritativePricing = {
  registrationType: RegistrationProductType;
  delegatePassIncluded: boolean;
  selectedEvents: SelectedEventSummary[];
  subtotal: number;
  discountAmount: number;
  amountDue: number;
  paymentStatus: string;
  delegateId: string | null;
};

type CouponState = "idle" | "applying" | "applied" | "error";
type RegistrationStep = 1 | 2 | 3;

type ConfiguredCheckout = {
  configured: true;
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
    turnstile?: TurnstileApi;
  }
}

let razorpayScriptPromise: Promise<void> | null = null;
let turnstileScriptPromise: Promise<void> | null = null;

function loadExternalScript(id: string, src: string) {
  const existing = document.getElementById(id) as HTMLScriptElement | null;
  if (existing?.dataset.loaded === "true") return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    const script = existing ?? document.createElement("script");
    const complete = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    script.addEventListener("load", complete, { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("A secure payment resource could not be loaded.")),
      { once: true },
    );
    if (!existing) {
      script.id = id;
      script.src = src;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

function loadRazorpayCheckout() {
  razorpayScriptPromise ??= loadExternalScript(
    "cerebrexia-razorpay-checkout",
    "https://checkout.razorpay.com/v1/checkout.js",
  );
  return razorpayScriptPromise;
}

function loadTurnstile() {
  turnstileScriptPromise ??= loadExternalScript(
    "cerebrexia-turnstile",
    "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
  );
  return turnstileScriptPromise;
}

export function RegistrationForm({
  localPreview = false,
  startNewPass = false,
}: {
  localPreview?: boolean;
  startNewPass?: boolean;
}) {
  const authenticatedAccount = useCerebrexiaAccount("/register");
  const account =
    import.meta.env.DEV && localPreview ? LOCAL_BUILDER_PREVIEW_ACCOUNT : authenticatedAccount;
  const eventBasket = useEventBasket();
  const [editingProfile, setEditingProfile] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedRefund, setAcceptedRefund] = useState(false);
  const [acceptedConsent, setAcceptedConsent] = useState(false);
  const [phone, setPhone] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [phoneConfirmed, setPhoneConfirmed] = useState(false);
  const [delegatePassIncluded, setDelegatePassIncluded] = useState(true);
  const [selectedEventIds, setSelectedEventIds] = useState<string[]>([]);
  const [selectionReady, setSelectionReady] = useState(false);
  const [selectionOwner, setSelectionOwner] = useState("");
  const basketSyncRef = useRef<{ owner: string; ids: string; snapshot: string } | null>(null);
  const [eventQuery, setEventQuery] = useState("");
  const [eventCategory, setEventCategory] = useState<string>("All");
  const [activeStep, setActiveStep] = useState<RegistrationStep>(2);
  const [builderReviewed, setBuilderReviewed] = useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponState, setCouponState] = useState<CouponState>("idle");
  const [couponMessage, setCouponMessage] = useState("");
  const [authoritativePricing, setAuthoritativePricing] = useState<AuthoritativePricing | null>(
    null,
  );
  const [turnstileToken, setTurnstileToken] = useState("");
  const [runtimeTurnstileSiteKey, setRuntimeTurnstileSiteKey] = useState("");
  const [challengeVersion, setChallengeVersion] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [delegatePassReminderOpen, setDelegatePassReminderOpen] = useState(false);
  const [completion, setCompletion] = useState<RegistrationCompletion | null>(null);
  const [creatingAdditionalPass, setCreatingAdditionalPass] = useState(false);
  const [bookingIntentId, setBookingIntentId] = useState("");
  const phoneOwnerRef = useRef<string | null>(null);
  const couponRequestVersion = useRef(0);
  const delegatePassReminderAcknowledgedRef = useRef(false);
  const startNewPassHandledRef = useRef(false);
  const activeRegistration = creatingAdditionalPass ? null : account.registration;
  const bundledTurnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? "";
  const turnstileSiteKey = bundledTurnstileSiteKey || runtimeTurnstileSiteKey;
  const handleChallengeError = useCallback(() => {
    setError("The security check could not be completed. Please retry.");
  }, []);

  useEffect(() => {
    if (bundledTurnstileSiteKey || account.status !== "signed-in" || localPreview) return;
    let active = true;
    void getMyDelegateRegistration()
      .then((configuration) => {
        if (active) setRuntimeTurnstileSiteKey(configuration.turnstileSiteKey.trim());
      })
      .catch(() => {
        // Keep the checkout fail-closed. The UI explains that registration
        // security is unavailable instead of bypassing server verification.
      });
    return () => {
      active = false;
    };
  }, [account.status, bundledTurnstileSiteKey, localPreview]);

  const accountRegistrationPricing = useMemo(
    () => readAuthoritativePricing(activeRegistration),
    [activeRegistration],
  );

  useEffect(() => {
    const userId = account.user?.id;
    if (!userId || typeof window === "undefined") {
      setBookingIntentId("");
      return;
    }
    if (!creatingAdditionalPass && activeRegistration?.bookingIntentId) {
      setBookingIntentId(activeRegistration.bookingIntentId);
      return;
    }
    if (bookingIntentId) return;
    const storageKey = `${BOOKING_INTENT_STORAGE_PREFIX}${userId}`;
    const saved = window.sessionStorage.getItem(storageKey);
    const intent = isUuid(saved) ? saved : window.crypto.randomUUID();
    window.sessionStorage.setItem(storageKey, intent);
    setBookingIntentId(intent);
  }, [
    account.user?.id,
    activeRegistration?.bookingIntentId,
    bookingIntentId,
    creatingAdditionalPass,
  ]);

  useEffect(() => {
    const ownerId = account.user?.id
      ? `${account.user.id}:${bookingIntentId || activeRegistration?.bookingIntentId || "new"}`
      : null;
    if (phoneOwnerRef.current === ownerId) return;

    phoneOwnerRef.current = ownerId;
    const savedPhone = readStringProperty(activeRegistration, "phone");
    setPhone(savedPhone);
    setPhoneConfirmed(Boolean(savedPhone && isValidParticipantPhone(savedPhone)));
    setActiveStep(2);
    setPhoneTouched(false);
  }, [account.user?.id, activeRegistration, bookingIntentId]);

  useEffect(() => {
    const userId = account.user?.id;
    if (!userId || typeof window === "undefined") {
      setSelectionReady(false);
      setSelectionOwner("");
      return;
    }

    setSelectionOwner(`${userId}.${bookingIntentId || "new"}`);

    const persistedIds = readSelectedEventIds(activeRegistration);
    if (activeRegistration) {
      setSelectedEventIds(persistedIds);
      setDelegatePassIncluded(readDelegatePassIncluded(activeRegistration));
      setSelectionReady(true);
      return;
    }

    try {
      const storageSuffix = `${userId}.${bookingIntentId || "new"}`;
      const raw = window.sessionStorage.getItem(
        `${EVENT_SELECTION_STORAGE_PREFIX}${storageSuffix}`,
      );
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      setSelectedEventIds(sanitizeEventIds(parsed));
      setDelegatePassIncluded(
        window.sessionStorage.getItem(`${DELEGATE_SELECTION_STORAGE_PREFIX}${storageSuffix}`) !==
          "false",
      );
    } catch {
      setSelectedEventIds([]);
      setDelegatePassIncluded(true);
    }
    setSelectionReady(true);
  }, [account.user?.id, activeRegistration, bookingIntentId]);

  useEffect(() => {
    const userId = account.user?.id;
    if (
      !selectionReady ||
      !userId ||
      !bookingIntentId ||
      selectionOwner !== `${userId}.${bookingIntentId}` ||
      typeof window === "undefined"
    )
      return;
    try {
      const storageSuffix = `${userId}.${bookingIntentId || "new"}`;
      window.sessionStorage.setItem(
        `${EVENT_SELECTION_STORAGE_PREFIX}${storageSuffix}`,
        JSON.stringify(selectedEventIds),
      );
      window.sessionStorage.setItem(
        `${DELEGATE_SELECTION_STORAGE_PREFIX}${storageSuffix}`,
        String(delegatePassIncluded),
      );
    } catch {
      // Registration remains usable if private browsing blocks session storage.
    }
  }, [
    account.user?.id,
    bookingIntentId,
    delegatePassIncluded,
    selectedEventIds,
    selectionReady,
    selectionOwner,
  ]);

  const selectedEvents = useMemo(() => {
    const selected = new Set(selectedEventIds);
    return eventCatalogue
      .filter((event) => selected.has(event.id))
      .map((event) => eventSummary(event));
  }, [selectedEventIds]);

  const filteredEvents = useMemo(() => {
    const query = eventQuery.trim().toLowerCase();
    return eventCatalogue.filter(
      (event) =>
        (eventCategory === "All" || event.category === eventCategory) &&
        (!query ||
          event.name.toLowerCase().includes(query) ||
          event.description.toLowerCase().includes(query)),
    );
  }, [eventCategory, eventQuery]);

  const baseFee = DELEGATE_REGISTRATION_FEE_INR ?? 0;
  const eventFees = selectedEvents.reduce((total, event) => total + event.fee, 0);
  const localSubtotal = (delegatePassIncluded ? baseFee : 0) + eventFees;
  const localRegistrationType = registrationTypeForSelection(
    delegatePassIncluded,
    selectedEvents.length,
  );
  const currentPaymentStatus =
    authoritativePricing?.paymentStatus ?? activeRegistration?.paymentStatus ?? "not_started";
  const registrationComplete =
    !creatingAdditionalPass &&
    (currentPaymentStatus === "paid" || currentPaymentStatus === "test_paid");
  const effectivePricing = authoritativePricing ??
    (registrationComplete ? accountRegistrationPricing : null) ?? {
      registrationType: localRegistrationType,
      delegatePassIncluded,
      selectedEvents,
      subtotal: localSubtotal,
      discountAmount: 0,
      amountDue: localSubtotal,
      paymentStatus: activeRegistration?.paymentStatus ?? "not_started",
      delegateId: activeRegistration?.delegateId ?? null,
    };
  const previewEvents =
    authoritativePricing || registrationComplete ? effectivePricing.selectedEvents : selectedEvents;
  const paymentConfirmed = currentPaymentStatus === "paid";
  const demoConfirmed = effectivePricing.paymentStatus === "test_paid";
  const feeAnnounced = DELEGATE_REGISTRATION_FEE_INR !== null;
  const securityReady = Boolean(turnstileSiteKey);
  const phoneValid = isValidParticipantPhone(phone);
  const couponApplied = couponState === "applied";
  const couponPending = Boolean(couponCode.trim()) && !couponApplied;
  const profileComplete = account.profileComplete && Boolean(account.profile);
  const hasProductSelection = delegatePassIncluded || selectedEvents.length > 0;
  const canSubmit =
    !(import.meta.env.DEV && localPreview) &&
    profileComplete &&
    feeAnnounced &&
    securityReady &&
    hasProductSelection &&
    phoneValid &&
    phoneConfirmed &&
    (!couponCode.trim() || couponApplied) &&
    acceptedTerms &&
    acceptedRefund &&
    acceptedConsent &&
    Boolean(turnstileToken) &&
    Boolean(bookingIntentId) &&
    !submitting &&
    couponState !== "applying" &&
    !registrationComplete;
  const submitBlockers = registrationComplete
    ? []
    : [
        !profileComplete ? "complete your delegate profile" : null,
        !hasProductSelection ? "choose the Delegate Pass or at least one event" : null,
        !phoneValid || !phoneConfirmed ? "confirm your mobile number in Your details" : null,
        couponCode.trim() && !couponApplied ? "select Apply beside the coupon code" : null,
        !acceptedTerms ? "accept the Terms and Conditions" : null,
        !acceptedRefund ? "accept the Refund Policy" : null,
        !acceptedConsent ? "accept the Privacy Policy consent" : null,
        !securityReady
          ? "wait for registration security to become available"
          : !turnstileToken
            ? "complete the Cloudflare security check"
            : null,
        !bookingIntentId ? "wait for the secure booking session to finish loading" : null,
      ].filter((item): item is string => Boolean(item));

  function resetChallenge() {
    setTurnstileToken("");
    setChallengeVersion((current) => current + 1);
  }

  function changeSelection(eventId: string) {
    if (registrationComplete) return;
    setBuilderReviewed(false);
    couponRequestVersion.current += 1;
    setAuthoritativePricing(null);
    setNotice("");
    setCouponState("idle");
    setCouponMessage(
      couponCode.trim() ? "Your event selection changed. Apply the coupon again." : "",
    );
    setSelectedEventIds((current) =>
      current.includes(eventId)
        ? current.filter((selectedId) => selectedId !== eventId)
        : [...current, eventId],
    );
  }

  function changeDelegatePass() {
    if (registrationComplete) return;
    setBuilderReviewed(false);
    couponRequestVersion.current += 1;
    setAuthoritativePricing(null);
    setNotice("");
    setCouponState("idle");
    setCouponMessage(
      couponCode.trim() ? "Your pass selection changed. Apply the coupon again." : "",
    );
    setDelegatePassIncluded((current) => !current);
  }

  function invalidateCoupon(message = "") {
    couponRequestVersion.current += 1;
    setAuthoritativePricing(null);
    setCouponState("idle");
    setCouponMessage(couponCode.trim() ? message : "");
  }

  function goToRegistrationStep(step: RegistrationStep) {
    if ((step === 1 || step === 3) && !hasProductSelection) return;
    if (step === 3 && !phoneConfirmed) return;
    if (step === 1 || step === 3) setBuilderReviewed(true);
    setActiveStep(step);
    window.requestAnimationFrame(() => {
      document.querySelector(".registration-progress")?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    });
  }

  async function applyCoupon() {
    if (couponState === "applying" || couponState === "applied" || registrationComplete) return;
    const code = couponCode.trim();
    if (!code) {
      setCouponState("error");
      setCouponMessage("Enter a coupon code before applying it.");
      return;
    }
    if (import.meta.env.DEV && localPreview) {
      setCouponState("error");
      setCouponMessage("Secure coupon validation requires a signed-in account.");
      return;
    }

    const requestVersion = ++couponRequestVersion.current;
    setCouponState("applying");
    setCouponMessage("Validating securely…");
    setError("");
    setNotice("");
    try {
      const pricing = await validateRegistrationCoupon({
        data: { couponCode: code, delegatePassIncluded, selectedEventIds },
      });
      if (couponRequestVersion.current !== requestVersion) return;
      setAuthoritativePricing({
        registrationType: pricing.registrationType,
        delegatePassIncluded: pricing.delegatePassIncluded,
        selectedEvents: pricing.selectedEvents,
        subtotal: pricing.subtotal,
        discountAmount: pricing.discountAmount,
        amountDue: pricing.amountDue,
        paymentStatus: activeRegistration?.paymentStatus ?? "pending",
        delegateId: activeRegistration?.delegateId ?? null,
      });
      setCouponState("applied");
      setCouponMessage("Coupon applied securely. It will be revalidated at confirmation.");
    } catch (couponError) {
      if (couponRequestVersion.current !== requestVersion) return;
      setAuthoritativePricing(null);
      setCouponState("error");
      setCouponMessage(
        couponError instanceof Error
          ? couponError.message
          : "The coupon could not be applied. Check the code or continue without a coupon.",
      );
    }
  }

  async function beginPayment() {
    if (!canSubmit || !account.profile) return;
    setSubmitting(true);
    setError("");
    setNotice("");

    let checkoutOpened = false;
    try {
      const result = await submitRegistration({
        data: {
          bookingIntentId,
          phone,
          delegatePassIncluded,
          selectedEventIds,
          couponCode: couponCode.trim(),
          acceptedTerms: true,
          acceptedRefund: true,
          acceptedConsent: true,
          turnstileToken,
        },
      });

      const responsePricing = readAuthoritativePricing(result.registration);
      if (responsePricing) setAuthoritativePricing(responsePricing);
      await account.refresh();

      if (result.registration.paymentStatus === "paid") {
        const complimentary = responsePricing?.amountDue === 0;
        setCompletion({
          bookingIntentId,
          kind: complimentary ? "complimentary" : "payment",
          registrationType: responsePricing?.registrationType ?? localRegistrationType,
          delegateId: responsePricing?.delegateId ?? null,
          amountDue: responsePricing?.amountDue ?? 0,
        });
        setNotice(
          complimentary
            ? "Complimentary registration confirmed — ₹0 due. Your Delegate ID and QR pass are ready."
            : "Payment verified. Your Delegate ID and QR pass are now active in Profile.",
        );
        setCreatingAdditionalPass(false);
        resetChallenge();
        return;
      }
      if (result.registration.paymentStatus === "test_paid") {
        setCompletion({
          bookingIntentId,
          kind: "demo",
          registrationType: responsePricing?.registrationType ?? localRegistrationType,
          delegateId: responsePricing?.delegateId ?? null,
          amountDue: responsePricing?.amountDue ?? 0,
        });
        setNotice("Demo registration confirmed. DEMO PASS — NOT VALID FOR ENTRY.");
        setCreatingAdditionalPass(false);
        resetChallenge();
        return;
      }

      const checkout = configuredCheckout(result.payment);
      if (!checkout) {
        setNotice(
          readBooleanProperty(result.payment, "processing")
            ? "A payment order is already being prepared. Wait a moment, then try again."
            : "Online payment is not available yet. No confirmed pass has been created.",
        );
        resetChallenge();
        return;
      }

      await loadRazorpayCheckout();
      if (!window.Razorpay) throw new Error("Secure checkout could not be opened.");

      let providerFailureMessage = "";
      const razorpayCheckout = new window.Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency,
        order_id: checkout.orderId,
        name: fest.name,
        description: `${fest.name} 2026 ${result.registration.registrationType}`,
        image: new URL(cerebrexiaAvatar, window.location.href).toString(),
        prefill: {
          name: account.profile.fullName,
          email: account.profile.email,
          contact: normalizeParticipantPhone(phone),
        },
        theme: { color: "#d3263f" },
        retry: { enabled: true },
        handler: async (response) => {
          setSubmitting(true);
          setError("");
          try {
            const verification = await verifyRazorpayPayment({
              data: {
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              },
            });
            if (!verification.ok) throw new Error(verification.message);
            await account.refresh();
            // The order response is still "pending" at this point. Release that
            // snapshot so the freshly loaded, server-verified registration drives
            // the completed ticket immediately without requiring a page reload.
            setAuthoritativePricing(null);
            setCompletion({
              bookingIntentId,
              kind: verification.testMode ? "demo" : "payment",
              registrationType: responsePricing?.registrationType ?? localRegistrationType,
              delegateId: responsePricing?.delegateId ?? null,
              amountDue: responsePricing?.amountDue ?? checkout.amount / 100,
            });
            setNotice(
              verification.testMode
                ? "Demo payment verified. DEMO PASS — NOT VALID FOR ENTRY."
                : "Payment verified. Your Delegate ID and QR pass are now active in Profile.",
            );
            setCreatingAdditionalPass(false);
          } catch (verificationError) {
            setError(
              verificationError instanceof Error
                ? verificationError.message
                : "Payment could not be verified. Keep the payment reference and contact support.",
            );
          } finally {
            setSubmitting(false);
            resetChallenge();
          }
        },
        modal: {
          escape: true,
          confirm_close: true,
          ondismiss: () => {
            setSubmitting(false);
            if (providerFailureMessage) {
              setError(providerFailureMessage);
              setNotice(
                "No payment was confirmed and your QR remains locked. You can retry safely.",
              );
            } else {
              setNotice(
                "Payment was cancelled. Your QR remains locked and you can safely try again.",
              );
            }
            resetChallenge();
          },
        },
      });
      razorpayCheckout.on?.("payment.failed", (failure) => {
        const providerDescription = failure.error?.description?.trim();
        const providerReason = failure.error?.reason?.trim();
        providerFailureMessage = (
          providerDescription ||
          providerReason ||
          "Razorpay could not complete this payment. Try another payment method or retry."
        ).slice(0, 240);
        setError(providerFailureMessage);
      });
      razorpayCheckout.open();
      checkoutOpened = true;
    } catch (paymentError) {
      setError(
        paymentError instanceof Error
          ? paymentError.message
          : "Registration payment could not be started. Please try again.",
      );
      resetChallenge();
    } finally {
      if (!checkoutOpened) setSubmitting(false);
    }
  }

  function requestFinalConfirmation() {
    if (!delegatePassIncluded && !delegatePassReminderAcknowledgedRef.current) {
      delegatePassReminderAcknowledgedRef.current = true;
      setDelegatePassReminderOpen(true);
      return;
    }
    void beginPayment();
  }

  function handleDelegatePassReminderOpenChange(open: boolean) {
    if (!open) delegatePassReminderAcknowledgedRef.current = true;
    setDelegatePassReminderOpen(open);
  }

  function addDelegatePassFromReminder() {
    delegatePassReminderAcknowledgedRef.current = true;
    setDelegatePassReminderOpen(false);
    changeDelegatePass();
    setNotice(
      couponCode.trim()
        ? "The Three-Day Delegate Pass was added. Review the updated total and apply your coupon again."
        : "The Three-Day Delegate Pass was added. Review the updated total before confirmation.",
    );
  }

  function continueWithoutDelegatePass() {
    delegatePassReminderAcknowledgedRef.current = true;
    setDelegatePassReminderOpen(false);
    void beginPayment();
  }

  const navigate = useNavigate();
  const closeCompletion = useCallback(() => {
    if (!completion) return;
    void navigate({
      to: "/profile",
      search: {
        preview: undefined,
        pass: completion.bookingIntentId ?? completion.delegateId ?? undefined,
      },
      hash: "ticket-wallet",
    });
  }, [completion, navigate]);

  const startAdditionalRegistration = useCallback(() => {
    const userId = account.user?.id;
    if (!userId || typeof window === "undefined") return;
    const nextIntent = window.crypto.randomUUID();
    window.sessionStorage.setItem(`${BOOKING_INTENT_STORAGE_PREFIX}${userId}`, nextIntent);
    setBookingIntentId(nextIntent);
    setCreatingAdditionalPass(true);
    setSelectedEventIds([]);
    setDelegatePassIncluded(true);
    setSelectionReady(true);
    setEventQuery("");
    setEventCategory("All");
    setActiveStep(2);
    setBuilderReviewed(false);
    setMobileSummaryOpen(false);
    setCouponCode("");
    setCouponState("idle");
    setCouponMessage("");
    setAuthoritativePricing(null);
    setPhone("");
    setPhoneConfirmed(false);
    setPhoneTouched(false);
    setAcceptedTerms(false);
    setAcceptedRefund(false);
    setAcceptedConsent(false);
    setNotice("New pass started. Complete this participant's details and selections.");
    setError("");
    setCompletion(null);
    delegatePassReminderAcknowledgedRef.current = false;
    resetChallenge();
    window.requestAnimationFrame(() => {
      document.getElementById("registration-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, [account.user?.id]);

  useEffect(() => {
    if (!startNewPass || startNewPassHandledRef.current || !account.registration || !account.user) {
      return;
    }
    startNewPassHandledRef.current = true;
    startAdditionalRegistration();
  }, [account.registration, account.user, startAdditionalRegistration, startNewPass]);

  useEffect(() => {
    if (account.status === "signed-out") {
      // Guest choices appear in the preview and survive the Google sign-in round trip.
      // Do not consume them until a real (or local design-preview) draft is ready.
      setSelectedEventIds(eventBasket.ids);
      return;
    }
    if (account.status !== "signed-in" || !account.user || submitting || completion) return;
    if (eventBasket.hasChanges && activeRegistration) {
      // Never add catalogue choices to an already-priced order or confirmed pass.
      // Reuse the existing new-pass workflow; no server write or charge occurs here.
      if (!startNewPass) startAdditionalRegistration();
      return;
    }
    if (registrationComplete) {
      if (!eventBasket.hasChanges) syncRegistrationEventBasket([], eventBasket.snapshot);
      return;
    }
    if (
      activeRegistration ||
      !selectionReady ||
      !bookingIntentId ||
      selectionOwner !== `${account.user.id}.${bookingIntentId}`
    )
      return;
    const currentIds = JSON.stringify(validBasketIds(selectedEventIds));
    const lastSync = basketSyncRef.current;
    const unchangedDraft = lastSync?.owner === selectionOwner && lastSync.ids === currentIds;
    const next =
      !eventBasket.hasChanges && unchangedDraft && lastSync.snapshot !== eventBasket.snapshot
        ? eventBasket.ids
        : applyBasketChanges(selectedEventIds, eventBasket.changes);
    if (JSON.stringify(next) !== currentIds) {
      setSelectedEventIds(next);
      setBuilderReviewed(false);
      couponRequestVersion.current += 1;
      setAuthoritativePricing(null);
      setCouponState("idle");
      setCouponMessage(
        couponCode.trim() ? "Your event selection changed. Apply the coupon again." : "",
      );
      setNotice(
        "Your Events page selections are now included. Review the updated total before confirming.",
      );
      return;
    }
    if (syncRegistrationEventBasket(selectedEventIds, eventBasket.snapshot)) {
      basketSyncRef.current = {
        owner: selectionOwner,
        ids: currentIds,
        snapshot: getEventBasketSnapshot(),
      };
    }
  }, [
    account.status,
    account.user,
    activeRegistration,
    bookingIntentId,
    completion,
    couponCode,
    eventBasket,
    registrationComplete,
    selectedEventIds,
    selectionOwner,
    selectionReady,
    startAdditionalRegistration,
    startNewPass,
    submitting,
  ]);

  const liveTicketPreview = (
    <LiveDelegatePassPreview
      name={account.profile?.fullName ?? "Your name"}
      college={account.profile?.college ?? "Your institution"}
      registrationType={effectivePricing.registrationType}
      delegatePassIncluded={effectivePricing.delegatePassIncluded}
      selectedEvents={previewEvents}
      amountDue={effectivePricing.amountDue}
      discountAmount={effectivePricing.discountAmount}
      couponPending={couponPending}
      delegateId={effectivePricing.delegateId ?? activeRegistration?.delegateId ?? null}
      confirmed={paymentConfirmed}
      demo={demoConfirmed}
    />
  );

  if (account.status === "loading") return <RegistrationLoading />;
  if (account.status === "signed-out" || account.status === "error") {
    return (
      <div className="checkout-redesign checkout-signed-out">
        <CheckoutHeader />
        <div className="checkout-welcome-layout">
          <div className="checkout-welcome-card">
            <GoogleSignInCard
              account={account}
              returnTo="/register"
              className="checkout-signin-google"
            />
            <DelegateRegistrationOverview />
          </div>
          <div className="checkout-welcome-ticket">
            {liveTicketPreview}
            <p className="checkout-preview-caption">One account. Every pass. Always with you.</p>
          </div>
        </div>
      </div>
    );
  }
  if (!account.user) return <RegistrationLoading />;

  return (
    <div className="checkout-redesign checkout-authenticated">
      <CheckoutHeader />
      <div className="checkout-configurator-shell">
        {import.meta.env.DEV && localPreview ? (
          <p className="checkout-local-note">Design preview · Sample data · No payments</p>
        ) : null}
        <ProfileCompletionDialog
          account={account}
          open={!profileComplete || editingProfile}
          onOpenChange={setEditingProfile}
          onCompleted={() => setEditingProfile(false)}
        />
        <DelegatePassReminderDialog
          open={delegatePassReminderOpen}
          onOpenChange={handleDelegatePassReminderOpenChange}
          onAddPass={addDelegatePassFromReminder}
          onContinue={continueWithoutDelegatePass}
        />
        <RegistrationCompletionDialog completion={completion} onClose={closeCompletion} />

        {!profileComplete || !account.profile ? (
          <section className="rounded-2xl border border-primary/35 bg-card p-7 text-center sm:p-10">
            <CircleUserRound aria-hidden="true" className="mx-auto h-10 w-10 text-primary" />
            <h2 className="mt-5 font-display text-3xl text-foreground">
              Complete your delegate profile
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Your required profile details connect this registration to your verified Google
              account.
            </p>
          </section>
        ) : (
          <>
            {account.registration && registrationComplete ? (
              <section aria-labelledby="confirmed-pass-heading" className="space-y-4">
                <div>
                  <p className="text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-primary">
                    Latest saved pass · {account.registrations.length} total
                  </p>
                  <h2
                    id="confirmed-pass-heading"
                    className="mt-2 font-display text-3xl text-foreground"
                  >
                    {demoConfirmed
                      ? "Organiser demo pass"
                      : `Confirmed ${account.registration.registrationType}`}
                  </h2>
                </div>
                {demoConfirmed ? (
                  <StatusMessage tone="warning">DEMO PASS — NOT VALID FOR ENTRY</StatusMessage>
                ) : null}
                <DelegatePassCard registration={account.registration} />
              </section>
            ) : null}

            {!registrationComplete ? (
              <>
                <div className={`checkout-workspace ${activeStep === 3 ? "is-review" : ""}`}>
                  <div className="checkout-flow registration-configurator-flow">
                    <RegistrationProgress
                      activeStep={activeStep}
                      phoneConfirmed={phoneConfirmed}
                      registrationBuilt={builderReviewed}
                      confirmed={registrationComplete}
                      hasProductSelection={hasProductSelection}
                      onStepChange={goToRegistrationStep}
                    />
                    <RegistrationWorkflowStep
                      step={1}
                      activeStep={activeStep}
                      complete={phoneConfirmed}
                      title="Your details"
                      summary={
                        phoneConfirmed
                          ? `${account.profile.fullName} · ${phone}`
                          : "Verify your registration details and mobile number"
                      }
                      onOpen={() => goToRegistrationStep(1)}
                    >
                      <ParticipantDetailsStep
                        profile={account.profile}
                        phone={phone}
                        phoneValid={phoneValid}
                        phoneTouched={phoneTouched}
                        phoneConfirmed={phoneConfirmed}
                        disabled={registrationComplete}
                        onEditProfile={() => setEditingProfile(true)}
                        onPhoneBlur={() => setPhoneTouched(true)}
                        onConfirmPhone={() => {
                          setPhoneTouched(true);
                          if (!phoneValid) return;
                          setPhoneConfirmed(true);
                          setError("");
                          setNotice(
                            "Mobile number confirmed. You can edit it before final confirmation.",
                          );
                        }}
                        onEditPhone={() => {
                          setPhoneConfirmed(false);
                          goToRegistrationStep(1);
                          setNotice("");
                          invalidateCoupon(
                            "Confirm the corrected mobile number, then apply the coupon again.",
                          );
                        }}
                        onPhoneChange={(value) => {
                          setPhone(value);
                          setPhoneConfirmed(false);
                          setError("");
                          setNotice("");
                          invalidateCoupon(
                            "Confirm the corrected mobile number, then apply the coupon again.",
                          );
                        }}
                      />
                      <div className="checkout-details-forward">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => goToRegistrationStep(2)}
                        >
                          Back to choices
                        </Button>
                        <Button
                          type="button"
                          disabled={!phoneConfirmed || !hasProductSelection}
                          onClick={() => goToRegistrationStep(3)}
                        >
                          Review & pay <ArrowRight aria-hidden="true" />
                        </Button>
                      </div>
                    </RegistrationWorkflowStep>

                    <RegistrationWorkflowStep
                      step={2}
                      activeStep={activeStep}
                      complete={builderReviewed}
                      title="Choose your access"
                      summary={`${delegatePassIncluded ? "Delegate Pass" : "Events only"} · ${selectedEvents.length} event${selectedEvents.length === 1 ? "" : "s"} · ${formatMoney(effectivePricing.amountDue)}`}
                      onOpen={() => goToRegistrationStep(2)}
                    >
                      <section className="registration-step-card registration-builder-card">
                        <div className="registration-compact-step-heading">
                          <div>
                            <h2>Choose your access</h2>
                          </div>
                          <span>
                            {selectedEvents.length + (delegatePassIncluded ? 1 : 0)} selected
                          </span>
                        </div>

                        <DelegatePassChoiceCard
                          selected={delegatePassIncluded}
                          disabled={registrationComplete}
                          onToggle={changeDelegatePass}
                        />

                        <EventParticipationPicker
                          query={eventQuery}
                          category={eventCategory}
                          filteredEvents={filteredEvents}
                          selectedEvents={selectedEvents}
                          selectedEventIds={selectedEventIds}
                          disabled={registrationComplete}
                          onQueryChange={setEventQuery}
                          onCategoryChange={setEventCategory}
                          onToggle={changeSelection}
                        />

                        <RegistrationStayNote />

                        <div className="registration-step-forward">
                          <div>
                            <span>Current total</span>
                            <strong>{formatMoney(effectivePricing.amountDue)}</strong>
                          </div>
                          <Button
                            type="button"
                            size="lg"
                            disabled={!hasProductSelection}
                            onClick={() => goToRegistrationStep(1)}
                          >
                            Continue to details <ArrowRight aria-hidden="true" />
                          </Button>
                        </div>
                        <p className="checkout-choice-note">
                          You can edit your choices later. One personal pass per booking.
                        </p>
                      </section>
                    </RegistrationWorkflowStep>

                    <RegistrationWorkflowStep
                      step={3}
                      activeStep={activeStep}
                      complete={false}
                      locked={!phoneConfirmed || !hasProductSelection}
                      title="Review and confirm"
                      summary={`${effectivePricing.registrationType} · ${formatMoney(effectivePricing.amountDue)}`}
                      onOpen={() => goToRegistrationStep(3)}
                    >
                      <div className="registration-final-review-layout">
                        <ReviewAndConfirm
                          previewOnly={import.meta.env.DEV && localPreview}
                          registrationType={effectivePricing.registrationType}
                          delegatePassIncluded={effectivePricing.delegatePassIncluded}
                          selectedEvents={selectedEvents}
                          subtotal={effectivePricing.subtotal}
                          discountAmount={effectivePricing.discountAmount}
                          amountDue={effectivePricing.amountDue}
                          couponCode={couponCode}
                          couponState={couponState}
                          couponMessage={couponMessage}
                          couponPending={couponPending}
                          disabled={registrationComplete}
                          acceptedTerms={acceptedTerms}
                          acceptedRefund={acceptedRefund}
                          acceptedConsent={acceptedConsent}
                          securityReady={securityReady}
                          turnstileSiteKey={turnstileSiteKey}
                          challengeVersion={challengeVersion}
                          submitting={submitting}
                          canSubmit={canSubmit}
                          submitBlockers={submitBlockers}
                          hasRegistration={Boolean(activeRegistration)}
                          notice={notice}
                          error={error || account.error || ""}
                          onCouponChange={(value) => {
                            couponRequestVersion.current += 1;
                            setCouponCode(value);
                            setAuthoritativePricing(null);
                            setCouponState("idle");
                            setCouponMessage("");
                            setNotice("");
                          }}
                          onApplyCoupon={() => void applyCoupon()}
                          onAcceptedTerms={setAcceptedTerms}
                          onAcceptedRefund={setAcceptedRefund}
                          onAcceptedConsent={setAcceptedConsent}
                          onTurnstileToken={setTurnstileToken}
                          onTurnstileError={handleChallengeError}
                          onSubmit={requestFinalConfirmation}
                        />
                      </div>
                    </RegistrationWorkflowStep>
                  </div>

                  <aside className="registration-order-summary-column">
                    {liveTicketPreview}
                    <RegistrationOrderSummary
                      delegatePassIncluded={effectivePricing.delegatePassIncluded}
                      selectedEvents={previewEvents}
                      subtotal={effectivePricing.subtotal}
                      discountAmount={effectivePricing.discountAmount}
                      amountDue={effectivePricing.amountDue}
                      couponPending={couponPending}
                      onReview={() => goToRegistrationStep(3)}
                      canReview={phoneConfirmed && hasProductSelection}
                    />
                  </aside>
                </div>

                <MobileRegistrationSummary
                  preview={liveTicketPreview}
                  showContinue={activeStep !== 3}
                  nextLabel={activeStep === 2 ? "Continue" : "Review & pay"}
                  canContinue={hasProductSelection && (activeStep === 2 || phoneConfirmed)}
                  onContinue={() => {
                    setMobileSummaryOpen(false);
                    goToRegistrationStep(activeStep === 2 ? 1 : 3);
                  }}
                  open={mobileSummaryOpen}
                  onOpenChange={setMobileSummaryOpen}
                  delegatePassIncluded={effectivePricing.delegatePassIncluded}
                  selectedEvents={previewEvents}
                  subtotal={effectivePricing.subtotal}
                  discountAmount={effectivePricing.discountAmount}
                  amountDue={effectivePricing.amountDue}
                  couponPending={couponPending}
                  onReview={() => {
                    setMobileSummaryOpen(false);
                    goToRegistrationStep(3);
                  }}
                  canReview={phoneConfirmed && hasProductSelection}
                />
              </>
            ) : (
              <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-5 sm:p-7">
                <div className="flex items-start gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-500">
                    <LockKeyhole aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-emerald-500">
                      Registration secured
                    </p>
                    <h3 className="mt-2 font-display text-2xl text-foreground">
                      Create another separate pass from this account
                    </h3>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                      Every completed booking receives its own Delegate ID, personal QR and
                      confirmation email. Repeated clicks cannot duplicate the same checkout, but
                      you can intentionally start another pass here.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <Button
                        type="button"
                        className="min-h-11"
                        onClick={startAdditionalRegistration}
                      >
                        <Plus aria-hidden="true" /> Create another pass
                      </Button>
                      <Button asChild variant="outline" className="min-h-11">
                        <Link to="/profile" search={{ preview: undefined }}>
                          View all passes in Profile
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function RegistrationWorkflowStep({
  step,
  activeStep,
  complete,
  locked = false,
  title,
  summary,
  onOpen,
  children,
}: {
  step: RegistrationStep;
  activeStep: RegistrationStep;
  complete: boolean;
  locked?: boolean;
  title: string;
  summary: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  const active = activeStep === step;

  return (
    <section
      className={`registration-workflow-step ${active ? "is-active" : "is-collapsed"}`}
      data-step={step}
    >
      {active ? (
        <div className="registration-workflow-step-content">{children}</div>
      ) : (
        <button
          type="button"
          disabled={locked}
          aria-expanded="false"
          onClick={onOpen}
          className="registration-workflow-step-summary"
        >
          <span className={`registration-workflow-step-number ${complete ? "is-complete" : ""}`}>
            {complete ? <Check aria-hidden="true" /> : step}
          </span>
          <span className="registration-workflow-step-label">
            <strong>{title}</strong>
            <small>{locked ? "Complete the previous step to continue" : summary}</small>
          </span>
          <span className="registration-workflow-step-action">
            {complete ? "Edit" : locked ? "Locked" : "Open"}
            <ChevronDown aria-hidden="true" />
          </span>
        </button>
      )}
    </section>
  );
}

function RegistrationOrderSummary(props: {
  delegatePassIncluded: boolean;
  selectedEvents: SelectedEventSummary[];
  subtotal: number;
  discountAmount: number;
  amountDue: number;
  couponPending: boolean;
  onReview?: () => void;
  canReview?: boolean;
  mobile?: boolean;
}) {
  return <CheckoutTotal {...props} />;
}

function MobileRegistrationSummary({
  open,
  onOpenChange,
  preview,
  onContinue,
  canContinue,
  nextLabel,
  showContinue,
  ...pricing
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preview: ReactNode;
  onContinue: () => void;
  canContinue: boolean;
  nextLabel: string;
  showContinue: boolean;
  delegatePassIncluded: boolean;
  selectedEvents: SelectedEventSummary[];
  subtotal: number;
  discountAmount: number;
  amountDue: number;
  couponPending: boolean;
  onReview: () => void;
  canReview: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {mounted
        ? createPortal(
            <div className="checkout-mobile-bar" role="region" aria-label="Registration total">
              <div>
                <img src={cerebrexiaAvatar} alt="" width={48} height={48} />
                <strong aria-live="polite" aria-atomic="true">
                  {formatMoney(pricing.amountDue)}
                </strong>
                <button
                  type="button"
                  onClick={() => onOpenChange(true)}
                  aria-haspopup="dialog"
                  aria-expanded={open}
                >
                  View BR
                </button>
              </div>
              {showContinue ? (
                <Button type="button" disabled={!canContinue} onClick={onContinue}>
                  {nextLabel}
                  <ArrowRight aria-hidden="true" />
                </Button>
              ) : (
                <span className="checkout-mobile-review-note">
                  Review your details
                  <br />
                  before confirming
                </span>
              )}
            </div>,
            document.body,
          )
        : null}
      <SheetContent side="bottom" className="checkout-ticket-sheet">
        <SheetHeader>
          <SheetTitle>BR — Basic Registration</SheetTitle>
          <SheetDescription>Updates with your choices. Not a confirmed pass.</SheetDescription>
        </SheetHeader>
        <div className="checkout-sheet-content">
          {preview}
          <RegistrationOrderSummary {...pricing} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ParticipantDetailsStep({
  profile,
  phone,
  phoneValid,
  phoneTouched,
  phoneConfirmed,
  disabled,
  onEditProfile,
  onPhoneBlur,
  onConfirmPhone,
  onEditPhone,
  onPhoneChange,
}: {
  profile: {
    fullName: string;
    email: string;
    profileImageUrl?: string | null;
    college: string;
    yearOfStudy: string;
    city: string;
  };
  phone: string;
  phoneValid: boolean;
  phoneTouched: boolean;
  phoneConfirmed: boolean;
  disabled: boolean;
  onEditProfile: () => void;
  onPhoneBlur: () => void;
  onConfirmPhone: () => void;
  onEditPhone: () => void;
  onPhoneChange: (value: string) => void;
}) {
  const phoneInputRef = useRef<HTMLInputElement>(null);

  function keepPhoneControlsVisible() {
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    window.requestAnimationFrame(() => {
      const controls = phoneInputRef.current?.closest(".checkout-phone-controls");
      const dock = document.querySelector(".checkout-mobile-bar");
      if (!controls || !dock) return;
      const rect = controls.getBoundingClientRect();
      const dockTop = dock.getBoundingClientRect().top;
      if (rect.bottom > dockTop - 16 || rect.top < 88) {
        // Keep both the input and its Confirm/Edit action clear of the fixed
        // mobile checkout bar. Immediate scrolling avoids a moving tap target.
        controls.scrollIntoView({ block: "center", behavior: "instant" });
      }
    });
  }

  function editPhone() {
    onEditPhone();
    window.requestAnimationFrame(() => {
      phoneInputRef.current?.focus();
      phoneInputRef.current?.select();
    });
  }

  return (
    <section className="registration-step-card rounded-2xl border border-border bg-card p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4 sm:gap-5">
          <ParticipantIdentityAvatar
            name={profile.fullName}
            imageUrl={profile.profileImageUrl ?? null}
          />
          <div className="min-w-0">
            <p className="text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-primary">
              Step 2 · Your details
            </p>
            <h2 className="mt-2 font-display text-3xl text-foreground sm:text-4xl">
              Your participant details
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Check your details, then confirm the mobile number for this booking.
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" disabled={disabled} onClick={onEditProfile}>
          Edit profile
        </Button>
      </div>

      <dl className="mt-6 grid gap-3 sm:grid-cols-2">
        <ReviewFact label="Full name" value={profile.fullName} />
        <ReviewFact label="Verified Google email" value={profile.email} />
        <ReviewFact label="College or institution" value={profile.college} />
        <ReviewFact label="Year of study" value={profile.yearOfStudy} />
        <ReviewFact label="City" value={profile.city} />
      </dl>
      <div
        className={`mt-3 rounded-xl border p-4 transition sm:p-5 ${
          phoneConfirmed
            ? "border-emerald-500/40 bg-emerald-500/5"
            : "border-primary/30 bg-primary/5"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="participant-phone"
            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-foreground"
          >
            <Phone aria-hidden="true" className="h-4 w-4 text-primary" />
            Participant mobile number <span className="text-primary">*</span>
          </label>
          {phoneConfirmed ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[0.52rem] font-semibold uppercase tracking-[0.16em] text-emerald-500">
              <Check aria-hidden="true" className="h-3.5 w-3.5" /> Confirmed
            </span>
          ) : null}
        </div>
        <div className="checkout-phone-controls">
          <Input
            ref={phoneInputRef}
            id="participant-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            maxLength={24}
            placeholder="e.g. 98765 43210"
            value={phone}
            readOnly={phoneConfirmed || disabled}
            aria-readonly={phoneConfirmed || disabled}
            aria-invalid={phoneTouched && !phoneValid}
            aria-describedby="participant-phone-help"
            onFocus={keepPhoneControlsVisible}
            onBlur={onPhoneBlur}
            onChange={(event) => onPhoneChange(event.target.value)}
            className={`min-w-0 flex-1 ${phoneConfirmed ? "border-emerald-500/35" : ""}`}
          />
          {!disabled ? (
            phoneConfirmed ? (
              <Button type="button" variant="outline" onClick={editPhone} className="sm:w-28">
                <Pencil aria-hidden="true" /> Edit
              </Button>
            ) : (
              <Button
                type="button"
                disabled={!phoneValid}
                onClick={onConfirmPhone}
                className="sm:w-32"
              >
                <Check aria-hidden="true" /> Confirm
              </Button>
            )
          ) : null}
        </div>
        <p
          id="participant-phone-help"
          aria-live="polite"
          className={`mt-2 text-xs leading-relaxed ${
            phoneTouched && !phoneValid
              ? "text-destructive"
              : phoneConfirmed
                ? "text-emerald-500"
                : "text-muted-foreground"
          }`}
        >
          {phoneTouched && !phoneValid
            ? "Enter a valid participant mobile number."
            : phoneConfirmed
              ? "Number confirmed. It stays private and off your QR."
              : "Used for registration support. Never displayed on your QR."}
        </p>
      </div>
    </section>
  );
}

function ParticipantIdentityAvatar({ name, imageUrl }: { name: string; imageUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  const source = imageUrl && !failed ? imageUrl : cerebrexiaAvatar;

  return (
    <span className="registration-participant-avatar" aria-hidden="true">
      <img
        src={source}
        alt=""
        width={96}
        height={96}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={imageUrl && !failed ? "is-profile-image" : "is-cerebrexia-avatar"}
      />
      <span>{name.trim().slice(0, 1).toUpperCase() || "C"}</span>
      <BadgeCheck />
    </span>
  );
}

function DelegatePassChoiceCard(props: {
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return <CheckoutPassChoice {...props} />;
}

function DelegatePassReminderDialog({
  open,
  onOpenChange,
  onAddPass,
  onContinue,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddPass: () => void;
  onContinue: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto border-accent/45 bg-[linear-gradient(145deg,var(--background),color-mix(in_oklab,var(--primary)_12%,var(--background)))] p-0">
        <div className="relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent/15 blur-3xl" />
          <DialogHeader className="relative pr-7 text-left">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-accent/45 bg-accent/10 text-accent">
              <Crown aria-hidden="true" className="h-5 w-5" />
            </div>
            <p className="text-[0.56rem] font-semibold uppercase tracking-[0.24em] text-primary">
              One quick reminder
            </p>
            <DialogTitle className="mt-2 font-display text-3xl leading-tight text-foreground sm:text-4xl">
              Are you sure you want to miss the Delegate Pass?
            </DialogTitle>
            <DialogDescription className="mt-3 text-sm leading-7">
              Your current registration includes individual events only. The flagship Three-Day
              Delegate Pass adds all festival days, all three Pronites and your complete delegate
              experience.
            </DialogDescription>
          </DialogHeader>

          <div className="relative mt-6 grid gap-2 sm:grid-cols-3">
            {["3 festival days", "3 Pronites", "Delegate QR identity"].map((item) => (
              <span
                key={item}
                className="flex items-center gap-2 rounded-xl border border-border bg-background/55 p-3 text-xs text-foreground"
              >
                <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-primary" />
                {item}
              </span>
            ))}
          </div>

          <p className="relative mt-5 text-xs leading-relaxed text-muted-foreground">
            The pass is optional. If event-only registration is what you want, continue without it —
            this reminder will not interrupt you again.
          </p>

          <DialogFooter className="relative mt-7 gap-3 sm:space-x-0">
            <Button type="button" variant="outline" onClick={onContinue} className="min-h-11">
              Continue with events only
            </Button>
            <Button type="button" onClick={onAddPass} className="min-h-11">
              <Plus aria-hidden="true" /> Add Delegate Pass
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RegistrationCompletionDialog({
  completion,
  onClose,
}: {
  completion: RegistrationCompletion | null;
  onClose: () => void;
}) {
  return completion ? (
    <RegistrationCelebration completion={completion} onContinue={onClose} />
  ) : null;
}

function EventParticipationPicker({
  query,
  category,
  filteredEvents,
  selectedEvents,
  selectedEventIds,
  disabled,
  onQueryChange,
  onCategoryChange,
  onToggle,
}: {
  query: string;
  category: string;
  filteredEvents: CatalogueEvent[];
  selectedEvents: SelectedEventSummary[];
  selectedEventIds: string[];
  disabled: boolean;
  onQueryChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onToggle: (eventId: string) => void;
}) {
  return (
    <CheckoutEvents
      query={query}
      category={category}
      filteredEvents={filteredEvents}
      selectedEvents={selectedEvents}
      selectedEventIds={selectedEventIds}
      disabled={disabled}
      onQueryChange={onQueryChange}
      onCategoryChange={onCategoryChange}
      onToggle={onToggle}
      images={eventImage}
    />
  );
}

function RegistrationStayNote() {
  return (
    <details className="checkout-stay">
      <summary>
        <BedDouble aria-hidden="true" />
        <strong>Accommodation</strong>
        <span>Optional</span>
        <ChevronDown aria-hidden="true" />
      </summary>
      <div>
        <p>
          Campus stay is arranged separately. Check eligibility and contact the accommodation team.
          No stay fee is added to this checkout.
        </p>
        <Button asChild type="button" variant="outline">
          <Link to="/accommodation">
            View stay information <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </details>
  );
}

function ReviewAndConfirm({
  previewOnly,
  registrationType,
  delegatePassIncluded,
  selectedEvents,
  subtotal,
  discountAmount,
  amountDue,
  couponCode,
  couponState,
  couponMessage,
  couponPending,
  disabled,
  acceptedTerms,
  acceptedRefund,
  acceptedConsent,
  securityReady,
  turnstileSiteKey,
  challengeVersion,
  submitting,
  canSubmit,
  submitBlockers,
  hasRegistration,
  notice,
  error,
  onCouponChange,
  onApplyCoupon,
  onAcceptedTerms,
  onAcceptedRefund,
  onAcceptedConsent,
  onTurnstileToken,
  onTurnstileError,
  onSubmit,
}: {
  previewOnly: boolean;
  registrationType: RegistrationProductType;
  delegatePassIncluded: boolean;
  selectedEvents: SelectedEventSummary[];
  subtotal: number;
  discountAmount: number;
  amountDue: number;
  couponCode: string;
  couponState: CouponState;
  couponMessage: string;
  couponPending: boolean;
  disabled: boolean;
  acceptedTerms: boolean;
  acceptedRefund: boolean;
  acceptedConsent: boolean;
  securityReady: boolean;
  turnstileSiteKey: string;
  challengeVersion: number;
  submitting: boolean;
  canSubmit: boolean;
  submitBlockers: string[];
  hasRegistration: boolean;
  notice: string;
  error: string;
  onCouponChange: (value: string) => void;
  onApplyCoupon: () => void;
  onAcceptedTerms: (value: boolean) => void;
  onAcceptedRefund: (value: boolean) => void;
  onAcceptedConsent: (value: boolean) => void;
  onTurnstileToken: (value: string) => void;
  onTurnstileError: () => void;
  onSubmit: () => void;
}) {
  const complimentary = couponState === "applied" && amountDue === 0;
  return (
    <section className="registration-step-card registration-checkout-card rounded-2xl border border-primary/35 bg-card p-5 shadow-[0_25px_70px_-52px_color-mix(in_oklab,var(--primary)_90%,transparent)] sm:p-8">
      <p className="text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-primary">
        Step 3 · Secure checkout
      </p>
      <h2 className="mt-2 font-display text-4xl text-foreground">Review and confirm</h2>

      <div className="mt-6 divide-y divide-border rounded-xl border border-border bg-background/40 px-4 sm:px-5">
        <PriceLine label="Registration product" value={registrationType} />
        {delegatePassIncluded ? (
          <PriceLine
            label="Three-Day Delegate Pass"
            value={formatMoney(DELEGATE_REGISTRATION_FEE_INR ?? 0)}
          />
        ) : null}
        {selectedEvents.map((event) => (
          <PriceLine key={event.id} label={event.name} value={formatMoney(event.fee)} compact />
        ))}
        <PriceLine label="Subtotal" value={formatMoney(subtotal)} />
        <PriceLine
          label="Coupon discount"
          value={discountAmount > 0 ? `−${formatMoney(discountAmount)}` : formatMoney(0)}
          accent={discountAmount > 0}
        />
        <PriceLine label="Total payable" value={formatMoney(amountDue)} total />
      </div>

      {!delegatePassIncluded && selectedEvents.length === 0 ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-amber-500/35 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-500"
        >
          Choose the Three-Day Delegate Pass, at least one event, or both before checkout.
        </p>
      ) : null}

      <div className="mt-6 rounded-xl border border-border bg-background/45 p-4">
        <label
          htmlFor="registration-coupon"
          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-foreground"
        >
          <Tag aria-hidden="true" className="h-4 w-4 text-primary" /> Coupon code (optional)
        </label>
        <div className="mt-3 flex min-w-0 gap-2">
          <Input
            id="registration-coupon"
            value={couponCode}
            disabled={disabled || couponState === "applying"}
            maxLength={64}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => onCouponChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onApplyCoupon();
              }
            }}
            placeholder="Enter coupon code"
            className="min-w-0 flex-1 uppercase"
          />
          <Button
            type="button"
            variant={couponState === "applied" ? "outline" : "default"}
            disabled={
              disabled ||
              !couponCode.trim() ||
              couponState === "applying" ||
              couponState === "applied"
            }
            onClick={onApplyCoupon}
            className="w-24 shrink-0 sm:w-28"
          >
            {couponState === "applying" ? (
              <LoadingOrb />
            ) : couponState === "applied" ? (
              <Check aria-hidden="true" />
            ) : (
              <Tag aria-hidden="true" />
            )}
            {couponState === "applying"
              ? "Checking"
              : couponState === "applied"
                ? "Applied"
                : "Apply"}
          </Button>
        </div>
        <p
          role={couponState === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`mt-2 text-xs leading-relaxed ${
            couponState === "error"
              ? "text-destructive"
              : couponState === "applied"
                ? "text-emerald-500"
                : "text-muted-foreground"
          }`}
        >
          {couponMessage ||
            (couponPending
              ? "Select Apply to validate this code securely."
              : "Discounts are calculated by the secure registration server.")}
        </p>
      </div>

      {!disabled ? (
        <div className="mt-6 space-y-3">
          <ConsentRow checked={acceptedTerms} onCheckedChange={onAcceptedTerms}>
            I accept the{" "}
            <Link to="/terms" className="text-accent underline underline-offset-4">
              Terms and Conditions
            </Link>
            .
          </ConsentRow>
          <ConsentRow checked={acceptedRefund} onCheckedChange={onAcceptedRefund}>
            I have read and accept the{" "}
            <Link to="/refund-policy" className="text-accent underline underline-offset-4">
              Refund Policy
            </Link>
            .
          </ConsentRow>
          <ConsentRow checked={acceptedConsent} onCheckedChange={onAcceptedConsent}>
            I consent to account, registration and payment-reference processing under the{" "}
            <Link to="/privacy-policy" className="text-accent underline underline-offset-4">
              Privacy Policy
            </Link>
            .
          </ConsentRow>

          {previewOnly ? (
            <p className="checkout-preview-payment-note" role="status">
              Design preview only. Payment and coupon validation are disabled here; your live
              checkout is unchanged.
            </p>
          ) : securityReady ? (
            <TurnstileChallenge
              key={challengeVersion}
              siteKey={turnstileSiteKey}
              onToken={onTurnstileToken}
              onError={onTurnstileError}
            />
          ) : (
            <p className="rounded-lg border border-amber-500/35 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-500">
              Registration security is being configured. Payment remains disabled.
            </p>
          )}

          <Button
            type="button"
            size="lg"
            disabled={!canSubmit}
            onClick={onSubmit}
            className="min-h-13 w-full text-xs font-semibold uppercase tracking-[0.18em]"
          >
            {submitting ? (
              <LoadingOrb />
            ) : complimentary ? (
              <TicketCheck aria-hidden="true" />
            ) : (
              <CreditCard aria-hidden="true" />
            )}
            {submitting
              ? complimentary
                ? "Confirming complimentary pass…"
                : "Preparing secure checkout…"
              : complimentary
                ? "Confirm complimentary registration"
                : hasRegistration
                  ? "Continue secure payment"
                  : "Continue to secure payment"}
          </Button>
          {!previewOnly && !canSubmit && !submitting && submitBlockers.length ? (
            <div
              role="status"
              className="rounded-lg border border-amber-500/30 bg-amber-500/[0.06] p-3 text-xs leading-relaxed text-amber-400"
            >
              <p className="font-semibold text-amber-300">
                {complimentary ? "Before confirming this ₹0 registration:" : "Before checkout:"}
              </p>
              <ul className="mt-2 space-y-1 pl-4">
                {submitBlockers.map((blocker) => (
                  <li key={blocker} className="list-disc">
                    {blocker}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : (
        <StatusMessage tone="success">
          This registration has already been securely confirmed and cannot be purchased again.
        </StatusMessage>
      )}

      {notice ? (
        <p
          role="status"
          className="mt-5 rounded-lg border border-accent/35 bg-accent/5 p-3 text-sm text-accent"
        >
          {notice}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="mt-5 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      <p className="mt-5 inline-flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <LockKeyhole aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />A QR pass
        activates only after server-side payment, a server-validated complimentary coupon or an
        authorised demo confirmation. Card and banking details are never stored by CEREBREXIA.
      </p>
    </section>
  );
}

function LiveDelegatePassPreview(props: CheckoutPreviewProps) {
  return <CheckoutTicket {...props} />;
}

function DelegateRegistrationOverview() {
  return (
    <section className="checkout-welcome-options" aria-label="Registration options">
      <div>
        <Crown aria-hidden="true" />
        <div>
          <h3>Three-Day Delegate Pass</h3>
          <p>All three days + all three Pronites</p>
        </div>
        <strong>
          {DELEGATE_REGISTRATION_FEE_INR === null
            ? "TBA"
            : formatMoney(DELEGATE_REGISTRATION_FEE_INR)}
        </strong>
      </div>
      <div>
        <Sparkles aria-hidden="true" />
        <div>
          <h3>Individual events</h3>
          <p>Choose events, the pass, or both.</p>
        </div>
        <strong>
          {formatMoney(STANDARD_EVENT_FEE_INR)}–{formatMoney(PREMIUM_EVENT_FEE_INR)}
        </strong>
      </div>
      <p>
        <ShieldCheck aria-hidden="true" /> Your confirmed tickets stay in My Pass.
      </p>
    </section>
  );
}

function RegistrationProgress({
  activeStep,
  phoneConfirmed,
  registrationBuilt,
  confirmed,
  hasProductSelection,
  onStepChange,
}: {
  activeStep: RegistrationStep;
  phoneConfirmed: boolean;
  registrationBuilt: boolean;
  confirmed: boolean;
  hasProductSelection: boolean;
  onStepChange: (step: RegistrationStep) => void;
}) {
  const steps = [
    { step: 2 as const, label: "Choose", done: registrationBuilt, locked: false },
    { step: 1 as const, label: "Your details", done: phoneConfirmed, locked: !hasProductSelection },
    {
      step: 3 as const,
      label: "Review & pay",
      done: confirmed,
      locked: !phoneConfirmed || !hasProductSelection,
    },
  ];
  return (
    <ol aria-label="Delegate Registration progress" className="registration-progress">
      {steps.map((item, index) => (
        <li key={item.step} className={activeStep === item.step ? "is-active" : ""}>
          <button
            type="button"
            disabled={item.locked}
            aria-current={activeStep === item.step ? "step" : undefined}
            onClick={() => onStepChange(item.step)}
          >
            <span className={item.done ? "is-complete" : ""}>
              {item.done ? <Check aria-hidden="true" /> : index + 1}
            </span>
            <strong>{item.label}</strong>
          </button>
        </li>
      ))}
    </ol>
  );
}

function ReviewFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-background/45 p-4">
      <dt className="text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">{label}</dt>
      <dd className="mt-2 break-words text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}

function PriceLine({
  label,
  value,
  compact = false,
  accent = false,
  total = false,
}: {
  label: string;
  value: string;
  compact?: boolean;
  accent?: boolean;
  total?: boolean;
}) {
  return (
    <div
      className={`flex items-start justify-between gap-4 ${
        compact ? "py-2.5 text-xs" : total ? "py-5 text-base" : "py-4 text-sm"
      }`}
    >
      <span className={total ? "font-semibold text-foreground" : "text-muted-foreground"}>
        {label}
      </span>
      <strong
        className={`shrink-0 text-right ${
          total
            ? "font-display text-2xl text-accent"
            : accent
              ? "text-emerald-500"
              : "text-foreground"
        }`}
      >
        {value}
      </strong>
    </div>
  );
}

function ConsentRow({
  checked,
  onCheckedChange,
  children,
}: {
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background/45 p-4 text-xs leading-relaxed text-muted-foreground">
      <Checkbox
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        className="mt-0.5"
      />
      <span>{children}</span>
    </label>
  );
}

function StatusMessage({
  tone,
  children,
}: {
  tone: "success" | "warning" | "info";
  children: React.ReactNode;
}) {
  const styles =
    tone === "success"
      ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-500"
      : tone === "warning"
        ? "border-amber-500/40 bg-amber-500/5 text-amber-500"
        : "border-primary/35 bg-primary/5 text-foreground";
  return (
    <p
      className={`mt-6 flex items-start gap-3 rounded-xl border p-4 text-sm leading-relaxed ${styles}`}
    >
      {tone === "success" ? (
        <ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
      ) : (
        <Sparkles aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
      )}
      {children}
    </p>
  );
}

function TurnstileChallenge({
  siteKey,
  onToken,
  onError,
}: {
  siteKey: string;
  onToken: (token: string) => void;
  onError: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let widgetId = "";
    onToken("");
    void loadTurnstile()
      .then(() => {
        if (!active || !container.current || !window.turnstile)
          throw new Error("Turnstile unavailable");
        widgetId = window.turnstile.render(container.current, {
          sitekey: siteKey,
          action: "delegate_registration",
          theme: "dark",
          callback: (token) => active && onToken(token),
          "expired-callback": () => active && onToken(""),
          "error-callback": () => {
            if (active) {
              onToken("");
              onError();
            }
          },
        });
      })
      .catch(() => {
        if (active) onError();
      });
    return () => {
      active = false;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [onError, onToken, siteKey]);

  return (
    <div
      ref={container}
      className="min-h-[65px] overflow-hidden rounded-lg"
      aria-label="Registration security check"
    />
  );
}

function RegistrationLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mx-auto flex min-h-72 max-w-xl flex-col items-center justify-center rounded-2xl border border-border bg-card p-8 text-center"
    >
      <LoadingOrb size={64} />
      <h2 className="mt-5 font-display text-3xl text-foreground">Loading Delegate Registration</h2>
      <p className="mt-3 text-sm text-muted-foreground">
        Checking your secure Google account and registration status…
      </p>
    </div>
  );
}

function eventSummary(event: CatalogueEvent): SelectedEventSummary {
  return {
    id: event.id,
    name: event.name,
    category: event.category,
    fee: eventParticipationFee(event),
  };
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.max(0, Number.isFinite(value) ? value : 0));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function readStringProperty(value: unknown, key: string) {
  const candidate = asRecord(value)?.[key];
  return typeof candidate === "string" ? candidate.trim() : "";
}

function isUuid(value: string | null): value is string {
  return Boolean(
    value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
  );
}

function readBooleanProperty(value: unknown, key: string) {
  return asRecord(value)?.[key] === true;
}

function readNumberProperty(value: unknown, key: string) {
  const candidate = asRecord(value)?.[key];
  return typeof candidate === "number" && Number.isFinite(candidate) ? candidate : null;
}

function readDelegatePassIncluded(value: unknown) {
  const explicitValue = asRecord(value)?.delegatePassIncluded;
  if (typeof explicitValue === "boolean") return explicitValue;
  return readStringProperty(value, "registrationType") !== EVENT_PARTICIPANT_REGISTRATION_TYPE;
}

function isRegistrationProductType(value: string): value is RegistrationProductType {
  return (
    value === DELEGATE_REGISTRATION_TYPE ||
    value === EVENT_PARTICIPANT_REGISTRATION_TYPE ||
    value === DELEGATE_AND_EVENTS_REGISTRATION_TYPE
  );
}

function sanitizeEventIds(value: unknown) {
  if (!Array.isArray(value)) return [];
  const known = new Set(eventCatalogue.map((event) => event.id));
  return [
    ...new Set(value.filter((item): item is string => typeof item === "string" && known.has(item))),
  ];
}

function readSelectedEventIds(value: unknown) {
  const events = asRecord(value)?.selectedEvents;
  if (!Array.isArray(events)) return [];
  const ids = events.map((item) => {
    if (typeof item === "string") return item;
    const event = asRecord(item);
    const id = event?.id ?? event?.eventId ?? event?.event_id;
    return typeof id === "string" ? id : "";
  });
  return sanitizeEventIds(ids);
}

function readAuthoritativePricing(value: unknown): AuthoritativePricing | null {
  const registrationValue = asRecord(value);
  if (!registrationValue) return null;

  const amountDue = readNumberProperty(registrationValue, "amountDue");
  if (amountDue === null) return null;
  const discountAmount = readNumberProperty(registrationValue, "discountAmount") ?? 0;
  const subtotal = readNumberProperty(registrationValue, "subtotal") ?? amountDue + discountAmount;
  const paymentStatus = readStringProperty(registrationValue, "paymentStatus") || "pending";
  const delegateId = readStringProperty(registrationValue, "delegateId") || null;
  const rawEvents = registrationValue.selectedEvents;
  const selectedEvents = Array.isArray(rawEvents)
    ? rawEvents
        .map((rawEvent): SelectedEventSummary | null => {
          if (typeof rawEvent === "string") {
            const catalogueEvent = eventCatalogue.find((event) => event.id === rawEvent);
            return catalogueEvent ? eventSummary(catalogueEvent) : null;
          }
          const event = asRecord(rawEvent);
          if (!event) return null;
          const idCandidate = event.id ?? event.eventId ?? event.event_id;
          const id = typeof idCandidate === "string" ? idCandidate : "";
          const catalogueEvent = eventCatalogue.find((item) => item.id === id);
          const nameCandidate = event.name ?? event.eventName ?? event.event_name;
          const categoryCandidate = event.category;
          const feeCandidate = event.fee ?? event.price ?? event.amount;
          const fee =
            typeof feeCandidate === "number" && Number.isFinite(feeCandidate)
              ? feeCandidate
              : catalogueEvent
                ? eventParticipationFee(catalogueEvent)
                : 0;
          if (!id || (!catalogueEvent && typeof nameCandidate !== "string")) return null;
          return {
            id,
            name:
              typeof nameCandidate === "string" && nameCandidate.trim()
                ? nameCandidate.trim()
                : (catalogueEvent?.name ?? id),
            category:
              typeof categoryCandidate === "string" && categoryCandidate.trim()
                ? categoryCandidate.trim()
                : (catalogueEvent?.category ?? "Event"),
            fee,
          };
        })
        .filter((event): event is SelectedEventSummary => Boolean(event))
    : [];
  const delegatePassIncluded = readDelegatePassIncluded(registrationValue);
  const storedRegistrationType = readStringProperty(registrationValue, "registrationType");
  const registrationType = isRegistrationProductType(storedRegistrationType)
    ? storedRegistrationType
    : registrationTypeForSelection(delegatePassIncluded, selectedEvents.length);

  return {
    registrationType,
    delegatePassIncluded,
    selectedEvents,
    subtotal,
    discountAmount,
    amountDue,
    paymentStatus,
    delegateId,
  };
}

function configuredCheckout(value: unknown): ConfiguredCheckout | null {
  const payment = asRecord(value);
  if (!payment || payment.configured !== true) return null;
  const keyId = typeof payment.keyId === "string" ? payment.keyId : "";
  const orderId = typeof payment.orderId === "string" ? payment.orderId : "";
  const amount = typeof payment.amount === "number" ? payment.amount : NaN;
  const currency = typeof payment.currency === "string" ? payment.currency : "";
  if (!keyId || !orderId || !Number.isFinite(amount) || amount <= 0 || currency !== "INR")
    return null;
  return { configured: true, keyId, orderId, amount, currency };
}
