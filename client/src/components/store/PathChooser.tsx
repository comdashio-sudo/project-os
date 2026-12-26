import { useLanguage } from "@/contexts/LanguageContext";
import { PATH_CHOOSER_WORDS, PATH_WORDS, STORE_PATHS, type StorePath } from "@shared/storePaths";
import React from "react";
import "./storePaths.css";

/** The store's first choice (owner 2026-12-25, MASTER EXECUTION ORDER section 2): three ways of getting the work done, each a link to its part of the page
 *  with how many offers it holds. Plain links in the drawn page, so the choice works before the app has started. */
/** «4 مفتوحة الآن»: only what is open or orderable today; the rest shows inside each section with its state (coordinator, 2026-12-25). */
export type PathCount = { open: number; all: number };
const countWords = (path: StorePath, count: PathCount, language: "ar" | "en" | "ur") => {
  if (count.open === 0) return PATH_WORDS[path].unit(count.all)[language];
  return language === "en" ? `${count.open} open now` : language === "ur" ? `${count.open} ابھی کھلے` : (count.open === 1 ? "واحد مفتوح الآن" : `${count.open} مفتوحة الآن`);
};
export function PathChooser({ counts, onPick }: { counts: Readonly<Record<StorePath, PathCount>>; onPick?: (path: StorePath) => void }) {
  const { language } = useLanguage();
  return (
    <nav className="sp-choose" aria-label={PATH_CHOOSER_WORDS.title[language]} data-section="paths">
      <p className="sp-choose-title">{PATH_CHOOSER_WORDS.title[language]} <span>{PATH_CHOOSER_WORDS.line[language]}</span></p>
      <ul>
        {STORE_PATHS.map(path => {
          const words = PATH_WORDS[path];
          return (
            <li key={path}>
              <a href="#needs" className="sp-path" data-path={path} data-cta={`path-${path}`} onClick={() => onPick?.(path)}>
                <PathIcon path={path} />
                <span className="sp-path-text"><b data-count={countWords(path, counts[path], language)}>{words.title[language]}</b><span>{words.line[language]}</span></span>
                <span className="sp-path-count">{countWords(path, counts[path], language)}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The heading of one way's part of the page, in the way's own colour. */
export function PathHeading({ path, id, children }: { path: StorePath; id?: string; children?: React.ReactNode }) {
  const { language } = useLanguage();
  const words = PATH_WORDS[path];
  return (
    <header className="sp-head" data-path={path}>
      <PathIcon path={path} />
      <div><h2 id={id} className="sl-h2">{words.title[language]}</h2><p className="sl-h2-line">{words.line[language]}</p>{children}</div>
    </header>
  );
}

function PathIcon({ path }: { path: StorePath }) {
  return (
    <span className="sp-icon" aria-hidden="true">
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {path === "self" ? <><path d="M5 20l8.5-8.5" /><path d="M15 4.5a4.5 4.5 0 0 0 5.9 5.9l-3.2 3.2-2.7-2.7 3.2-3.2" /><path d="M4 21l1.5-1.5" /></>
          : path === "done" ? <><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 20c.6-3.4 2.8-5.2 5.5-5.2s4.9 1.8 5.5 5.2" /><path d="M15.5 12.5l2.5 2.5 5-5.5" /></>
            : <><rect x="5" y="7" width="16" height="12" rx="3.5" /><path d="M13 7V4" /><circle cx="10" cy="13" r="1.2" fill="currentColor" /><circle cx="16" cy="13" r="1.2" fill="currentColor" /><path d="M3 12v3M23 12v3" /></>}
      </svg>
    </span>
  );
}
