import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { say } from "../../app/overlay.ts";
import { Page } from "../../app/Page.tsx";
import { percent } from "../../app/format.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import type { Language } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import { Logo } from "../../ui/Logo.tsx";
import css from "./Donate.module.css";

const EMAIL = "donate@uoplan.party";

const text = defineText({
  en: {
    title: "Support uoplan",
    intro: "uoplan is free, has no ads, and is run by students. Donations help keep it that way.",
    raised: "raised so far",
    goal: (goal: string, share: string) => `${share} of the ${goal} goal`,
    reached: (goal: string) => `The ${goal} goal is reached. Thank you.`,
    transfer: "Send an Interac e-Transfer to",
    automatic: "It is deposited automatically, without a security question.",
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
    transfer: "Envoyez un virement Interac à",
    automatic: "Le dépôt est automatique, sans question de sécurité.",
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
  // Without a total to show, the hat is whole.
  const share = donations ? shareOf(donations) : donations === null ? 1 : 0;
  return (
    <Page title={t.title}>
      <div className={css.sheet}>
        <div className={css.hat} style={{ "--share": Math.min(1, share) } as CSSProperties}>
          <Logo size={260} />
          <div>
            <Logo size={260} />
          </div>
        </div>
        <div className={css.words}>
          <h1>{t.title}</h1>
          <p>{t.intro}</p>
          {donations !== null && (
            <p className={css.total}>{donations && <Total donations={donations} />}</p>
          )}
          <p className={css.how}>{t.transfer}</p>
          <button type="button" className={css.email} title={t.copy} onClick={copy}>
            <b>{EMAIL}</b>
            <Icon name="copy" />
          </button>
          <p className="mute small">
            {t.automatic} {t.note}
          </p>
        </div>
      </div>
    </Page>
  );
}

const shareOf = ({ goalCents, totalCents }: Donations): number =>
  goalCents > 0 ? totalCents / goalCents : 1;

function Total({ donations }: { donations: Donations }) {
  const t = useText(text);
  const language = useLanguage();
  const { goalCents, totalCents, currency } = donations;
  const money = (cents: number) => formatMoney(language, cents, currency);
  const share = shareOf(donations);
  return (
    <>
      <b>{money(totalCents)}</b> {t.raised}
      {goalCents > 0 && (
        <span>
          {share >= 1
            ? t.reached(money(goalCents))
            : t.goal(money(goalCents), percent(language, share))}
        </span>
      )}
    </>
  );
}

const formatMoney = (language: Language, cents: number, currency: string): string =>
  new Intl.NumberFormat(`${language}-CA`, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
