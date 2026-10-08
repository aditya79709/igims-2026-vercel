import { CalendarDays, MapPin, ShieldCheck, TicketCheck } from "lucide-react";

import { DELEGATE_REGISTRATION_FEE_INR } from "@/config/delegate-registration";
import cerebrexiaAvatarSmall from "@/assets/cerebrexia-avatar-royal-128.png";
import cerebrexiaAvatar from "@/assets/cerebrexia-avatar-royal-384.png";
import registrationFrame from "@/assets/festival-imagery/royal-veil-1672.webp";
import registrationFrameSmall from "@/assets/festival-imagery/royal-veil-960.webp";
import { PREMIUM_EVENT_FEE_INR, STANDARD_EVENT_FEE_INR } from "@/data/eventCatalogue";
import { fest } from "@/data/festData";

export function RegistrationCinematicRail({ compact = false }: { compact?: boolean }) {
  return (
    <section className={`registration-configurator-masthead ${compact ? "is-compact" : ""}`}>
      <div className="registration-configurator-masthead-media" aria-hidden="true">
        <img
          src={registrationFrame}
          srcSet={`${registrationFrameSmall} 960w, ${registrationFrame} 1672w`}
          sizes="100vw"
          alt=""
          width={1600}
          height={900}
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
        <span />
      </div>

      <div className="registration-configurator-avatar-stage" aria-hidden="true">
        <span className="registration-configurator-avatar-beam" />
        <span className="registration-configurator-avatar-orbit is-outer">
          <i />
        </span>
        <span className="registration-configurator-avatar-orbit is-inner">
          <i />
        </span>
        <span className="registration-configurator-avatar-spark is-one" />
        <span className="registration-configurator-avatar-spark is-two" />
        <span className="registration-configurator-avatar-spark is-three" />
        <span className="registration-configurator-avatar-spark is-four" />
        <span className="registration-configurator-avatar-disc">
          <span className="registration-configurator-avatar-scan" />
          <img
            src={cerebrexiaAvatar}
            srcSet={`${cerebrexiaAvatarSmall} 128w, ${cerebrexiaAvatar} 384w`}
            sizes="(max-width: 640px) 128px, (max-width: 1023px) 144px, 192px"
            alt=""
            width={384}
            height={384}
            decoding="async"
          />
        </span>
        <span className="registration-configurator-avatar-label">Identity portal</span>
      </div>

      <div className="registration-configurator-masthead-content">
        <div className="registration-configurator-masthead-copy">
          <p className="registration-rail-kicker">
            <span /> CEREBREXIA Pass Configurator
          </p>
          <h1>
            Build your <em>CEREBREXIA</em> experience.
          </h1>
          <p>One verified identity. Your Delegate Pass, event participation, or both.</p>
        </div>

        <div className="registration-configurator-masthead-meta">
          <dl>
            <div>
              <dt>
                <CalendarDays aria-hidden="true" /> Festival dates
              </dt>
              <dd>{fest.dateDisplay}</dd>
            </div>
            <div>
              <dt>
                <MapPin aria-hidden="true" /> Venue
              </dt>
              <dd>IGIMS Patna</dd>
            </div>
            <div>
              <dt>
                <TicketCheck aria-hidden="true" /> Delegate Pass
              </dt>
              <dd>
                {DELEGATE_REGISTRATION_FEE_INR === null
                  ? "To be announced"
                  : `₹${DELEGATE_REGISTRATION_FEE_INR.toLocaleString("en-IN")}`}
              </dd>
            </div>
          </dl>
          <ol className="registration-configurator-trust" aria-label="Secure registration journey">
            <li className="is-complete">
              <ShieldCheck aria-hidden="true" />
              <span>
                <strong>Verified identity</strong>
                Google account
              </span>
            </li>
            <li>
              <span>
                <strong>Build pass</strong>
                Your experience
              </span>
            </li>
            <li>
              <span>
                <strong>Confirm securely</strong>
                Server priced
              </span>
            </li>
          </ol>
          <p className="registration-configurator-event-price">
            Events ₹{STANDARD_EVENT_FEE_INR} / ₹{PREMIUM_EVENT_FEE_INR}
            <span>per participant</span>
          </p>
        </div>
      </div>
      <p className="registration-configurator-archive-note">CEREBREXIA · Royal stage artwork</p>
    </section>
  );
}
