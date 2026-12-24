import type { ReactNode } from "react";
import { Icon } from "./Icon.tsx";
import type { IconName } from "./Icon.tsx";
import css from "./Notice.module.css";

interface Props {
  icon: IconName;
  title: string;
  why: string;
  /** The button that leads on. */
  children: ReactNode;
  /** Whether this is all there is on the page. */
  isPage?: boolean;
}

/** In place of what should have been here: what happened and what to do about it. */
export function Notice({ icon, title, why, children, isPage }: Props) {
  const Title = isPage ? "h1" : "h2";
  const Box = isPage ? "main" : "div";
  return (
    <Box role={isPage ? undefined : "alert"} className={css.notice}>
      <span className={css.icon}>
        <Icon name={icon} size={30} />
      </span>
      <Title>{title}</Title>
      <p className="mute">{why}</p>
      {children}
    </Box>
  );
}
