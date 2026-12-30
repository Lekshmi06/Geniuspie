import type { PostSelectionStageTemplateDTO } from '@geniuspie/shared';
import { PostSelectionTemplateModel } from './post-selection.model';

export interface SeedTemplateInput {
  country: string;
  displayName: string;
  currency: string;
  defaultIntakes: string[];
  stages: PostSelectionStageTemplateDTO[];
}

export const SEED_POST_SELECTION_TEMPLATES: SeedTemplateInput[] = [
  {
    country: 'germany',
    displayName: 'Germany',
    currency: 'EUR',
    defaultIntakes: ['Winter (Oct)', 'Summer (Apr)'],
    stages: [
      {
        stageKey: 'OFFER_FINANCES',
        title: 'Offer & Finances',
        timelineWindow: '4–6 Months Before Arrival',
        order: 1,
        milestones: [
          {
            milestoneId: 'de-offer-accept',
            title: 'Accept Offer & Pay Semester Contribution',
            description:
              'Confirm your admission on the university portal and remit the semester contribution (typically EUR 150–350) to lock enrollment.',
            estimatedCostLabel: 'EUR 150–350',
            processingTimeLabel: '3–7 days',
            dependsOnMilestoneIds: [],
            officialLinks: [
              { label: 'DAAD Study in Germany', url: 'https://www.daad.de/en/' }
            ],
            documents: [
              {
                docId: 'de-doc-offer',
                label: 'Official Admission Letter (Zulassungsbescheid)',
                formattingTip: 'Keep the original signed PDF from the university portal.'
              },
              {
                docId: 'de-doc-passport',
                label: 'Valid Passport (12+ months validity)',
                formattingTip: 'Color scan of bio page + signature page.'
              }
            ]
          },
          {
            milestoneId: 'de-blocked-account',
            title: 'Open & Fund German Blocked Account (Sperrkonto)',
            description:
              'Open a blocked account (Expatrio, Coracle, or Fintiba) and deposit the mandatory annual living amount (~EUR 11,904) to receive the Blocking Confirmation.',
            estimatedCostLabel: 'EUR 11,904 + ~EUR 100 setup',
            processingTimeLabel: '5–10 business days',
            dependsOnMilestoneIds: ['de-offer-accept'],
            officialLinks: [
              {
                label: 'German Federal Foreign Office',
                url: 'https://www.auswaertiges-amt.de/en/sperrkonto/388600'
              }
            ],
            documents: [
              {
                docId: 'de-doc-sperrkonto',
                label: 'Blocked Account Confirmation (Sperrbestätigung)',
                formattingTip: 'PDF showing EUR 11,904+ deposited with monthly EUR 992 release.'
              }
            ]
          }
        ]
      },
      {
        stageKey: 'VISA_COMPLIANCE',
        title: 'Visa & Compliance',
        timelineWindow: '2–4 Months Before Arrival',
        order: 2,
        milestones: [
          {
            milestoneId: 'de-aps-cert',
            title: 'Obtain APS Certificate (India Applicants)',
            description:
              'Apply for Academic Evaluation Centre (APS) verification of your Indian academic transcripts and degree certificates before your visa appointment.',
            estimatedCostLabel: 'INR 18,000',
            processingTimeLabel: '4–8 weeks',
            dependsOnMilestoneIds: [],
            officialLinks: [
              { label: 'APS India Portal', url: 'https://aps-india.de/' }
            ],
            documents: [
              {
                docId: 'de-doc-aps',
                label: 'APS Certificate',
                formattingTip: 'Digital verification PDF with QR code for VFS submission.'
              }
            ]
          },
          {
            milestoneId: 'de-national-visa',
            title: 'Attend VFS National Student Visa (Type D) Interview',
            description:
              'Book a VFS / German Mission slot with your APS certificate, admission letter, blocked account confirmation, and travel health insurance.',
            estimatedCostLabel: 'EUR 75 + VFS fee',
            processingTimeLabel: '4–8 weeks',
            dependsOnMilestoneIds: ['de-blocked-account', 'de-aps-cert'],
            officialLinks: [
              { label: 'German Missions India', url: 'https://india.diplo.de/in-en' }
            ],
            documents: [
              {
                docId: 'de-doc-insurance',
                label: 'Incoming Travel + Public Health Insurance (TK/AOK)',
                formattingTip: 'Ensure travel insurance covers at least the first 90 days.'
              }
            ]
          }
        ]
      },
      {
        stageKey: 'HOUSING_TRAVEL',
        title: 'Housing & Travel',
        timelineWindow: '1–2 Months Before Arrival',
        order: 3,
        milestones: [
          {
            milestoneId: 'de-housing',
            title: 'Secure Student Dorm (Studierendenwerk) or WG Room',
            description:
              'Apply early for Studierendenwerk dorms or verified shared flats (WG-Gesucht) and confirm landlord Wohnungsgeberbestätigung eligibility.',
            estimatedCostLabel: 'EUR 350–650 / month',
            processingTimeLabel: '2–6 weeks',
            dependsOnMilestoneIds: ['de-offer-accept'],
            officialLinks: [
              { label: 'WG-Gesucht', url: 'https://www.wg-gesucht.de/en/' }
            ],
            documents: [
              {
                docId: 'de-doc-rental',
                label: 'Signed Rental Contract (Mietvertrag)',
                formattingTip: 'Verify address registration (Anmeldung) is permitted.'
              }
            ]
          },
          {
            milestoneId: 'de-flights',
            title: 'Book Flight & Forex Card',
            description:
              'Book student-fare flight tickets after visa stamping and carry ~EUR 300–500 cash plus a zero-markup Forex card for initial days.',
            estimatedCostLabel: 'INR 45,000–75,000',
            processingTimeLabel: '1–2 days',
            dependsOnMilestoneIds: ['de-national-visa'],
            officialLinks: [],
            documents: []
          }
        ]
      },
      {
        stageKey: 'ARRIVAL_30_DAYS',
        title: 'First 30 Days',
        timelineWindow: 'Days 1–30 After Arrival',
        order: 4,
        milestones: [
          {
            milestoneId: 'de-anmeldung',
            title: 'Complete City Registration (Anmeldung) & Activate Bank',
            description:
              'Register your address at the local Bürgeramt within 14 days to receive your Tax ID, then activate your German IBAN for blocked-account payouts.',
            estimatedCostLabel: 'Free (EUR 0)',
            processingTimeLabel: '1–2 weeks',
            dependsOnMilestoneIds: ['de-housing', 'de-flights'],
            officialLinks: [],
            documents: [
              {
                docId: 'de-doc-melde',
                label: 'Registration Certificate (Meldebestätigung)',
                formattingTip: 'Bring passport + landlord Wohnungsgeberbestätigung.'
              }
            ]
          }
        ]
      }
    ]
  },
  {
    country: 'uk',
    displayName: 'United Kingdom',
    currency: 'GBP',
    defaultIntakes: ['September', 'January'],
    stages: [
      {
        stageKey: 'OFFER_FINANCES',
        title: 'Offer & Finances',
        timelineWindow: '3–5 Months Before Arrival',
        order: 1,
        milestones: [
          {
            milestoneId: 'uk-cas-deposit',
            title: 'Pay Tuition Deposit & Request CAS Letter',
            description:
              'Meet unconditional offer conditions, pay the university tuition deposit, and obtain your Confirmation of Acceptance for Studies (CAS) number.',
            estimatedCostLabel: 'GBP 2,000–5,000 deposit',
            processingTimeLabel: '1–3 weeks',
            dependsOnMilestoneIds: [],
            officialLinks: [
              { label: 'GOV.UK Student Visa', url: 'https://www.gov.uk/student-visa' }
            ],
            documents: [
              {
                docId: 'uk-doc-cas',
                label: 'CAS Statement',
                formattingTip: 'Verify passport number, course start date, and tuition paid.'
              }
            ]
          },
          {
            milestoneId: 'uk-funds-proof',
            title: 'Maintain 28-Day Financial Maintenance Funds',
            description:
              'Hold required living funds (GBP 1,483/mo London or GBP 1,136/mo outside London for 9 months) plus remaining tuition for 28 consecutive days.',
            estimatedCostLabel: 'GBP 10,224–13,347 + balance',
            processingTimeLabel: '28+ days holding',
            dependsOnMilestoneIds: [],
            officialLinks: [],
            documents: [
              {
                docId: 'uk-doc-bank',
                label: '28-Day Bank Statement / Education Loan Sanction',
                formattingTip: 'Statement must be dated within 31 days of visa submission.'
              }
            ]
          }
        ]
      },
      {
        stageKey: 'VISA_COMPLIANCE',
        title: 'Visa & Compliance',
        timelineWindow: '1–3 Months Before Arrival',
        order: 2,
        milestones: [
          {
            milestoneId: 'uk-tb-test',
            title: 'Complete UKVI Approved TB Test',
            description:
              'Book and complete a tuberculosis screening at a UKVI-approved clinic (valid for 6 months).',
            estimatedCostLabel: 'INR 2,500–4,000',
            processingTimeLabel: '1–3 days',
            dependsOnMilestoneIds: [],
            officialLinks: [
              { label: 'UKVI TB Clinics India', url: 'https://www.gov.uk/tb-test-visa' }
            ],
            documents: [
              {
                docId: 'uk-doc-tb',
                label: 'UKVI TB Clearance Certificate',
                formattingTip: 'Ensure name and passport number match passport exactly.'
              }
            ]
          },
          {
            milestoneId: 'uk-student-visa',
            title: 'Pay IHS Surcharge & Apply for UK Student Visa',
            description:
              'Submit online UKVI Student Route application, pay Immigration Health Surcharge (GBP 776/year) + visa fee (GBP 490), and complete VFS biometrics.',
            estimatedCostLabel: 'GBP 490 + GBP 776/yr IHS',
            processingTimeLabel: '3 weeks (standard)',
            dependsOnMilestoneIds: ['uk-cas-deposit', 'uk-funds-proof', 'uk-tb-test'],
            officialLinks: [
              { label: 'GOV.UK Apply Student Visa', url: 'https://www.gov.uk/student-visa/apply' }
            ],
            documents: [
              {
                docId: 'uk-doc-ihs',
                label: 'IHS Reference Receipt',
                formattingTip: 'Automatically linked to your visa application.'
              }
            ]
          }
        ]
      },
      {
        stageKey: 'HOUSING_TRAVEL',
        title: 'Housing & Travel',
        timelineWindow: '1 Month Before Arrival',
        order: 3,
        milestones: [
          {
            milestoneId: 'uk-housing',
            title: 'Book University Halls or PBSA Accommodation',
            description:
              'Reserve university accommodation or vetted student housing and book your UK flight.',
            estimatedCostLabel: 'GBP 650–1,200 / month',
            processingTimeLabel: '1–2 weeks',
            dependsOnMilestoneIds: ['uk-student-visa'],
            officialLinks: [],
            documents: [
              {
                docId: 'uk-doc-lease',
                label: 'Accommodation Tenancy Confirmation',
                formattingTip: 'Keep UK postcode ready for university enrollment.'
              }
            ]
          }
        ]
      },
      {
        stageKey: 'ARRIVAL_30_DAYS',
        title: 'First 30 Days',
        timelineWindow: 'Days 1–30 After Arrival',
        order: 4,
        milestones: [
          {
            milestoneId: 'uk-evisa-gp',
            title: 'Verify UKVI eVisa, Open Bank & Register with NHS GP',
            description:
              'Link your UKVI eVisa share code for right-to-rent/work checks, open a UK bank account (Monzo/Lloyds/HSBC), and register with a local NHS GP.',
            estimatedCostLabel: 'Free (GBP 0)',
            processingTimeLabel: '1–2 weeks',
            dependsOnMilestoneIds: ['uk-housing'],
            officialLinks: [
              { label: 'UKVI eVisa Portal', url: 'https://www.gov.uk/get-access-evisa' }
            ],
            documents: []
          }
        ]
      }
    ]
  },
  {
    country: 'usa',
    displayName: 'United States',
    currency: 'USD',
    defaultIntakes: ['Fall (Aug)', 'Spring (Jan)'],
    stages: [
      {
        stageKey: 'OFFER_FINANCES',
        title: 'Offer & Finances',
        timelineWindow: '4–6 Months Before Arrival',
        order: 1,
        milestones: [
          {
            milestoneId: 'us-i20',
            title: 'Submit Financial Affidavit & Receive Form I-20',
            description:
              'Upload bank statements / education loan sanction letters showing 1st-year tuition + living expenses to your university DSO to issue Form I-20.',
            estimatedCostLabel: 'USD 0–250 enrollment fee',
            processingTimeLabel: '1–3 weeks',
            dependsOnMilestoneIds: [],
            officialLinks: [
              { label: 'Study in the States', url: 'https://studyinthestates.dhs.gov/' }
            ],
            documents: [
              {
                docId: 'us-doc-i20',
                label: 'Signed Form I-20',
                formattingTip: 'Sign and date page 1 in blue/black ink before your visa interview.'
              }
            ]
          }
        ]
      },
      {
        stageKey: 'VISA_COMPLIANCE',
        title: 'Visa & Compliance',
        timelineWindow: '2–4 Months Before Arrival',
        order: 2,
        milestones: [
          {
            milestoneId: 'us-sevis-ds160',
            title: 'Pay SEVIS I-901 Fee & Submit DS-160',
            description:
              'Pay the USD 350 SEVIS I-901 fee using your I-20 SEVIS ID and complete the DS-160 online nonimmigrant visa form.',
            estimatedCostLabel: 'USD 350 SEVIS + USD 185 MRV',
            processingTimeLabel: '2–5 days',
            dependsOnMilestoneIds: ['us-i20'],
            officialLinks: [
              { label: 'FMJfee SEVIS Portal', url: 'https://www.fmjfee.com/' }
            ],
            documents: [
              {
                docId: 'us-doc-sevis',
                label: 'I-901 SEVIS Payment Confirmation',
                formattingTip: 'Print confirmation page for VAC & Consular interview.'
              }
            ]
          },
          {
            milestoneId: 'us-f1-interview',
            title: 'Attend F-1 Biometrics (VAC) & Consular Interview',
            description:
              'Complete fingerprint/photo capture at VAC and attend your F-1 visa interview with I-20, financial proof, and academic transcripts.',
            estimatedCostLabel: 'Included in MRV fee',
            processingTimeLabel: '1–3 weeks',
            dependsOnMilestoneIds: ['us-sevis-ds160'],
            officialLinks: [],
            documents: []
          }
        ]
      },
      {
        stageKey: 'HOUSING_TRAVEL',
        title: 'Housing & Travel',
        timelineWindow: '1 Month Before Arrival',
        order: 3,
        milestones: [
          {
            milestoneId: 'us-housing-vaccines',
            title: 'Complete Immunization Records, Housing & Flights',
            description:
              'Submit university immunization/MMR forms, finalize campus or off-campus housing, and book flights (F-1 entry allowed up to 30 days before I-20 start).',
            estimatedCostLabel: 'USD 900–1,600 / month',
            processingTimeLabel: '2–3 weeks',
            dependsOnMilestoneIds: ['us-f1-interview'],
            officialLinks: [],
            documents: [
              {
                docId: 'us-doc-immunization',
                label: 'University Immunization Clearance',
                formattingTip: 'Required to lift course registration holds.'
              }
            ]
          }
        ]
      },
      {
        stageKey: 'ARRIVAL_30_DAYS',
        title: 'First 30 Days',
        timelineWindow: 'Days 1–30 After Arrival',
        order: 4,
        milestones: [
          {
            milestoneId: 'us-sevis-checkin',
            title: 'Complete International Office SEVIS Check-In & US Bank',
            description:
              'Check in with your university International Student Office with your I-94 record, activate US health insurance, and open a US checking account.',
            estimatedCostLabel: 'Free (USD 0)',
            processingTimeLabel: '1 week',
            dependsOnMilestoneIds: ['us-housing-vaccines'],
            officialLinks: [
              { label: 'I-94 Official Portal', url: 'https://i94.cbp.dhs.gov/' }
            ],
            documents: []
          }
        ]
      }
    ]
  },
  {
    country: 'canada',
    displayName: 'Canada',
    currency: 'CAD',
    defaultIntakes: ['Fall (Sep)', 'Winter (Jan)', 'Summer (May)'],
    stages: [
      {
        stageKey: 'OFFER_FINANCES',
        title: 'Offer & Finances',
        timelineWindow: '4–6 Months Before Arrival',
        order: 1,
        milestones: [
          {
            milestoneId: 'ca-loa-pal',
            title: 'Accept LOA, Pay Tuition & Obtain PAL (If Required)',
            description:
              'Confirm your Letter of Acceptance (LOA), pay the 1st-year/semester deposit, and obtain a Provincial Attestation Letter (PAL) if applicable.',
            estimatedCostLabel: 'CAD 15,000–25,000 tuition',
            processingTimeLabel: '1–4 weeks',
            dependsOnMilestoneIds: [],
            officialLinks: [
              {
                label: 'IRCC Study in Canada',
                url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada.html'
              }
            ],
            documents: [
              {
                docId: 'ca-doc-loa',
                label: 'DLI Letter of Acceptance (LOA) & PAL',
                formattingTip: 'Verify Designated Learning Institution (DLI) number.'
              }
            ]
          },
          {
            milestoneId: 'ca-gic',
            title: 'Fund Canadian GIC (~CAD 20,635)',
            description:
              'Open a Guaranteed Investment Certificate (GIC) with Scotiabank, CIBC, RBC, or ICICI Bank Canada to satisfy living expense proof.',
            estimatedCostLabel: 'CAD 20,635 + ~CAD 200 fee',
            processingTimeLabel: '5–10 business days',
            dependsOnMilestoneIds: ['ca-loa-pal'],
            officialLinks: [],
            documents: [
              {
                docId: 'ca-doc-gic',
                label: 'GIC Investment Certificate',
                formattingTip: 'PDF certificate showing full CAD 20,635+ deposit.'
              }
            ]
          }
        ]
      },
      {
        stageKey: 'VISA_COMPLIANCE',
        title: 'Visa & Compliance',
        timelineWindow: '2–4 Months Before Arrival',
        order: 2,
        milestones: [
          {
            milestoneId: 'ca-medical',
            title: 'Complete Upfront IRCC Medical Exam',
            description:
              'Visit an IRCC-designated panel physician for an upfront immigration medical exam.',
            estimatedCostLabel: 'INR 6,500–9,000',
            processingTimeLabel: '2–5 days',
            dependsOnMilestoneIds: [],
            officialLinks: [],
            documents: [
              {
                docId: 'ca-doc-medical',
                label: 'eMedical Information Sheet (UMI)',
                formattingTip: 'Upload UMI sheet with your IRCC application.'
              }
            ]
          },
          {
            milestoneId: 'ca-study-permit',
            title: 'Submit IRCC Study Permit & Biometrics',
            description:
              'File your Study Permit application (CAD 150 + CAD 85 biometrics) with LOA, PAL, GIC, SOP, and medical proof, then complete VFS biometrics.',
            estimatedCostLabel: 'CAD 235',
            processingTimeLabel: '4–10 weeks',
            dependsOnMilestoneIds: ['ca-gic', 'ca-medical'],
            officialLinks: [
              {
                label: 'IRCC Study Permit Guide',
                url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit.html'
              }
            ],
            documents: []
          }
        ]
      },
      {
        stageKey: 'HOUSING_TRAVEL',
        title: 'Housing & Travel',
        timelineWindow: '1 Month Before Arrival',
        order: 3,
        milestones: [
          {
            milestoneId: 'ca-housing',
            title: 'Confirm Canadian Housing & Book Flight',
            description:
              'Secure campus residence or shared off-campus housing and book your flight after Port of Entry (POE) Letter of Introduction approval.',
            estimatedCostLabel: 'CAD 800–1,400 / month',
            processingTimeLabel: '2–3 weeks',
            dependsOnMilestoneIds: ['ca-study-permit'],
            officialLinks: [],
            documents: []
          }
        ]
      },
      {
        stageKey: 'ARRIVAL_30_DAYS',
        title: 'First 30 Days',
        timelineWindow: 'Days 1–30 After Arrival',
        order: 4,
        milestones: [
          {
            milestoneId: 'ca-sin-bank',
            title: 'Collect Study Permit at Airport, Get SIN & Activate GIC',
            description:
              'Present your POE Letter at Canadian immigration to receive your physical Study Permit, apply for a Social Insurance Number (SIN) at Service Canada, and release your first GIC installment.',
            estimatedCostLabel: 'Free (CAD 0)',
            processingTimeLabel: '1 week',
            dependsOnMilestoneIds: ['ca-housing'],
            officialLinks: [],
            documents: [
              {
                docId: 'ca-doc-permit',
                label: 'Physical Study Permit + SIN Confirmation',
                formattingTip: 'Verify work-hours eligibility printed on your Study Permit.'
              }
            ]
          }
        ]
      }
    ]
  }
];

let seedPromise: Promise<void> | null = null;

export async function ensurePostSelectionTemplatesSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const count = await PostSelectionTemplateModel.countDocuments({});
      if (count === 0) {
        for (const tpl of SEED_POST_SELECTION_TEMPLATES) {
          await PostSelectionTemplateModel.findOneAndUpdate(
            { country: tpl.country },
            { $setOnInsert: tpl },
            { upsert: true }
          );
        }
      }
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
