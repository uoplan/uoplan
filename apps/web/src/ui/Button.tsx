import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import css from "./Button.module.css";
import { Icon } from "./Icon.tsx";
import type { IconName } from "./Icon.tsx";

interface Look {
  /**
   * - `primary`: the one thing to do here
   * - `plain`: the usual button
   * - `quiet`: no outline, for lesser actions
   */
  look?: "primary" | "plain" | "quiet";
  icon?: IconName;
}

const classes = (look: Look["look"] = "plain", more = "") => `${css.button} ${css[look]} ${more}`;

export type ButtonProps = ComponentProps<"button"> &
  Look & {
    /** For a button that switches something on. */
    pressed?: boolean;
  };

export const Button = ({
  look,
  icon,
  pressed,
  className,
  children,
  ...rest
}: ButtonProps) => (
  <button type="button" aria-pressed={pressed} className={classes(look, className)} {...rest}>
    {icon && <Icon name={icon} />}
    {children}
  </button>
);

export const IconButton = ({
  icon,
  label,
  size,
  className = "",
  ...rest
}: Omit<ButtonProps, "children"> & { icon: IconName; label: string; size?: number }) => (
  <Button aria-label={label} title={label} className={`${css.square} ${className}`} {...rest}>
    <Icon name={icon} size={size} />
  </Button>
);

/** A link that looks like a button. */
export const LinkButton = createLink(
  ({ look, icon, className, children, ...rest }: ComponentProps<"a"> & Look) => (
    <a className={classes(look, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </a>
  ),
);
