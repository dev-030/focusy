import { LegalPage, legalMetadata } from "@/components/legal-page";
import { privacy } from "@/content/legal";

export const metadata = legalMetadata(privacy, "/privacy");

export default function PrivacyPage() {
  return <LegalPage doc={privacy} />;
}
