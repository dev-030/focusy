/**
 * From Material doc 09 (Support and FAQ). Only questions with confirmed
 * answers are published. Entries with `publish: false` still have
 * placeholders in the draft and are hidden until engineering verifies them.
 */
export type FaqItem = { q: string; a: string; publish: boolean };

export const faq: FaqItem[] = [
  {
    q: "Is Focusy available yet?",
    a: "Not yet. We're stabilizing the web version first, then opening a limited beta. iOS and Android apps will follow once they meet our reliability bar and app store requirements.",
    publish: true,
  },
  {
    q: "How do I add a task?",
    a: "Use Quick Add on the Today screen, or open the task form to add a due date and an estimate of how many hours the work will take.",
    publish: true,
  },
  {
    q: "What is The One Thing?",
    a: "It's the one task you choose as today's highest priority. It links to the original task, so any focus time or logged work counts toward that task.",
    publish: true,
  },
  {
    q: "How is progress calculated?",
    a: "The progress line shows the work recorded against a task compared with its estimated total effort. Urgency is shown separately, so a task can be urgent and nearly done at the same time.",
    publish: true,
  },
  {
    q: "Is the Eisenhower Matrix a separate list?",
    a: "No. It's another view of your existing tasks, arranged by urgency and importance. Change a task in one place and it changes everywhere.",
    publish: true,
  },
  {
    q: "Which platforms will Focusy support?",
    a: "The web first, then iOS and Android. All three are designed to share one account and one set of tasks.",
    publish: true,
  },
  // --- Hidden until verified (placeholders in Material doc 09) ---
  { q: "Can I use the app offline?", a: "[VERIFY SUPPORTED OFFLINE ACTIONS AND LIMITATIONS]", publish: false },
  { q: "What if my changes do not sync?", a: "[VERIFY SYNC STATUS UI AND SUPPORT PATH]", publish: false },
  { q: "Can I edit or remove a focus session?", a: "[VERIFY]", publish: false },
  { q: "How do I delete my account?", a: "[VERIFIED IN-APP PATH] or [WEB REQUEST URL]", publish: false },
  { q: "How do I export my data?", a: "[VERIFY EXPORT FEATURE OR STATE THAT IT IS NOT AVAILABLE]", publish: false },
];

export const publishedFaq = faq.filter((f) => f.publish);
