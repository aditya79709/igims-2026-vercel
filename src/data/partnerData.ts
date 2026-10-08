export type PartnerConfirmationStatus = "confirmed" | "pending" | "draft" | "unverified";

export type PublicPartner = {
  id: string;
  organisationName: string;
  officialLogo: string | null;
  officialWebsite: string | null;
  partnershipTier: string;
  approvedDescription: string;
  announcementSource: string;
  announcementDate: string;
  active: boolean;
  displayOrder: number;
  featured: boolean;
  year: number;
  confirmationStatus: PartnerConfirmationStatus;
  logoAltText: string;
};

/**
 * Add an organisation only after the organising committee has supplied an
 * official confirmation source and approved the public description/logo.
 * Draft, pending, inactive and unverified records never reach the public page.
 */
export const partnerRecords: PublicPartner[] = [];

export const confirmed2026Partners = partnerRecords
  .filter(
    (partner) =>
      partner.year === 2026 && partner.active && partner.confirmationStatus === "confirmed",
  )
  .sort((a, b) => a.displayOrder - b.displayOrder);
