/**
 * Feature copy, from Material doc 00 (Product Vision) section 5 and doc 05
 * (User Guide). Keep claims to what the product is designed to do; doc 07
 * says not to advertise offline sync, notifications, or cloud backup until
 * they are tested on release builds.
 */
export const features = [
  {
    id: "today",
    name: "Today",
    keyword: "Daily planner",
    summary: "A calm overview of what matters now.",
    body: "Quick Add, your next relevant task, today's One Thing, and a short list of items that need attention. No giant timers, no wall of stats.",
  },
  {
    id: "one-thing",
    name: "The One Thing",
    keyword: "Daily priority",
    summary: "One clear priority for the day.",
    body: "Pick an existing task as today's top priority. It stays linked to that task, so focus time and logged work count toward the same progress line.",
  },
  {
    id: "focus",
    name: "Focus",
    keyword: "Focus timer",
    summary: "A minimal timer that records real work.",
    body: "Start Focus from a task or goal to open a dedicated circular countdown. Pause, resume, stop, or minimize. Finished sessions update the task's work record.",
  },
  {
    id: "deadlines",
    name: "Deadlines",
    keyword: "Deadline tracker",
    summary: "Realistic pacing before things get urgent.",
    body: "Add a title, a due date, and how many hours the work will take. Focusy suggests a manageable daily pace from the time and effort left.",
  },
  {
    id: "matrix",
    name: "Eisenhower Matrix",
    keyword: "Prioritization",
    summary: "The same tasks, seen by urgency and importance.",
    body: "Your existing tasks, arranged by urgency and importance. Sort what to do first, schedule, delegate, or leave for later.",
  },
  {
    id: "log-work",
    name: "Log work",
    keyword: "Time tracking",
    summary: "Record time you already spent.",
    body: "Worked without the timer? Log the effort against the task so its progress stays honest.",
  },
] as const;

export const principles = [
  {
    title: "Enter it once",
    body: "One task record powers Today, Deadlines, Focus, and the Matrix. Nothing to keep in sync by hand.",
  },
  {
    title: "Decide less, do more",
    body: "Built to answer “what should I work on now?”",
  },
  {
    title: "Trustworthy numbers",
    body: "Accurate timing and durable work logs matter more to us than decorative effects.",
  },
  {
    title: "Accessible by design",
    body: "Readable contrast, keyboard and screen-reader support, text alongside color, and reduced-motion respect.",
  },
] as const;
