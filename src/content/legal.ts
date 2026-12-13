/**
 * Legal page outlines, from Material docs 01 (Privacy), 02 (Terms) and
 * 03 (Account Deletion). These are DRAFTS marked "not for publication until
 * verified" — the pages render a draft banner and are excluded from search
 * engines until `final` is set to true after legal review.
 *
 * Text in [BRACKETS] is a placeholder from the source drafts.
 */
export type LegalSection = { heading: string; body: string };
export type LegalDoc = {
  title: string;
  intro: string;
  effectiveDate: string;
  final: boolean;
  sections: LegalSection[];
};

export const privacy: LegalDoc = {
  title: "Privacy Policy",
  intro: "This policy will explain what information Focusy processes, why, and the choices you have.",
  effectiveDate: "[DATE]",
  final: false,
  sections: [
    { heading: "Scope", body: "This policy covers Focusy on the web, iOS, and Android. [CONFIRM WHICH PRODUCTS ARE RELEASED]" },
    {
      heading: "Information we process",
      body: "This may include account identifiers, task titles and descriptions, deadlines, schedules, focus-session records, and device and diagnostic information. [CONFIRM ACTUAL FIELDS, STORAGE LOCATION, AND ANALYTICS / CRASH REPORTING]",
    },
    {
      heading: "Why we process it",
      body: "To provide productivity features, sync your data, authenticate you, troubleshoot problems, keep the service secure, and respond to support requests. [REMOVE ANY PURPOSE NOT ACTUALLY USED]",
    },
    { heading: "Sharing and service providers", body: "[LIST EACH VERIFIED HOSTING, AUTHENTICATION, EMAIL, AND CRASH-REPORTING PROVIDER, ITS PURPOSE, AND ANY INTERNATIONAL TRANSFERS]" },
    { heading: "Retention and deletion", body: "[INSERT ACTUAL RETENTION PERIODS, ACCOUNT-DELETION PROCESS, AND BACKUP DELETION SCHEDULE]" },
    { heading: "Security", body: "[DESCRIBE ACTUAL SAFEGUARDS — NO PROMISES OF ABSOLUTE SECURITY]" },
    { heading: "Your choices and rights", body: "[ACCOUNT SETTINGS, EXPORT AND DELETION OPTIONS, PRIVACY CONTACT, REGIONAL RIGHTS AFTER LEGAL REVIEW]" },
    { heading: "Children", body: "[INTENDED AUDIENCE, MINIMUM AGE, PARENTAL CONSENT APPROACH]" },
    { heading: "Changes and contact", body: "[HOW UPDATES ARE COMMUNICATED] · Contact: [PRIVACY EMAIL] · Operator: [LEGAL ENTITY / NAME]" },
  ],
};

export const terms: LegalDoc = {
  title: "Terms of Service",
  intro: "These terms will govern your use of Focusy's web and mobile products.",
  effectiveDate: "[DATE]",
  final: false,
  sections: [
    { heading: "Acceptance and eligibility", body: "[MINIMUM AGE AND JURISDICTIONAL AVAILABILITY]" },
    { heading: "Accounts", body: "You're responsible for keeping your credentials safe and for providing accurate registration information where required." },
    { heading: "Permitted use", body: "Focusy is for lawful personal productivity and task management. Unauthorized access, abuse, or interference with the service is not allowed." },
    { heading: "Your content", body: "You keep ownership of your tasks and schedule content. [DEFINE THE LIMITED LICENSE NEEDED TO STORE, PROCESS, AND SYNC IT]" },
    { heading: "Availability and backups", body: "The service may sometimes be interrupted. [ACTUAL OFFLINE BEHAVIOR, SYNC LIMITATIONS, EXPORT OPTIONS, RECOVERY COMMITMENTS]" },
    { heading: "Fees and subscriptions", body: "[DECISION REQUIRED: FREE ONLY / PAID FEATURES]" },
    { heading: "Suspension and termination", body: "[REASONABLE GROUNDS, NOTICE, AND DATA HANDLING AFTER CLOSURE]" },
    { heading: "Disclaimers and liability", body: "[COUNSEL TO COMPLETE]" },
    { heading: "Governing law, disputes, and contact", body: "[COUNSEL TO COMPLETE] · Contact: [SUPPORT EMAIL] · Operator: [LEGAL ENTITY]" },
  ],
};

export const accountDeletion: LegalDoc = {
  title: "Account Deletion",
  intro: "How to delete your Focusy account and the information associated with it, on web, iOS, and Android.",
  effectiveDate: "[DATE]",
  final: false,
  sections: [
    { heading: "Delete in the app", body: "[SETTINGS › ACCOUNT › DELETE ACCOUNT — VERIFY]" },
    { heading: "Request deletion on the web", body: "[PUBLIC DELETION REQUEST URL — VERIFY]" },
    { heading: "Other ways to ask", body: "[EMAIL / FORM — VERIFY]" },
    { heading: "What is deleted", body: "Your account identifiers, tasks, deadlines, work logs, focus sessions, preferences, and linked sign-in tokens. [CONFIRM AGAINST ACTUAL SCHEMA]" },
    { heading: "What may be kept", body: "[NARROW LEGAL, FRAUD-PREVENTION, BILLING, AND BACKUP EXCEPTIONS WITH PRECISE TIMELINES]" },
    { heading: "Timeline", body: "Acknowledgement: [TIMEFRAME] · Active data deleted: [TIMEFRAME] · Backups expire: [TIMEFRAME]" },
    { heading: "Across your devices", body: "Deletion applies to every synced device. Deleted data must not reappear when an offline device reconnects." },
  ],
};
