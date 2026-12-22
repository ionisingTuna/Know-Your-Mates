export type Option = {
  text: string;
  correct: boolean;
};

export type Fact = {
  id: string;
  question: string;
  options: Option[];
};

export type StoredQuiz = {
  friendName: string;
  facts: Fact[];
  bestScore: number | null;
  totalQuestions: number;
};

export const QUIZ_SIZE = 6;
export const MAX_OPTIONS = 4;

export const FACT_PROMPTS: string[] = [
  "What's my go-to comfort food?",
  "What's my dream vacation spot?",
  "What's my secret talent?",
  "What's my coffee order?",
  "What's my most-used emoji?",
  "What's my go-to karaoke song?",
  "What's my celebrity crush?",
  "What am irrationally afraid of?",
  "What's my pet's name?",
  "What's my dream job?",
];

export const VERDICTS: { min: number; title: string; blurb: string }[] = [
  {
    min: 90,
    title: "Best Friends Forever",
    blurb: "You nailed nearly all of them. Are you the same person?",
  },
  {
    min: 70,
    title: "Basically Siblings",
    blurb: "You know each other scarily well. A few gaps, nothing serious.",
  },
  {
    min: 50,
    title: "Pretty Solid",
    blurb: "You know the big stuff. Time to brush up on the details.",
  },
  {
    min: 30,
    title: "Casual Acquaintance",
    blurb: "Ouch. You've got some quality hangout time to schedule.",
  },
  {
    min: 0,
    title: "Total Strangers",
    blurb: "Were you even at the same birthday party? Go reconnect.",
  },
];

export function verdictFor(score: number): { min: number; title: string; blurb: string } {
  return (
    VERDICTS.find((v) => score >= v.min) ?? {
      min: 0,
      title: "Total Strangers",
      blurb: "Were you even at the same birthday party? Go reconnect.",
    }
  );
}

export function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = copy[i]!;
    const b = copy[j]!;
    copy[i] = b;
    copy[j] = a;
  }
  return copy;
}

// Prompt positions can be revisited after skips; saved-fact count cannot.
export function factId(buildIndex: number, savedCount: number): string {
  return `fact-${buildIndex}-${savedCount}`;
}

// Saved quizzes from older versions may contain duplicate IDs. Cache by the
// actual fact, not its ID, so choices always belong to the visible question.
export function shuffledOptionsForFact(
  fact: Fact,
  previous: { fact: Fact; options: Option[] } | null,
): { fact: Fact; options: Option[] } {
  return previous?.fact === fact ? previous : { fact, options: shuffle(fact.options) };
}

const STORAGE_KEY = "knowyou:quiz";

export function loadQuiz(): StoredQuiz | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredQuiz;
    if (!parsed.friendName || !Array.isArray(parsed.facts)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveQuiz(quiz: StoredQuiz) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(quiz));
  } catch {
    // storage unavailable — quiz just won't persist
  }
}
