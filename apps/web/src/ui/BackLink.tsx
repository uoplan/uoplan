import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import css from "./BackLink.module.css";
import { Icon } from "./Icon.tsx";

/** Above a page's title: the page this one belongs to. */
export const BackLink = createLink(({ children, ...rest }: ComponentProps<"a">) => (
  <a {...rest} className={css.back}>
    <Icon name="left" />
    {children}
  </a>
));
