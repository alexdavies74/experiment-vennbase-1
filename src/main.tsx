import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { VennbaseProvider } from "@vennbase/react";
import { db } from "./db";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <VennbaseProvider db={db}>
      <App />
    </VennbaseProvider>
  </StrictMode>
);
