import { LegalPage, legalMetadata } from "@/components/legal-page";
import { accountDeletion } from "@/content/legal";

export const metadata = legalMetadata(accountDeletion, "/account-deletion");

export default function AccountDeletionPage() {
  return <LegalPage doc={accountDeletion} />;
}
