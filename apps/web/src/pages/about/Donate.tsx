import { useEffect, useState } from "react";
import { say } from "../../app/overlay.ts";
import { Page } from "../../app/Page.tsx";
import { percent } from "../../app/format.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import type { Language } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./Donate.module.css";

const EMAIL = "donate@uoplan.party";

const text = defineText({
  en: {
    title: "Support uoplan",
    intro: "uoplan is free, has no ads, and is run by students. Donations help keep it that way.",
    raised: "raised so far",
    goal: (goal: string, share: string) => `${share} of the ${goal} goal`,
    reached: (goal: string) => `The ${goal} goal is reached. Thank you.`,
    how: "How to donate",
    transfer:
      "Send an Interac e-Transfer from your bank to this address. It is deposited automatically, so you do not need a security question.",
    copy: "Copy address",
    copied: "Address copied",
    notCopied: "Your browser did not allow copying. Select the address instead.",
    note: "Donations cannot be refunded, give no tax receipt, and do not unlock anything.",
  },
  fr: {
    title: "Soutenir uoplan",
    intro:
      "uoplan est gratuit, sans publicité, et tenu par des étudiants. Vos dons l’aident à le rester.",
    raised: "recueillis jusqu’à présent",
    goal: (goal, share) => `${share} de l’objectif de ${goal}`,
    reached: (goal) => `L’objectif de ${goal} est atteint. Merci.`,
    how: "Comment faire un don",
    transfer:
      "Envoyez un virement Interac à cette adresse à partir de votre banque. Le dépôt est automatique : aucune question de sécurité n’est nécessaire.",
    copy: "Copier l’adresse",
    copied: "Adresse copiée",
    notCopied: "Votre navigateur n’a pas permis la copie. Sélectionnez plutôt l’adresse.",
    note: "Les dons ne sont pas remboursables, ne donnent pas droit à un reçu fiscal et ne débloquent rien.",
  },
});

interface Donations {
  goalCents: number;
  totalCents: number;
  currency: string;
  /** What the money is for, in English. */
  reason?: string;
}

/** `null` when the total cannot be shown; donating works without it. */
function useDonations(): Donations | null | undefined {
  const [donations, setDonations] = useState<Donations | null>();
  useEffect(() => {
    const load = async () => {
      const response = await fetch("/api/donations");
      if (!response.ok) throw new Error(`Donations: ${response.status}`);
      setDonations((await response.json()) as Donations);
    };
    load().catch(() => setDonations(null));
  }, []);
  return donations;
}

export function Donate() {
  const t = useText(text);
  const donations = useDonations();
  const copy = () => {
    navigator.clipboard.writeText(EMAIL).then(
      () => say(t.copied),
      () => say(t.notCopied),
    );
  };
  return (
    <Page title={t.title} narrow>
      <h1>{t.title}</h1>
      <p className={css.intro}>{t.intro}</p>
      {donations !== null && (
        <section className={`card ${css.total}`}>
          {donations ? <Total donations={donations} /> : <Skeleton height="100%" />}
        </section>
      )}
      <section className="card stack">
        <h2>{t.how}</h2>
        <p>{t.transfer}</p>
        <div className="row">
          <b className={css.email}>{EMAIL}</b>
          <Button look="primary" onClick={copy}>
            {t.copy}
          </Button>
        </div>
        <p className="mute small">{t.note}</p>
      </section>
    </Page>
  );
}

function Total({ donations }: { donations: Donations }) {
  const t = useText(text);
  const language = useLanguage();
  const { goalCents, totalCents, currency, reason } = donations;
  const money = (cents: number) => formatMoney(language, cents, currency);
  const share = goalCents > 0 ? totalCents / goalCents : 0;
  return (
    <>
      <p>
        <b className={css.amount}>{money(totalCents)}</b> {t.raised}
      </p>
      {goalCents > 0 && (
        <>
          <div className={css.bar}>
            <div style={{ width: percent("en", Math.min(1, share)) }} />
          </div>
          <p className="mute">
            {share >= 1
              ? t.reached(money(goalCents))
              : t.goal(money(goalCents), percent(language, share))}
          </p>
        </>
      )}
      {reason && language === "en" && <p className="mute small">{reason}</p>}
    </>
  );
}

const formatMoney = (language: Language, cents: number, currency: string): string =>
  new Intl.NumberFormat(`${language}-CA`, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
