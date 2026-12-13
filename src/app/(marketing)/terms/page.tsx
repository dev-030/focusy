import { LegalPage, legalMetadata } from "@/components/legal-page";
import { terms } from "@/content/legal";

export const metadata = legalMetadata(terms, "/terms");

export default function TermsPage() {
  return <LegalPage doc={terms} />;
}
