import type { Metadata } from "next";
import { MoreScreen } from "@/components/app/screens/more";

export const metadata: Metadata = { title: "More" };

export default function MorePage() {
  return <MoreScreen />;
}
