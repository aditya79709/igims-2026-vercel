export const PARTICIPANT_PHONE_MIN_DIGITS = 10;
export const PARTICIPANT_PHONE_MAX_DIGITS = 15;

export function participantPhoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function isValidParticipantPhone(value: string) {
  const digits = participantPhoneDigits(value);
  return (
    digits.length >= PARTICIPANT_PHONE_MIN_DIGITS && digits.length <= PARTICIPANT_PHONE_MAX_DIGITS
  );
}

export function normalizeParticipantPhone(value: string) {
  const digits = participantPhoneDigits(value);
  if (!isValidParticipantPhone(value)) {
    throw new Error("Enter a valid participant mobile number.");
  }
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return `+${digits}`;
}
