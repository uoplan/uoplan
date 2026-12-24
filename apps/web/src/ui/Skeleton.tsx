import css from "./Skeleton.module.css";

/** Stands in for something that is still loading, at its real size. */
export const Skeleton = ({
  width,
  height,
}: {
  width?: number | string;
  height: number | string;
}) => (
  <span aria-hidden="true" data-skeleton="" className={css.skeleton} style={{ width, height }} />
);
