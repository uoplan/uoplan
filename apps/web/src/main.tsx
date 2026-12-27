import "./ui/styles.css";
import "./ui/motion.css";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { startAnalytics } from "./app/analytics.ts";
import { reloadOnce } from "./app/data.ts";
import { watchKeyboard } from "./app/keyboard.ts";
import { keepPlaces } from "./app/place.ts";
import { planner } from "./app/planner.ts";
import { router } from "./routes.tsx";

keepPlaces(router);

createRoot(document.querySelector("#root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

// A page of an older release asks for a script that is gone. The browser may keep the
// home page under its name, which is what the site answers, so that is fetched again too.
addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  const refresh = async () => {
    const file = /https?:\S+\.js/.exec(event.payload.message)?.[0];
    if (file) await fetch(file, { cache: "reload" }).catch(() => {});
    reloadOnce();
  };
  void refresh();
});

void planner.start();
watchKeyboard();
// Once its address bar is small, Firefox on iPhones shows the page below the lowest place where
// anything can be fixed. The tabs float there, as they cannot reach the edge of the screen.
if (navigator.userAgent.includes("FxiOS")) document.documentElement.dataset.tabs = "float";
startAnalytics();
// Shows the notifications of people who asked for them.
if (import.meta.env.PROD) void navigator.serviceWorker?.register("/sw.js");
