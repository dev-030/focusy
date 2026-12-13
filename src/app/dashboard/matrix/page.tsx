import type { Metadata } from "next";
import { MatrixScreen } from "@/components/app/screens/matrix";

export const metadata: Metadata = { title: "Matrix" };

export default function MatrixPage() {
  return <MatrixScreen />;
}
