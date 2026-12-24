/** What is shown between choosing a program and its page: its name, and what is being done. */

import { useEffect, useState } from "react";
import { useSuggestions } from "../../app/suggestions.ts";
import { defineText, useText } from "../../app/text.ts";
import { Ring } from "./Ring.tsx";
import css from "./Start.module.css";

const text = defineText({
  en: {
    read: "Reading the requirements",
    count: (credits: number) => (credits > 0 ? `Adding up ${credits} credits` : "Adding it all up"),
    next: "Finding your next courses",
  },
  fr: {
    read: "Lecture des exigences",
    count: (credits) => (credits > 0 ? `Calcul des ${credits} crédits` : "Calcul des crédits"),
    next: "Recherche de vos prochains cours",
  },
});

/** Long enough to read a step, in milliseconds. */
const STEP = 550;
/** The page can do without suggestions, so it does not wait for them longer than this. */
const PATIENCE = 1500;

interface Props {
  title: string;
  /** Of the whole program, once it is read. */
  credits: number | undefined;
  onDone: () => void;
}

export function Making({ title, credits, onDone }: Props) {
  const t = useText(text);
  const { list } = useSuggestions();
  const [step, setStep] = useState(0);
  const isReady = [credits !== undefined, true, list !== undefined][step];
  useEffect(() => {
    if (!isReady && step < 2) return;
    const go = () => (step < 2 ? setStep(step + 1) : onDone());
    const timer = setTimeout(go, isReady ? STEP : PATIENCE);
    return () => clearTimeout(timer);
  }, [step, isReady, onDone]);
  return (
    <section className={`${css.start} ${css.making}`}>
      <div className={css.ask}>
        <Ring busy />
        <h1 id="program">{title}</h1>
        <p role="status" className={css.step}>
          <span key={step}>{[t.read, t.count(credits ?? 0), t.next][step]}</span>
        </p>
      </div>
    </section>
  );
}
