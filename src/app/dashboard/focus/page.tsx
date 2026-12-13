import type { Metadata } from "next";
import { FocusScreen } from "@/components/app/screens/focus";

export const metadata: Metadata = { title: "Focus" };

export default function FocusPage() {
  return <FocusScreen />;
}
