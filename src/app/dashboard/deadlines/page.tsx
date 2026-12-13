import type { Metadata } from "next";
import { DeadlinesScreen } from "@/components/app/screens/deadlines";

export const metadata: Metadata = { title: "Deadlines" };

export default function DeadlinesPage() {
  return <DeadlinesScreen />;
}
