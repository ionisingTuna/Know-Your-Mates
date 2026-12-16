import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, Check, Pencil, RefreshCw, Share2, Sparkles } from "lucide-react";
import {
  FACT_PROMPTS,
  QUIZ_SIZE,
  type Fact,
  type StoredQuiz,
  loadQuiz,
  saveQuiz,
  shuffle,
  verdictFor,
} from "@/lib/quiz";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "KnowYou | The friendship quiz" },
      {
        name: "description",
        content:
          "Write a quiz about a friend, guess the answers, and see how many little things you remember.",
      },
      { property: "og:title", content: "KnowYou | The friendship quiz" },
      {
        property: "og:description",
        content:
          "Write a quiz about a friend, guess the answers, and see how many little things you remember.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Screen = "home" | "build" | "quiz" | "reveal";

type AnsweredFact = { fact: Fact; chosenText: string };

function Index() {
  const [screen, setScreen] = useState<Screen>("home");
  const [friendName, setFriendName] = useState("");
  const [saved, setSaved] = useState<StoredQuiz | null>(null);

  useEffect(() => {
    // Hydrate from localStorage after mount: SSR must render the empty state
    // first, so this cannot be a lazy useState initializer (hydration mismatch).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(loadQuiz());
  }, []);

  // ---- Builder state ----
  const [prompts, setPrompts] = useState<string[]>(() => shuffle(FACT_PROMPTS).slice(0, QUIZ_SIZE));
  const [buildIndex, setBuildIndex] = useState(0);
  const [question, setQuestion] = useState<string>(prompts[0] ?? FACT_PROMPTS[0] ?? "");
  const [optionTexts, setOptionTexts] = useState<string[]>(["", "", "", ""]);
  const [correctIdx, setCorrectIdx] = useState<number | null>(null);
  const [draftFacts, setDraftFacts] = useState<Fact[]>([]);

  // ---- Quiz state ----
  const [quizFacts, setQuizFacts] = useState<Fact[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [answered, setAnswered] = useState<AnsweredFact[]>([]);
  const [lastScore, setLastScore] = useState(0);
  const shuffledRef = useRef<{ id: string; options: { text: string; correct: boolean }[] }>({
    id: "",
    options: [],
  });

  const canSave = useMemo(() => {
    const filled = optionTexts.map((t) => t.trim()).filter(Boolean);
    return (
      filled.length >= 2 && correctIdx !== null && (optionTexts[correctIdx]?.trim().length ?? 0) > 0
    );
  }, [optionTexts, correctIdx]);

  function resetBuilder() {
    setPrompts(shuffle(FACT_PROMPTS).slice(0, QUIZ_SIZE));
    setBuildIndex(0);
    setDraftFacts([]);
  }

  function startBuild(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setFriendName(trimmed);
    resetBuilder();
    setQuestion(prompts[0] ?? FACT_PROMPTS[0] ?? "");
    setOptionTexts(["", "", "", ""]);
    setCorrectIdx(null);
    setScreen("build");
  }

  function loadDraftPrompt(nextIndex: number, nextPrompts: string[]) {
    setQuestion(nextPrompts[nextIndex] ?? FACT_PROMPTS[0] ?? "");
    setOptionTexts(["", "", "", ""]);
    setCorrectIdx(null);
    setBuildIndex(nextIndex);
  }

  function saveFact() {
    if (!canSave) return;
    const fact: Fact = {
      id: `fact-${buildIndex}`,
      question: question.trim().endsWith("?") ? question.trim() : `${question.trim()}?`,
      options: optionTexts
        .map((text, i) => ({ text: text.trim(), correct: i === correctIdx }))
        .filter((o) => o.text.length > 0),
    };
    const next = [...draftFacts, fact];
    setDraftFacts(next);
    if (buildIndex + 1 < QUIZ_SIZE) {
      loadDraftPrompt(buildIndex + 1, prompts);
    } else {
      setBuildIndex(QUIZ_SIZE);
    }
  }

  function skipFact() {
    if (buildIndex + 1 < QUIZ_SIZE) {
      loadDraftPrompt(buildIndex + 1, prompts);
    } else {
      setBuildIndex(QUIZ_SIZE);
    }
  }

  function startQuiz() {
    setQuizFacts(shuffle(draftFacts));
    setQuizIndex(0);
    setChosen(null);
    setAnswered([]);
    setScreen("quiz");
  }

  function chooseOption(text: string) {
    if (chosen) return;
    setChosen(text);
    window.setTimeout(() => {
      const fact = quizFacts[quizIndex];
      if (!fact) return;
      const next = [...answered, { fact, chosenText: text }];
      setAnswered(next);
      if (quizIndex + 1 < quizFacts.length) {
        setQuizIndex(quizIndex + 1);
        setChosen(null);
      } else {
        const correct = next.filter(
          (a) => a.chosenText === a.fact.options.find((o) => o.correct)?.text,
        ).length;
        const score = Math.round((correct / next.length) * 100);
        setLastScore(score);
        const stored: StoredQuiz = {
          friendName,
          facts: draftFacts,
          bestScore: saved?.bestScore != null ? Math.max(saved.bestScore, score) : score,
          totalQuestions: draftFacts.length,
        };
        saveQuiz(stored);
        setSaved(stored);
        setScreen("reveal");
      }
    }, 380);
  }

  function retakeSaved() {
    if (!saved) return;
    setFriendName(saved.friendName);
    setDraftFacts(saved.facts);
    startQuizWith(saved.facts);
  }

  function startQuizWith(facts: Fact[]) {
    setQuizFacts(shuffle(facts));
    setQuizIndex(0);
    setChosen(null);
    setAnswered([]);
    setScreen("quiz");
  }

  function clearSaved() {
    try {
      localStorage.removeItem("knowyou:quiz");
    } catch {
      // ignore
    }
    setSaved(null);
  }

  async function shareResult() {
    const summary = `I scored ${lastScore}% on "How well do you know ${friendName}" — ${verdictFor(lastScore).title}. Think you can beat me?`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "KnowYou", text: summary });
        return;
      }
      await navigator.clipboard.writeText(summary);
    } catch {
      // user cancelled or clipboard unavailable
    }
  }

  if (screen === "home") {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 font-body text-ink sm:px-9">
        <header className="flex items-center justify-between gap-4 border-b border-ink/15 py-5">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-xl bg-coral font-display text-xl font-bold text-ink"
            >
              K
            </span>
            <span className="font-display text-xl font-bold tracking-tight">KnowYou</span>
          </div>
          <a
            href="#how-to-play"
            className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-bold underline decoration-ink/30 underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            How to play <ArrowDown aria-hidden="true" className="size-4" />
          </a>
        </header>
        <main>
          <section
            className="grid items-center gap-10 pt-10 pb-9 sm:pt-16 lg:grid-cols-[1fr_0.83fr] lg:gap-16 lg:pt-20 lg:pb-16"
            aria-labelledby="landing-title"
          >
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-ink/20 bg-paper px-3 py-1.5 text-xs font-bold tracking-wide">
                <span aria-hidden="true" className="size-2 rounded-full bg-coral" /> The friendship
                quiz
              </p>
              <h1
                id="landing-title"
                className="mt-5 max-w-[16ch] font-display text-[clamp(2.5rem,6.25vw,5rem)] leading-[0.99] font-black tracking-[-0.045em] text-balance"
              >
                How well do you know your mates?
              </h1>
              <p className="mt-5 max-w-[40ch] text-base leading-relaxed text-ink/80 sm:text-lg">
                Their coffee order. Their karaoke song. Turn the little things you know about a
                friend into a quiz and see what you remember.
              </p>
              <form
                className="mt-7 max-w-lg"
                onSubmit={(event) => {
                  event.preventDefault();
                  startBuild(friendName);
                }}
              >
                <label htmlFor="friend" className="block text-sm font-bold">
                  Who's the quiz about?
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="friend"
                    value={friendName}
                    maxLength={30}
                    onChange={(event) => setFriendName(event.target.value)}
                    placeholder="e.g. Maya"
                    autoComplete="off"
                    required
                    className="min-h-12 min-w-0 flex-1 rounded-xl border border-ink/30 bg-paper px-4 text-base placeholder:text-ink/55 focus-visible:outline-2 focus-visible:outline-offset-2"
                  />
                  <button
                    type="submit"
                    disabled={!friendName.trim()}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-bold text-paper enabled:hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:bg-ink/10 disabled:text-ink/65"
                  >
                    Build a quiz <ArrowRight aria-hidden="true" className="size-4" />
                  </button>
                </div>
              </form>
            </div>
            <QuizExample />
          </section>

          {saved && (
            <section aria-label="Saved quiz" className="mb-10 max-w-lg">
              <div className="relative rounded-2xl bg-white p-5 ring-1 ring-black/5">
                <div className="absolute inset-0 -z-10 translate-x-1.5 translate-y-1.5 rounded-2xl bg-sun/50" />
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-teal">
                    Saved quiz
                  </span>
                  {saved.bestScore != null && (
                    <span className="text-[11px] font-semibold text-ink/45">
                      Best score {saved.bestScore}%
                    </span>
                  )}
                </div>
                <p className="mt-2 font-display text-2xl font-bold tracking-tight">
                  {saved.friendName}
                </p>
                <p className="mt-0.5 text-sm text-ink/55">
                  {saved.totalQuestions} facts waiting to be guessed
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={retakeSaved}
                    className="flex-1 rounded-xl bg-ink py-3.5 text-sm font-bold text-paper"
                  >
                    Take it now
                  </button>
                  <button
                    onClick={clearSaved}
                    aria-label="Delete saved quiz"
                    className="grid size-11 place-items-center self-center rounded-xl bg-cream text-ink/50 ring-1 ring-ink/10"
                  >
                    <RefreshCw className="size-4" />
                  </button>
                </div>
              </div>
            </section>
          )}

          <section
            id="how-to-play"
            className="scroll-mt-5 border-t border-ink/15 pt-8 pb-10 sm:pt-10"
            aria-labelledby="how-title"
          >
            <h2 id="how-title" className="font-display text-3xl font-bold tracking-tight">
              How to play
            </h2>
            <ol className="mt-5 grid list-none gap-3 sm:grid-cols-3">
              <li className="rounded-2xl border border-ink/15 bg-paper px-5 py-4">
                <span className="font-display text-sm font-black">01</span>
                <h3 className="mt-1 font-display text-xl font-bold">Pick a mate</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink/80">
                  Start with a name or nickname.
                </p>
              </li>
              <li className="rounded-2xl border border-ink/15 bg-paper px-5 py-4">
                <span className="font-display text-sm font-black">02</span>
                <h3 className="mt-1 font-display text-xl font-bold">Make the quiz</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink/80">
                  Use the prompts or write your own. Add a right answer and a few decoys.
                </p>
              </li>
              <li className="rounded-2xl border border-ink/15 bg-paper px-5 py-4">
                <span className="font-display text-sm font-black">03</span>
                <h3 className="mt-1 font-display text-xl font-bold">See how you did</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink/80">
                  Take the quiz, see your score, or share your result.
                </p>
              </li>
            </ol>
            <p className="mt-5 text-sm text-ink/80">
              No account needed. Your last completed quiz is saved in this browser.
            </p>
          </section>
        </main>
      </div>
    );
  }

  if (screen === "build") {
    const done = buildIndex >= QUIZ_SIZE;
    return (
      <Shell>
        <Header
          right={
            <span className="text-xs font-semibold uppercase tracking-[0.15em] text-ink/45">
              Step 2 of 3
            </span>
          }
        />
        <div className="px-5 pt-4">
          <Progress value={(done ? QUIZ_SIZE : buildIndex) / QUIZ_SIZE} />
        </div>

        {!done ? (
          <>
            <section className="px-5 pt-5">
              <p className="text-sm font-semibold text-teal">You're writing about</p>
              <h1 className="heading-display mt-1 max-w-[16ch] text-4xl">{friendName}</h1>
              <p className="mt-2 max-w-[40ch] text-sm text-ink/60 text-pretty">
                Add the facts you're sure about. You'll get one chance to guess each later.
              </p>
            </section>

            <section className="px-5 pt-5">
              <div className="relative">
                <div className="absolute inset-0 translate-x-2 translate-y-2 rotate-2 rounded-2xl bg-sun/50" />
                <div className="absolute inset-0 translate-x-1 translate-y-1 -rotate-1 rounded-2xl bg-rose/40" />
                <div
                  className="relative rounded-2xl bg-white p-5 ring-1 ring-black/5 anim-flip"
                  key={buildIndex}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-coral">
                      Fact {String(buildIndex + 1).padStart(2, "0")}
                    </span>
                    <span className="text-[11px] font-semibold text-ink/40">of {QUIZ_SIZE}</span>
                  </div>

                  <label className="sr-only" htmlFor="question">
                    Question
                  </label>
                  <div className="mt-3 flex items-start gap-2">
                    <textarea
                      id="question"
                      value={question}
                      rows={2}
                      maxLength={90}
                      onChange={(e) => setQuestion(e.target.value)}
                      className="min-h-0 w-full flex-1 resize-none bg-transparent font-display text-2xl font-bold leading-tight tracking-tight outline-none"
                    />
                    <Pencil className="mt-2 size-4 shrink-0 text-ink/25" />
                  </div>

                  <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.15em] text-ink/40">
                    Tap the one that's true
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2.5">
                    {optionTexts.map((text, i) => {
                      const isCorrect = correctIdx === i;
                      return (
                        <div key={i} className="relative">
                          <input
                            value={text}
                            maxLength={40}
                            placeholder={`Option ${i + 1}`}
                            onChange={(e) => {
                              const next = [...optionTexts];
                              next[i] = e.target.value;
                              setOptionTexts(next);
                            }}
                            onClick={() => setCorrectIdx(i)}
                            className={`w-full rounded-xl bg-cream px-3 py-3.5 pr-8 text-sm font-semibold outline-none ring-1 transition placeholder:font-normal placeholder:text-ink/35 ${
                              isCorrect
                                ? "bg-teal/10 ring-2 ring-teal text-ink"
                                : "ring-ink/10 focus:ring-2 focus:ring-coral"
                            }`}
                          />
                          {isCorrect && (
                            <span className="pointer-events-none absolute right-2.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-full bg-teal text-paper">
                              <Check className="size-3" strokeWidth={3} />
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section className="px-5 mt-5">
              <button
                onClick={saveFact}
                disabled={!canSave}
                className="w-full rounded-xl bg-coral py-4 font-display text-lg font-bold tracking-tight text-paper ring-1 ring-coral/40 transition enabled:hover:brightness-105 disabled:opacity-40"
              >
                Save this fact
              </button>
              <button
                onClick={skipFact}
                className="mt-2.5 w-full py-3 text-sm font-semibold text-ink/55"
              >
                Skip this one
              </button>
            </section>
          </>
        ) : (
          <section className="px-5 pt-8">
            <div className="relative rounded-2xl bg-white p-6 ring-1 ring-black/5 anim-pop">
              <div className="absolute inset-0 -z-10 translate-x-2 translate-y-2 rounded-2xl bg-rose/40" />
              <Sparkles className="size-6 text-sun" strokeWidth={2.5} />
              <p className="mt-3 font-display text-3xl font-bold tracking-tight text-balance">
                {draftFacts.length} facts about {friendName}, locked in.
              </p>
              <p className="mt-2 text-sm text-ink/60">
                {draftFacts.length >= 3
                  ? "No peeking while you take it. Ready?"
                  : "Add at least 3 facts so the quiz is worth taking."}
              </p>
              {draftFacts.length >= 3 && (
                <button
                  onClick={startQuiz}
                  className="mt-5 w-full rounded-xl bg-ink py-4 font-display text-lg font-bold tracking-tight text-paper"
                >
                  Start the quiz
                </button>
              )}
              {draftFacts.length < 3 && (
                <button
                  onClick={() => {
                    const remaining = shuffle(FACT_PROMPTS).filter((p) => !prompts.includes(p));
                    const nextPrompts = [...prompts.slice(0, buildIndex - 1), ...remaining];
                    setPrompts(nextPrompts);
                    loadDraftPrompt(buildIndex - 1, nextPrompts);
                  }}
                  className="mt-5 w-full rounded-xl bg-coral py-4 font-display text-lg font-bold tracking-tight text-paper"
                >
                  Add more facts
                </button>
              )}
              <button
                onClick={() => setScreen("home")}
                className="mt-2.5 w-full py-3 text-sm font-semibold text-ink/55"
              >
                Back home
              </button>
            </div>
          </section>
        )}
      </Shell>
    );
  }

  if (screen === "quiz") {
    const fact = quizFacts[quizIndex];
    if (!fact) {
      setScreen("home");
      return null;
    }
    if (shuffledRef.current.id !== fact.id) {
      shuffledRef.current = { id: fact.id, options: shuffle(fact.options) };
    }
    const options = shuffledRef.current.options;
    const correctText = fact.options.find((o) => o.correct)?.text ?? "";
    return (
      <Shell>
        <Header
          right={
            <span className="text-xs font-semibold uppercase tracking-[0.15em] text-ink/45">
              {quizIndex + 1} / {quizFacts.length}
            </span>
          }
        />
        <div className="px-5 pt-4">
          <Progress value={(quizIndex + (chosen ? 1 : 0)) / quizFacts.length} />
        </div>

        <section className="px-5 pt-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-coral">
            Do you really know {friendName}?
          </p>
          <div className="relative mt-3">
            <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-2xl bg-sun/50" />
            <div
              className="relative rounded-2xl bg-white p-5 ring-1 ring-black/5 anim-flip"
              key={quizIndex}
            >
              <p className="font-display text-2xl font-bold leading-tight tracking-tight text-balance">
                {fact.question}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {options.map((o) => {
                  const isChosen = chosen === o.text;
                  const isRight = chosen !== null && o.text === correctText;
                  return (
                    <button
                      key={o.text}
                      onClick={() => chooseOption(o.text)}
                      disabled={chosen !== null}
                      className={`rounded-xl px-3 py-3.5 text-sm font-semibold ring-1 transition ${
                        isRight
                          ? "bg-teal text-paper ring-teal"
                          : isChosen
                            ? "bg-coral text-paper ring-coral"
                            : "bg-cream text-ink ring-ink/10 enabled:hover:ring-coral/50"
                      }`}
                    >
                      {o.text}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <div className="mt-auto px-5 pb-7">
          <p className="text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/35">
            Answer from the gut
          </p>
        </div>
      </Shell>
    );
  }

  // ---- Reveal ----
  const v = verdictFor(lastScore);
  const ringStyle = {
    background: `conic-gradient(var(--color-coral) 0deg, var(--color-coral) ${lastScore * 3.6}deg, color-mix(in oklab, var(--color-paper) 12%, transparent) ${lastScore * 3.6}deg 360deg)`,
  };
  return (
    <Shell>
      <Header
        right={
          <span className="text-xs font-semibold uppercase tracking-[0.15em] text-ink/45">
            Step 3 of 3
          </span>
        }
      />
      <section className="px-5 pt-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-ink/40">
          Score reveal
        </p>
        <div className="relative mt-3 overflow-hidden rounded-2xl bg-ink p-5 text-paper anim-pop">
          {["left-8", "left-24", "left-40", "left-56", "left-72"].map((pos, i) => (
            <span
              key={pos}
              className={`anim-confetti absolute top-0 size-2 rounded-full ${pos}`}
              style={
                [
                  { background: "var(--color-sun)" },
                  { background: "var(--color-rose)", animationDelay: "0.15s" },
                  { background: "var(--color-teal)", animationDelay: "0.3s" },
                  { background: "var(--color-coral)", animationDelay: "0.45s" },
                  { background: "var(--color-sun)", animationDelay: "0.6s" },
                ][i] as CSSProperties
              }
            />
          ))}
          <div className="flex items-center gap-4">
            <div className="relative grid size-24 shrink-0 place-items-center">
              <div className="absolute inset-0 rounded-full" style={ringStyle} />
              <div className="absolute inset-[7px] rounded-full bg-ink" />
              <div className="relative text-center">
                <span className="font-display text-3xl font-bold leading-none">{lastScore}%</span>
                <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.15em] text-paper/50">
                  score
                </span>
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-sun">Verdict</p>
              <p className="mt-1 font-display text-2xl font-bold leading-tight tracking-tight text-balance">
                {v.title}
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-[40ch] text-sm text-paper/70 text-pretty">{v.blurb}</p>
        </div>
      </section>

      <section className="px-5 pt-6">
        <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.15em] text-ink/40">
          The damage, question by question
        </p>
        <div className="space-y-3">
          {answered.map(({ fact, chosenText }, i) => {
            const correctText = fact.options.find((o) => o.correct)?.text ?? "";
            const right = chosenText === correctText;
            return (
              <div key={`${fact.id}-${i}`} className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium">{fact.question}</p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      right ? "bg-teal/15 text-teal" : "bg-coral/15 text-coral"
                    }`}
                  >
                    {right ? "Nailed it" : "Missed"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-ink/60">
                  {right ? (
                    <>
                      You said <span className="font-semibold text-teal">{correctText}</span>.
                      Correct.
                    </>
                  ) : (
                    <>
                      You said <span className="font-semibold text-coral">{chosenText}</span> — it's{" "}
                      <span className="font-semibold text-teal">{correctText}</span>.
                    </>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-auto px-5 pb-7 pt-6">
        <div className="flex gap-2">
          <button
            onClick={() => startQuizWith(draftFacts)}
            className="flex-1 rounded-xl bg-cream py-4 font-display text-base font-bold tracking-tight ring-1 ring-ink/15"
          >
            Try again
          </button>
          <button
            onClick={shareResult}
            className="grid size-14 place-items-center self-center rounded-xl bg-cream text-ink ring-1 ring-ink/15"
            aria-label="Share result"
          >
            <Share2 className="size-5" />
          </button>
        </div>
        <button
          onClick={() => {
            resetBuilder();
            setScreen("home");
          }}
          className="mt-2.5 w-full rounded-xl bg-coral py-4 font-display text-lg font-bold tracking-tight text-paper ring-1 ring-coral/40"
        >
          Build a new quiz
        </button>
      </section>
    </Shell>
  );
}

function QuizExample() {
  return (
    <figure className="relative isolate mx-auto w-full max-w-[29rem] px-2 pt-5 pb-3 sm:px-5 sm:pt-8 sm:pb-5">
      <div
        aria-hidden="true"
        className="absolute inset-3 -z-10 rotate-3 rounded-3xl border border-ink/20 bg-rose sm:inset-6"
      />
      <div className="relative -rotate-2 rounded-3xl border border-ink/20 bg-paper p-5 shadow-lg shadow-ink/10 sm:p-7">
        <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/15 pb-3 text-xs font-bold tracking-wide uppercase">
          Sample question
          <span className="rounded-full bg-sun px-2.5 py-1">01 / 06</span>
        </figcaption>
        <p className="mt-4 font-display text-2xl leading-tight font-bold tracking-tight sm:text-3xl">
          What's Maya's coffee order?
        </p>
        <ul className="mt-4 grid list-none grid-cols-2 gap-2 text-sm font-bold">
          <li className="flex items-center rounded-xl border border-ink/20 bg-cream p-2.5 sm:p-3">
            Flat white
          </li>
          <li className="flex items-center justify-between gap-1 rounded-xl border border-ink/25 bg-teal/35 p-2.5 sm:p-3">
            Iced latte <Check aria-label="Correct answer" className="size-4 shrink-0" role="img" />
          </li>
          <li className="flex items-center rounded-xl border border-ink/20 bg-cream p-2.5 sm:p-3">
            Cappuccino
          </li>
          <li className="flex items-center rounded-xl border border-ink/20 bg-cream p-2.5 sm:p-3">
            Black coffee
          </li>
        </ul>
      </div>
    </figure>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-cream font-body text-ink">
      {children}
    </div>
  );
}

function Header({ right }: { right?: ReactNode }) {
  return (
    <header className="flex items-center justify-between px-5 pb-3 pt-5">
      <div className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-xl bg-coral font-display text-lg font-bold leading-none text-paper">
          K
        </span>
        <span className="font-display text-lg font-bold tracking-tight">KnowYou</span>
      </div>
      {right}
    </header>
  );
}

function Progress({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10">
      <div
        className="h-full rounded-full bg-coral transition-all duration-500"
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }}
      />
    </div>
  );
}
