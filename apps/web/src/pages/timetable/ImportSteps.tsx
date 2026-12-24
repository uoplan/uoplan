/** How to bring a timetable from uoZone: the steps, played by one drawing while their numbers fill up. */

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { defineText, useText } from "../../app/text.ts";
import css from "./ImportSteps.module.css";

const isMac = /Mac/.test(navigator.userAgent);

/** Phones cannot save a page. */
const isPhone = !matchMedia("(any-hover: hover)").matches;
const showsMac = isMac && !isPhone;
const keys = showsMac ? "⌘S" : "Ctrl+S";

const text = defineText({
  en: {
    steps: [
      "In uoZone, open My Class Schedule in English and choose List View",
      isPhone ? `On a computer, save the page with ${keys}` : `Save the page with ${keys}`,
      "Choose that page",
    ],
  },
  fr: {
    steps: [
      "Dans uoZone, ouvrez My Class Schedule en anglais et choisissez List View",
      isPhone
        ? `Sur un ordinateur, enregistrez la page avec ${keys}`
        : `Enregistrez la page avec ${keys}`,
      "Choisissez cette page",
    ],
  },
});

/** Each class as [column, top, height] of the week, and how much is written beside it in the list. */
const CLASSES = [
  [0, 60, 34, 150],
  [1, 84, 44, 186],
  [2, 60, 34, 128],
  [3, 104, 50, 168],
  [4, 72, 40, 142],
] as const;
const COLUMN = 53.6;

const BEFORE = -1;

/** `choose` is what the last step asks to press. */
export function ImportSteps({ choose }: { choose: ReactNode }) {
  const t = useText(text);
  // Whoever chooses a step wants to look at it, so it stays.
  const [plays, setPlays] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  // It opens as it ends, so that the first step moves too.
  const [step, setStep] = useState(plays ? BEFORE : 0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setStep((now) => Math.max(now, 0)));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className={css.steps} data-plays={plays || undefined}>
      <Drawing scene={step === BEFORE ? t.steps.length - 1 : step} />
      <ol className={css.list}>
        {t.steps.map((name, i) => (
          <li key={name} aria-current={i === step ? "step" : undefined}>
            <button
              type="button"
              onClick={() => {
                setPlays(false);
                setStep(i);
              }}
            >
              <span className={css.glass}>
                <i
                  onTransitionEnd={() => {
                    if (plays && i === step) setStep((step + 1) % t.steps.length);
                  }}
                />
                <b>{i + 1}</b>
              </span>
              {name}
            </button>
            {i === t.steps.length - 1 && choose}
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The same page in all steps: a week that becomes a list, a saved page, and a week again.
 * Everything is always there, and the style sheet says where it is in each scene.
 */
function Drawing({ scene }: { scene: number }) {
  const isList = scene < 2;
  return (
    <svg className={css.stage} viewBox="0 0 400 190" data-scene={scene} aria-hidden="true">
      <g className={css.sheet}>
        <rect x="50" y="12" width="300" height="166" rx="14" className={css.paper} />
        <text x="66" y="37" className={`${css.site} ${css.theirs}`}>
          uoZone
        </text>
        <text x="66" y="37" className={`${css.site} ${css.ours}`}>
          uoplan
        </text>
        <g className={css.views}>
          <rect x="160" y="22" width="178" height="22" rx="11" className={css.track} />
          <rect
            x={isList ? 163 : 221}
            y="25"
            width={isList ? 58 : 114}
            height="16"
            rx="8"
            className={css.thumb}
          />
          <text x="192" y="36.5">
            List View
          </text>
          <text x="278" y="36.5">
            Weekly Calendar View
          </text>
        </g>
        {[1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${63 + i * COLUMN} 56v110`} className={css.column} />
        ))}
        {CLASSES.map(([column, top, height, words], i) => (
          <g key={column}>
            <rect
              className={css.class}
              x={66 + (isList ? 0 : column * COLUMN)}
              y={isList ? 58 + i * 22 : top}
              width={isList ? 38 : COLUMN - 6}
              height={isList ? 14 : height}
              rx={isList ? 5 : 7}
              fill={`var(--c${i})`}
            />
            <rect className={css.words} x="114" y={62 + i * 22} width={words} height="6" rx="3" />
          </g>
        ))}
      </g>
      <text x="268" y="158" className={css.file}>
        My Class Schedule.html
      </text>
      <Key x={showsMac ? 62 : 44} width={showsMac ? 40 : 58} label={showsMac ? "⌘" : "Ctrl"} />
      <Key x={110} width={40} label="S" />
      <path d="M0 0v19l4.6-4.2 3.2 7.4 3.8-1.6-3.2-7.3 6.6-.4z" className={css.pointer} />
    </svg>
  );
}

const Key = ({ x, width, label }: { x: number; width: number; label: string }) => (
  <g transform={`translate(${x} 62)`}>
    <g className={css.key}>
      <rect width={width} height="40" rx="10" />
      <text x={width / 2} y="25">
        {label}
      </text>
    </g>
  </g>
);
