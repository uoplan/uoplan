import { useId } from "react";
import type { ReactNode } from "react";
import css from "./FileButton.module.css";
import { Icon } from "./Icon.tsx";

interface Props {
  accept: string;
  onChoose: (file: File) => void;
  children: ReactNode;
  /** The main thing to do here. */
  primary?: boolean;
}

/** Chooses a file, which can also be dropped on it. */
export function FileButton({ accept, onChoose, children, primary }: Props) {
  const id = useId();
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- dropping is an extra; the input works by itself
    <label
      htmlFor={id}
      className={`${css.file} ${primary ? css.primary : ""}`}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const [file] = event.dataTransfer.files;
        if (file) onChoose(file);
      }}
    >
      <input
        id={id}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(event) => {
          const [file] = event.target.files ?? [];
          if (file) onChoose(file);
          // The same file can then be chosen again.
          event.target.value = "";
        }}
      />
      <Icon name="upload" />
      {children}
    </label>
  );
}
