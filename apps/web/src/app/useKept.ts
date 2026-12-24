import { useState } from "react";

/** The last value there was, so that a list does not blink while the next one is worked out. */
export function useKept<T>(value: T | undefined): T | undefined {
  const [last, setLast] = useState(value);
  if (value !== undefined && value !== last) setLast(value);
  return value ?? last;
}
