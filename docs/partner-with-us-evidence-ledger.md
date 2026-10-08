# CEREBREXIA Partner With Us — evidence ledger

Audit completed: 9 August 2026  
Implementation status: approved locally; no deployment performed

## Public claims

| Claim or information                                                        | Source                                                                                                                                 | Source date                       | Official                                 | Confidence                 | Public placement                             | Verification note                                                               |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------- | -------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------- |
| CEREBREXIA is the annual inter-college festival associated with IGIMS Patna | [Official CEREBREXIA Instagram](https://www.instagram.com/igimsfest/) and [IGIMS](https://www.igims.org/)                              | Accessed 9 Aug 2026               | Yes                                      | Confirmed                  | Hero and institutional positioning           | Use factual language; no unsupported “biggest” claim.                           |
| CEREBREXIA 2025 ran 26–30 November 2025                                     | Existing approved `festData.ts` record and [published event page](https://medcollegedarshan.com/index.php/2025/10/12/cerebrexia-2025/) | 12 Oct 2025 / accessed 9 Aug 2026 | Repository record plus secondary support | Confirmed for this project | Hero archive record and five-day proof point | Do not substitute unconfirmed 2026 dates.                                       |
| Sonu Nigam performed at IGIMS Patna during CEREBREXIA 2025                  | [Official CEREBREXIA reel](https://www.instagram.com/igimsfest/reel/DRsaF_mk_Kq/)                                                      | 30 Nov 2025                       | Yes                                      | Confirmed                  | Rewind caption and public-source link        | Original repository photo used; Instagram media is not copied.                  |
| Mohammad Irfan performed during CEREBREXIA                                  | [Official CEREBREXIA reel](https://www.instagram.com/igimsfest/reel/DTcezyEDyPz/)                                                      | 13 Jan 2026                       | Yes                                      | Confirmed                  | Research record only                         | Not needed as a separate page image.                                            |
| The approved repository contains 40 original 2025 archive frames            | `src/assets/rewind/*.jpg.asset.json`                                                                                                   | Repository audit 9 Aug 2026       | Internal primary material                | Confirmed                  | Demonstrated strength                        | Seven selected originals are bundled locally for this page.                     |
| Official Sonu Nigam reel had more than 30,000 public likes                  | [Official reel](https://www.instagram.com/igimsfest/reel/DRsaF_mk_Kq/)                                                                 | Observed 9 Aug 2026               | Yes                                      | Confirmed, time-sensitive  | Dated proof strip                            | Keep the observation date visible.                                              |
| Official profile had 5,968 followers                                        | [Official profile](https://www.instagram.com/igimsfest/)                                                                               | Observed 9 Aug 2026               | Yes                                      | Confirmed, time-sensitive  | Dated proof strip                            | Keep the observation date visible.                                              |
| Integrated brand placement is visible in a genuine 2025 stage frame         | `rewind-14.jpg`                                                                                                                        | CEREBREXIA 2025 archive           | Internal primary material                | Supported                  | Documented visibility case study             | The page explicitly says this does not establish a formal partnership category. |

## Partnership verification

- Confirmed formal 2025 partners found in authoritative public sources: **none**.
- `BSACS` appears in repository notes but its category is explicitly unconfirmed; it remains unpublished.
- `realme` placement is visually readable in `rewind-14.jpg`; it is used only as atmosphere/documented visibility and is not described as a confirmed sponsor.
- No public logo wall is rendered unless a record is `confirmationStatus: "confirmed"`, `active: true`, and assigned to 2026.

## Rejected or hidden information

| Information                                           | Status                                                               | Decision                     |
| ----------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------- |
| Attendance, footfall and participating-college totals | Unverified                                                           | Hidden                       |
| “Eastern India’s biggest”, “largest” or “number one”  | Unverified promotional language                                      | Rejected                     |
| BSACS partnership category                            | Unverified                                                           | Hidden                       |
| Formal category for visually present brands           | Supported visually only                                              | Not claimed                  |
| 2026 dates                                            | Conflicts with official Instagram “coming soon” status at audit time | Hidden from partnership page |
| Current event-catalogue count as a 2025 metric        | Insufficient historical proof                                        | Hidden                       |

## Image provenance inventory

All selected photographs are original 2025 CEREBREXIA archive assets previously held through the repository's Lovable asset manifests. The site owner approved reuse on 9 August 2026. Photographer credits are not present in the manifests; the organising team should add them if known. No watermark was removed and no scene was generated or materially altered.

| Local file                             | Original archive file | Intended use                     | Treatment                                        |
| -------------------------------------- | --------------------- | -------------------------------- | ------------------------------------------------ |
| `src/assets/partnership/rewind-23.jpg` | `rewind-23.jpg`       | Hero and social preview          | CSS focal crop and dark readability overlay only |
| `src/assets/partnership/rewind-2.jpg`  | `rewind-2.jpg`        | Live production archive          | Responsive CSS crop only                         |
| `src/assets/partnership/rewind-4.jpg`  | `rewind-4.jpg`        | Sonu Nigam / final-night archive | Responsive CSS crop only                         |
| `src/assets/partnership/rewind-5.jpg`  | `rewind-5.jpg`        | Cultural performance archive     | Responsive CSS crop only                         |
| `src/assets/partnership/rewind-14.jpg` | `rewind-14.jpg`       | Documented brand visibility      | Responsive CSS crop only                         |
| `src/assets/partnership/rewind-30.jpg` | `rewind-30.jpg`       | Kabaddi archive                  | Responsive CSS crop only                         |
| `src/assets/partnership/rewind-39.jpg` | `rewind-39.jpg`       | Women's volleyball archive       | Responsive CSS crop only                         |

## Adding a confirmed 2026 partner

Add the approved record to `src/data/partnerData.ts`. Supply the official logo locally, official website, partnership tier, approved description, official announcement source and date, accessible logo alt text, and display order. The record will appear publicly only when:

```ts
year: 2026;
active: true;
confirmationStatus: "confirmed";
```

Never add pricing, private contacts, contract details or unannounced negotiations to the public data file.
