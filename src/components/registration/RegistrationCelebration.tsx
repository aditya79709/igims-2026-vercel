import { useEffect } from "react";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import avatar from "@/assets/cerebrexia-avatar-royal-384.png";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import "./registration-celebration.css";

export type RegistrationCompletion = {
  kind: "complimentary" | "payment" | "demo";
  registrationType: string;
  delegateId: string | null;
  bookingIntentId?: string;
  amountDue: number;
};

/** Only mount after a verified server response. This component never confirms a booking. */
export function RegistrationCelebration({
  completion,
  onContinue,
}: {
  completion: RegistrationCompletion;
  onContinue: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(onContinue, 4800);
    return () => window.clearTimeout(timer);
  }, [onContinue]);
  const demo = completion.kind === "demo";
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onContinue();
      }}
    >
      <DialogContent
        className="pass-celebration"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <div className="pass-celebration-sparks" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <i
              key={i}
              style={
                {
                  "--spark-angle": `${i * 30}deg`,
                  "--spark-delay": `${(i % 3) * 90}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
        <div className="pass-celebration-crest">
          <span aria-hidden="true" />
          <img src={avatar} width={384} height={384} alt="CEREBREXIA crowned avatar" />
          <b>
            <Check aria-hidden="true" size={22} />
          </b>
        </div>
        <DialogHeader>
          <p className="pass-celebration-eyebrow">
            {demo
              ? "DEMO EXPERIENCE · NOT VALID FOR ENTRY"
              : "THANK YOU FOR BEING PART OF CEREBREXIA"}
          </p>
          <DialogTitle>
            Your story
            <br />
            <em>starts here.</em>
          </DialogTitle>
          <DialogDescription>
            {demo
              ? "This is a demo, not a paid entry pass."
              : completion.kind === "complimentary"
                ? "Your complimentary registration is confirmed. ₹0 charged."
                : "Payment verified. Your personal registration is confirmed."}
          </DialogDescription>
        </DialogHeader>
        <div className="pass-celebration-receipt">
          <ShieldCheck size={24} aria-hidden="true" />
          <div>
            <span>{completion.registrationType}</span>
            <strong>{completion.delegateId ?? "Saved securely to your account"}</strong>
          </div>
          <b>₹{completion.amountDue.toLocaleString("en-IN")}</b>
        </div>
        <Button onClick={onContinue} className="pass-celebration-continue">
          Open My Pass
          <ArrowRight size={18} aria-hidden="true" />
        </Button>
        <p className="pass-celebration-next">
          Taking you to My Pass automatically.
          <br />
          Your QR, PDF and sharing options will be there.
        </p>
        <div className="pass-celebration-progress" aria-hidden="true" />
      </DialogContent>
    </Dialog>
  );
}
