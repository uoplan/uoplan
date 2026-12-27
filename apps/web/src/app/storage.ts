/** localStorage, which a browser may refuse. */

export function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // The setting still holds for this visit.
  }
}

export function storage(): Storage | undefined {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

/** Removes the random identifier that the site used to keep, to count visits. */
export function forgetVisitor(): void {
  const name = "ph_phc_BA34aHevue4iKEFtPauesTGycdNmxUJNCr4NhDJHFdYi_posthog";
  write(name, null);
  write("uoplan:analytics-opt-out", null);
  document.cookie = `${name}=; domain=.uoplan.party; path=/; max-age=0`;
}
