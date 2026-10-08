import {
  CalendarDays,
  Check,
  ChevronDown,
  Crown,
  LockKeyhole,
  Plus,
  TicketCheck,
} from "lucide-react";
import avatar from "@/assets/cerebrexia-avatar-royal-384.png";
import { DELEGATE_PASS_DAYS, DELEGATE_REGISTRATION_FEE_INR } from "@/config/delegate-registration";
import { fest } from "@/data/festData";

const money = (value: number) => `₹${value.toLocaleString("en-IN")}`;

export function CheckoutHeader() {
  return (
    <header className="checkout-heading">
      <div>
        <p className="checkout-eyebrow">
          CEREBREXIA 2026 <span>/</span> REGISTRATION
        </p>
        <h1>Build your experience.</h1>
        <p className="checkout-tagline">The pass. The events. Your kind of festival.</p>
      </div>
      <div className="checkout-date-card">
        <CalendarDays aria-hidden="true" />
        <div>
          <strong>{fest.dateDisplay}</strong>
          <span>IGIMS Patna</span>
        </div>
      </div>
    </header>
  );
}

export function CheckoutPassChoice({
  selected,
  disabled,
  onToggle,
}: {
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <article className={`checkout-pass-choice ${selected ? "is-selected" : ""}`}>
      <div className="checkout-pass-main">
        <div className="checkout-pass-copy">
          <p className="checkout-eyebrow">
            <Crown aria-hidden="true" /> THE SIGNATURE EXPERIENCE
          </p>
          <h3>Delegate Pass</h3>
          <p>Three days + all three Pronites.</p>
        </div>
        <div className="checkout-pass-action">
          <strong>
            {DELEGATE_REGISTRATION_FEE_INR === null
              ? "To be announced"
              : money(DELEGATE_REGISTRATION_FEE_INR)}
          </strong>
          <span>per participant</span>
        </div>
      </div>
      <div className="checkout-pass-bottom">
        <div className="checkout-pass-dates" aria-label="Included festival dates">
          {DELEGATE_PASS_DAYS.map((day) => (
            <span key={day.day}>{day.date}</span>
          ))}
        </div>
        <button
          className="checkout-pass-toggle"
          type="button"
          aria-pressed={selected}
          disabled={disabled}
          onClick={onToggle}
          aria-label={selected ? "Remove Delegate Pass" : "Add Delegate Pass"}
        >
          {selected ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
          {selected ? "Remove pass" : "Add pass"}
        </button>
      </div>
      <details className="checkout-pass-inclusions">
        <summary>
          What's included <ChevronDown aria-hidden="true" />
        </summary>
        <div>
          {DELEGATE_PASS_DAYS.map((day) => (
            <p key={day.day}>
              <Check aria-hidden="true" />
              <span>
                {day.date} · {day.label}
              </span>
            </p>
          ))}
          <p>
            <Check aria-hidden="true" />
            <span>Personal Delegate ID and secure QR</span>
          </p>
          <p>
            <Check aria-hidden="true" />
            <span>Stay and transport eligibility</span>
          </p>
        </div>
      </details>
    </article>
  );
}

export type CheckoutPreviewProps = {
  name: string;
  college: string;
  registrationType: string;
  delegatePassIncluded: boolean;
  selectedEvents: { id: string; name: string; category: string; fee: number }[];
  amountDue: number;
  discountAmount: number;
  couponPending: boolean;
  delegateId: string | null;
  confirmed: boolean;
  demo: boolean;
};

/** Presentation only. This preview never generates a QR or confirms a registration. */
export function CheckoutTicket(props: CheckoutPreviewProps) {
  const {
    name,
    college,
    delegatePassIncluded,
    selectedEvents,
    registrationType,
    delegateId,
    confirmed,
    demo,
  } = props;
  const visibleEvents = selectedEvents.slice(0, 3);
  return (
    <section className="checkout-ticket-preview" aria-label="Live BR — Basic Registration preview">
      <div className="checkout-preview-heading">
        <h2>BR · Basic Registration</h2>
        <span>
          <i /> Live
        </span>
      </div>
      <article className="checkout-ticket" aria-label={`${registrationType} preview`}>
        <div className="checkout-ticket-top">
          <p className="checkout-ticket-brand">CEREBREXIA 2026</p>
          <div className="checkout-ticket-identity">
            <div className="checkout-ticket-art">
              <img
                src={avatar}
                alt="Official CEREBREXIA avatar"
                width={1024}
                height={1024}
                decoding="async"
              />
            </div>
            <div className="checkout-ticket-title">
              <h3>
                {delegatePassIncluded
                  ? "Delegate Pass"
                  : selectedEvents.length
                    ? "Event Pass"
                    : "Your festival pass"}
              </h3>
              <p className="checkout-ticket-date">{fest.dateDisplay}</p>
              <p className="checkout-ticket-venue">IGIMS, PATNA</p>
            </div>
          </div>
          {delegatePassIncluded ? (
            <div className="checkout-ticket-days">
              {DELEGATE_PASS_DAYS.map((day) => (
                <span key={day.day}>{day.date}</span>
              ))}
            </div>
          ) : null}
          <div className="checkout-ticket-owner">
            <strong>{name}</strong>
            <span>{college}</span>
          </div>
          {visibleEvents.length ? (
            <ul className="checkout-ticket-events">
              {visibleEvents.map((event) => (
                <li key={event.id}>
                  <Check aria-hidden="true" />
                  {event.name}
                </li>
              ))}
              {selectedEvents.length > 3 ? <li>+{selectedEvents.length - 3} more events</li> : null}
            </ul>
          ) : null}
        </div>
        <div className="checkout-ticket-stub">
          <div className="checkout-ticket-qr">
            <span>
              {confirmed ? <TicketCheck aria-hidden="true" /> : <LockKeyhole aria-hidden="true" />}
            </span>
            <p>
              {confirmed ? "View your confirmed QR in My Pass" : "QR issued after confirmation"}
              {delegateId ? <small>{delegateId}</small> : null}
            </p>
          </div>
          <p className="checkout-ticket-disclaimer">
            {demo ? "DEMO • NOT VALID FOR ENTRY" : "PREVIEW • NOT VALID FOR ENTRY"}
          </p>
        </div>
      </article>
    </section>
  );
}

export function CheckoutTotal({
  delegatePassIncluded,
  selectedEvents,
  subtotal,
  discountAmount,
  amountDue,
  couponPending,
}: {
  delegatePassIncluded: boolean;
  selectedEvents: CheckoutPreviewProps["selectedEvents"];
  subtotal: number;
  discountAmount: number;
  amountDue: number;
  couponPending: boolean;
}) {
  return (
    <section className="checkout-order-total" aria-label="Order summary">
      <dl>
        {delegatePassIncluded ? (
          <div>
            <dt>Delegate Pass × 1</dt>
            <dd>{money(DELEGATE_REGISTRATION_FEE_INR ?? 0)}</dd>
          </div>
        ) : null}
        {selectedEvents.map((event) => (
          <div key={event.id}>
            <dt>{event.name}</dt>
            <dd>{money(event.fee)}</dd>
          </div>
        ))}
        {!selectedEvents.length ? (
          <div>
            <dt>Events</dt>
            <dd className="checkout-muted">None added</dd>
          </div>
        ) : null}
        {!delegatePassIncluded && !selectedEvents.length ? (
          <p className="checkout-muted">Choose a pass or event to get started.</p>
        ) : null}
        {discountAmount > 0 ? (
          <>
            <div>
              <dt>Subtotal</dt>
              <dd>{money(subtotal)}</dd>
            </div>
            <div className="checkout-discount">
              <dt>Discount</dt>
              <dd>−{money(discountAmount)}</dd>
            </div>
          </>
        ) : null}
        <div className="checkout-total-line">
          <dt>Total</dt>
          <dd aria-live="polite" aria-atomic="true">
            {money(amountDue)}
          </dd>
        </div>
      </dl>
      {couponPending ? <p className="checkout-muted">Apply your coupon in Review & pay.</p> : null}
    </section>
  );
}
