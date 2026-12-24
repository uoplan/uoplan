/** Cloudflare's check that a person is asking, loaded only when it is needed. */

interface Turnstile {
  render: (
    box: HTMLElement,
    options: {
      sitekey: string;
      appearance: "interaction-only";
      callback: (token: string) => void;
      "error-callback": () => void;
      "expired-callback": () => void;
      "timeout-callback": () => void;
    },
  ) => string;
  remove: (widget: string) => void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? "0x4AAAAAADGEYLH_6_yl1r5j";

let loading: Promise<Turnstile> | undefined;

function load(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = Object.assign(document.createElement("script"), { src: SCRIPT, async: true });
    script.addEventListener("load", () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error("No Turnstile")),
    );
    script.addEventListener("error", () => {
      script.remove();
      loading = undefined;
      reject(new Error("Turnstile did not load"));
    });
    document.head.append(script);
  });
  return loading;
}

/** A token for one request. A question, if there has to be one, appears in `box`. */
export async function proveHuman(box: HTMLElement): Promise<string> {
  const turnstile = await load();
  let widget: string | undefined;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => reject(new Error("Turnstile check failed"));
      widget = turnstile.render(box, {
        sitekey: SITE_KEY,
        appearance: "interaction-only",
        callback: resolve,
        "error-callback": fail,
        "expired-callback": fail,
        "timeout-callback": fail,
      });
    });
  } finally {
    if (widget) turnstile.remove(widget);
  }
}
