/** How to save the timetable page of uoZone: the steps, each drawn while its number fills up. */

import { useState } from "react";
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
      "Choose the saved page here",
    ],
  },
  fr: {
    steps: [
      "Dans uoZone, ouvrez My Class Schedule en anglais et choisissez List View",
      isPhone
        ? `Sur un ordinateur, enregistrez la page avec ${keys}`
        : `Enregistrez la page avec ${keys}`,
      "Choisissez ici la page enregistrée",
    ],
  },
});

const SCENES = [ListView, SavePage, ChooseFile];

export function ImportSteps() {
  const t = useText(text);
  const [step, setStep] = useState(0);
  // Whoever chooses a step wants to look at it, so it stays.
  const [plays, setPlays] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const Scene = SCENES[step];
  return (
    <div className={css.steps} data-plays={plays || undefined}>
      <svg key={step} className={css.stage} viewBox="0 0 400 200" aria-hidden="true">
        <Scene />
      </svg>
      <ol className={css.list}>
        {t.steps.map((name, i) => (
          <li key={name}>
            <button
              type="button"
              aria-current={i === step ? "step" : undefined}
              onClick={() => {
                setPlays(false);
                setStep(i);
              }}
            >
              <span className={css.glass}>
                <i
                  onTransitionEnd={() => {
                    if (plays && i === step) setStep((step + 1) % SCENES.length);
                  }}
                />
                <b>{i + 1}</b>
              </span>
              {name}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

// The drawings show how each scene ends; the style sheet says how it gets there.

function ListView() {
  return (
    <Window>
      <text x="82" y="68" className={css.heading}>
        My Class Schedule
      </text>
      <circle cx="88" cy="88" r="6" className={css.radio} />
      <circle cx="88" cy="88" r="3" className={`${css.dot} ${css.picked}`} />
      <text x="100" y="92">
        List View
      </text>
      <circle cx="172" cy="88" r="6" className={css.radio} />
      <circle cx="172" cy="88" r="3" className={`${css.dot} ${css.unpicked}`} />
      <text x="184" y="92">
        Weekly Calendar View
      </text>
      <g className={css.classes}>
        <Classes />
      </g>
      <circle cx="88" cy="88" r="14" className={css.click} />
      <Pointer className={css.toListView} x={88} y={88} />
    </Window>
  );
}

function SavePage() {
  return (
    <>
      <Window>
        <g opacity="0.3">
          <Classes />
        </g>
      </Window>
      <Key x={showsMac ? 132 : 112} width={showsMac ? 56 : 76} label={showsMac ? "⌘" : "Ctrl"} />
      <Key x={200} width={56} label="S" />
      <Page className={css.saved} x={286} y={92} />
    </>
  );
}

function ChooseFile() {
  return (
    <>
      <Window>
        {[140, 198, 256, 314].map((x) => (
          <path key={x} d={`M${x} 52v148`} className={css.line} />
        ))}
        {[
          [0, 86, 62, 34],
          [1, 144, 84, 44],
          [0, 202, 62, 34],
          [2, 260, 108, 50],
          [3, 86, 120, 40],
          [1, 202, 128, 44],
        ].map(([color, x, y, height]) => (
          <rect
            key={`${x} ${y}`}
            className={css.class}
            x={x}
            y={y}
            width={50}
            height={height}
            rx={6}
            fill={`var(--c${color})`}
          />
        ))}
      </Window>
      <g className={css.dropped}>
        <Page x={180} y={84} />
        <Pointer x={206} y={128} />
      </g>
    </>
  );
}

const Window = ({ children }: { children: ReactNode }) => (
  <>
    <path d="M64 200V36a12 12 0 0112-12h248a12 12 0 0112 12v164" className={css.window} />
    <path d="M64 46h272" className={css.line} />
    {[80, 92, 104].map((x) => (
      <circle key={x} cx={x} cy="35" r="3.5" className={css.button} />
    ))}
    {children}
  </>
);

/** The page's list: a course's name, then its times. */
const Classes = () =>
  [0, 1, 2].map((i) => (
    <g key={i} transform={`translate(82 ${108 + i * 32})`}>
      <rect width="84" height="9" rx="4.5" fill={`var(--c${i}-ink)`} opacity="0.75" />
      <rect y="14" width="236" height="7" rx="3.5" className={css.words} />
    </g>
  ));

const Page = ({ x, y, className }: { x: number; y: number; className?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <g className={className}>
      <path d="M6 0h22l14 14v34a6 6 0 01-6 6H6a6 6 0 01-6-6V6a6 6 0 016-6z" className={css.page} />
      <path d="M10 24h22M10 32h22M10 40h14" className={css.pageLines} />
    </g>
  </g>
);

const Key = ({ x, width, label }: { x: number; width: number; label: string }) => (
  <g transform={`translate(${x} 92)`}>
    <rect y="5" width={width} height="50" rx="11" className={css.keyFoot} />
    <g className={css.key}>
      <rect width={width} height="50" rx="11" className={css.keyTop} />
      <text x={width / 2} y="32" className={css.keyLabel}>
        {label}
      </text>
    </g>
  </g>
);

const Pointer = ({ x, y, className }: { x: number; y: number; className?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path
      d="M0 0v19l4.6-4.2 3.2 7.4 3.8-1.6-3.2-7.3 6.6-.4z"
      className={`${css.pointer} ${className ?? ""}`}
    />
  </g>
);
