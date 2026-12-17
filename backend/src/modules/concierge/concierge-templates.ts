import type { ConciergeChecklistItemDTO } from '@geniuspie/shared';

function normalizeCountry(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (lower === 'uk' || lower === 'united kingdom' || lower === 'britain') return 'uk';
  if (lower === 'germany' || lower === 'deutschland') return 'germany';
  if (lower === 'japan') return 'japan';
  if (lower === 'canada') return 'canada';
  return 'default';
}

export function buildCountryChecklist(country: string): ConciergeChecklistItemDTO[] {
  const key = normalizeCountry(country);

  switch (key) {
    case 'germany':
      return [
        {
          itemId: 'de-offer-letter',
          stage: 'OFFER_ACCEPTED',
          title: 'University Admission Letter (Zulassungsbescheid)',
          description: 'Download signed official admission or scholarship award letter for embassy submission.',
          required: true,
          completed: false
        },
        {
          itemId: 'de-passport-apostille',
          stage: 'DOCUMENT_VERIFICATION',
          title: 'Valid Passport & Certified Translations / Apostille',
          description: 'Ensure passport has 12+ months validity and academic transcripts are APS/apostille verified.',
          required: true,
          completed: false
        },
        {
          itemId: 'de-blocked-account',
          stage: 'DOCUMENT_VERIFICATION',
          title: 'Blocked Account (Sperrkonto) Confirmation',
          description: 'Fund blocked account (or attach DAAD/official full-funding scholarship exemption letter).',
          required: true,
          completed: false
        },
        {
          itemId: 'de-health-insurance',
          stage: 'VISA_APPLICATION',
          title: 'Travel Medical Insurance (Schengen €30,000+ Cover)',
          description: 'Obtain incoming Schengen travel health insurance + German statutory/student health policy.',
          required: true,
          completed: false
        },
        {
          itemId: 'de-visa-appointment',
          stage: 'VISA_APPLICATION',
          title: 'German National Student Visa (Type D) Appointment',
          description: 'Submit VFS/Embassy biometrics and visa application packet.',
          required: true,
          completed: false
        },
        {
          itemId: 'de-accommodation',
          stage: 'ACCOMMODATION',
          title: 'Studierendenwerk Dormitory / City Registration (Anmeldung)',
          description: 'Secure verified student housing contract eligible for post-arrival Anmeldung.',
          required: true,
          completed: false
        },
        {
          itemId: 'de-ticketing',
          stage: 'TICKETING',
          title: 'Flight Itinerary & Airport-to-Campus Arrival Plan',
          description: 'Book flexible student flight ticket and confirm orientation check-in window.',
          required: false,
          completed: false
        }
      ];

    case 'uk':
      return [
        {
          itemId: 'uk-cas',
          stage: 'OFFER_ACCEPTED',
          title: 'Confirmation of Acceptance for Studies (CAS)',
          description: 'Accept unconditional offer and verify CAS reference number and sponsor license details.',
          required: true,
          completed: false
        },
        {
          itemId: 'uk-passport',
          stage: 'DOCUMENT_VERIFICATION',
          title: 'Valid Passport',
          description: 'Ensure passport has blank visa pages and covers intended travel dates.',
          required: true,
          completed: false
        },
        {
          itemId: 'uk-28day-funds',
          stage: 'DOCUMENT_VERIFICATION',
          title: '28-Day Consecutive Bank Statement Proof',
          description: 'Maintain tuition + living maintenance funds for 28 consecutive days (or attach Chevening/Commonwealth letter).',
          required: true,
          completed: false
        },
        {
          itemId: 'uk-tb-test',
          stage: 'VISA_APPLICATION',
          title: 'Approved TB Test Certificate (if applicable)',
          description: 'Complete tuberculosis screening at a UKVI-approved clinic if required for your country of residence.',
          required: true,
          completed: false
        },
        {
          itemId: 'uk-ihs-visa',
          stage: 'VISA_APPLICATION',
          title: 'UK Student Route Visa & Immigration Health Surcharge (IHS)',
          description: 'Pay IHS fee, submit online visa application, and complete biometrics.',
          required: true,
          completed: false
        },
        {
          itemId: 'uk-accommodation',
          stage: 'ACCOMMODATION',
          title: 'University Halls / Verified Student Accommodation Booking',
          description: 'Confirm tenancy agreement and arrival key-collection slot.',
          required: true,
          completed: false
        },
        {
          itemId: 'uk-ticketing',
          stage: 'TICKETING',
          title: 'Flight Booking & eVisa / BRP Arrival Checklist',
          description: 'Confirm UK arrival window and airport transfer to campus.',
          required: false,
          completed: false
        }
      ];

    case 'japan':
      return [
        {
          itemId: 'jp-offer-accept',
          stage: 'OFFER_ACCEPTED',
          title: 'Official University / MEXT Acceptance Confirmation',
          description: 'Confirm acceptance pledge and submit arrival preference to sponsor/university.',
          required: true,
          completed: false
        },
        {
          itemId: 'jp-coe',
          stage: 'DOCUMENT_VERIFICATION',
          title: 'Certificate of Eligibility (COE) from Sponsor / University',
          description: 'Receive physical or digital COE issued by the Japanese Immigration Services Agency.',
          required: true,
          completed: false
        },
        {
          itemId: 'jp-passport-photos',
          stage: 'DOCUMENT_VERIFICATION',
          title: 'Valid Passport & 40x30mm Visa Photographs',
          description: 'Prepare valid passport and two compliant 40x30mm white-background photographs.',
          required: true,
          completed: false
        },
        {
          itemId: 'jp-financial-support',
          stage: 'DOCUMENT_VERIFICATION',
          title: 'Letter of Financial Support & Bank Balance Certificate',
          description: 'Provide bank balance certificate or MEXT/JASSO scholarship stipend certificate.',
          required: true,
          completed: false
        },
        {
          itemId: 'jp-visa-form',
          stage: 'VISA_APPLICATION',
          title: 'Japan Student Visa Application at Embassy / VFS',
          description: 'Submit signed visa application form, COE, and passport at the Japanese Embassy or VFS center.',
          required: true,
          completed: false
        },
        {
          itemId: 'jp-accommodation',
          stage: 'ACCOMMODATION',
          title: 'International Student Dormitory / Share-House Placement',
          description: 'Confirm university dormitory move-in date and guarantor arrangement.',
          required: true,
          completed: false
        },
        {
          itemId: 'jp-ticketing',
          stage: 'TICKETING',
          title: 'Flight Ticket & Residence Card Arrival Plan',
          description: 'Confirm flight arrival at Narita/Haneda/Kansai and Residence Card issuance at port of entry.',
          required: false,
          completed: false
        }
      ];

    case 'canada':
      return [
        {
          itemId: 'ca-loa',
          stage: 'OFFER_ACCEPTED',
          title: 'Official Letter of Acceptance (LOA) from DLI',
          description: 'Verify Designated Learning Institution (DLI) number and tuition deposit receipt.',
          required: true,
          completed: false
        },
        {
          itemId: 'ca-pal',
          stage: 'DOCUMENT_VERIFICATION',
          title: 'Provincial Attestation Letter (PAL)',
          description: 'Obtain PAL from your admitting province/institution (unless exempt under graduate/doctoral rules).',
          required: true,
          completed: false
        },
        {
          itemId: 'ca-funds-gic',
          stage: 'DOCUMENT_VERIFICATION',
          title: '6 Months of Bank Statements / GIC Proof',
          description: 'Provide Guaranteed Investment Certificate (GIC) or 6 months of bank statements covering living expenses.',
          required: true,
          completed: false
        },
        {
          itemId: 'ca-biometrics-medical',
          stage: 'VISA_APPLICATION',
          title: 'Study Permit, Biometrics & Medical Exam',
          description: 'Submit IRCC study permit application and complete biometrics and upfront medical exam.',
          required: true,
          completed: false
        },
        {
          itemId: 'ca-accommodation',
          stage: 'ACCOMMODATION',
          title: 'On-Campus Residence or Verified Homestay',
          description: 'Finalize housing contract and SIN/banking onboarding plan.',
          required: true,
          completed: false
        },
        {
          itemId: 'ca-ticketing',
          stage: 'TICKETING',
          title: 'Flight Booking & Port-of-Entry Permit Packet',
          description: 'Carry LOA, PAL, GIC, and Port-of-Entry introduction letter in cabin luggage.',
          required: false,
          completed: false
        }
      ];

    default:
      return [
        {
          itemId: 'def-offer-letter',
          stage: 'OFFER_ACCEPTED',
          title: 'Official Offer / Admission Letter',
          description: 'Download signed university admission or scholarship confirmation letter.',
          required: true,
          completed: false
        },
        {
          itemId: 'def-passport',
          stage: 'DOCUMENT_VERIFICATION',
          title: 'Valid Passport (6+ Months Validity)',
          description: 'Verify passport expiration date and prepare notarized academic transcripts.',
          required: true,
          completed: false
        },
        {
          itemId: 'def-proof-of-funds',
          stage: 'DOCUMENT_VERIFICATION',
          title: 'Proof of Funds / Scholarship Award Letter',
          description: 'Compile bank statements, loan sanction letter, or official scholarship funding proof.',
          required: true,
          completed: false
        },
        {
          itemId: 'def-visa',
          stage: 'VISA_APPLICATION',
          title: 'Visa Application Form & Biometrics',
          description: 'Complete embassy visa application, health insurance, and biometrics appointment.',
          required: true,
          completed: false
        },
        {
          itemId: 'def-accommodation',
          stage: 'ACCOMMODATION',
          title: 'Student Accommodation Confirmation',
          description: 'Confirm university dormitory or verified local student housing.',
          required: true,
          completed: false
        },
        {
          itemId: 'def-ticketing',
          stage: 'TICKETING',
          title: 'Flight Itinerary & Pre-Departure Briefing',
          description: 'Book travel tickets and prepare arrival documents for immigration check.',
          required: false,
          completed: false
        }
      ];
  }
}
