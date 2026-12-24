import "./ui/styles.css";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { startAnalytics } from "./app/analytics.ts";
import { planner } from "./app/planner.ts";
import { router } from "./routes.tsx";

createRoot(document.querySelector("#root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

void planner.start();
startAnalytics();
// Shows the notifications of people who asked for them.
if (import.meta.env.PROD) void navigator.serviceWorker?.register("/sw.js");
