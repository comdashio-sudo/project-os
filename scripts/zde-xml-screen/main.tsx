// The e-invoice month screen with the try-out month (coordinator 2026-12-24), built by vite.config.ts here: the server's answer is view.json, made by
// scripts/zatca-sample.ts from the engine itself. ?promise=en|ur shows the promise line in that language. No server, nothing stored.
import React from "react";
import { createRoot } from "react-dom/client";
import "./harness.css";
import ZeroDataEntryXmlMonth from "@/pages/ZeroDataEntryXmlMonth";
import { LanguageProvider } from "@/contexts/LanguageContext";
const p = new URLSearchParams(location.search).get("promise");
createRoot(document.getElementById("root")!).render(<LanguageProvider><ZeroDataEntryXmlMonth promiseLang={p === "en" || p === "ur" ? p : "ar"} /></LanguageProvider>);
