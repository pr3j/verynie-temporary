/**
 * Translation layer for the whole interface.
 *
 * Strings live in per-language dictionaries (en.ts, de.ts, fa.ts) keyed by a
 * stable id. Components call `useI18n()` and then `tr("key")` or
 * `tr("key", { name })` for interpolation. Missing keys fall back to
 * English, then to the key itself, so a partial dictionary never breaks the
 * screen.
 */
import { createContext, useContext, useMemo } from "react";

import { EN } from "./en";
import { EN_APP } from "./enApp";
import { EN_CONTENT } from "./enContent";
import { DE } from "./de";
import { DE_APP } from "./deApp";
import { DE_CONTENT } from "./deContent";
import { DE_CONTENT_2 } from "./deContent2";
import { FA } from "./fa";
import { FA_APP } from "./faApp";
import { FA_CONTENT } from "./faContent";

export type Lang = "en" | "de" | "fa";

export type Dict = Record<string, string | string[]>;

export const LANGS: { id: Lang; label: string; dir: "ltr" | "rtl" }[] = [
  { id: "en", label: "English", dir: "ltr" },
  { id: "de", label: "Deutsch", dir: "ltr" },
  { id: "fa", label: "فارسی", dir: "rtl" },
];

const DICTS: Record<Lang, Dict> = {
  en: { ...EN_CONTENT, ...EN_APP, ...EN },
  de: { ...DE_CONTENT, ...DE_CONTENT_2, ...DE_APP, ...DE },
  fa: { ...FA_CONTENT, ...FA_APP, ...FA },
};

function interpolate(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  let out = text;
  for (const k of Object.keys(vars)) {
    out = out.split(`{${k}}`).join(String(vars[k]));
  }
  return out;
}

export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const entry = DICTS[lang][key] ?? EN[key];
  if (typeof entry === "string") return interpolate(entry, vars);
  return interpolate(key, vars);
}

export function translateList(lang: Lang, key: string): string[] {
  const entry = DICTS[lang][key] ?? EN[key];
  if (Array.isArray(entry)) return entry;
  if (typeof entry === "string") return [entry];
  return [key];
}

export interface I18n {
  lang: Lang;
  tr: (key: string, vars?: Record<string, string | number>) => string;
  tList: (key: string) => string[];
}

export const I18nCtx = createContext<I18n>({
  lang: "en",
  tr: (key) => key,
  tList: (key) => [key],
});

export function useI18n(): I18n {
  const ctx = useContext(I18nCtx);
  const lang = ctx.lang;
  const value = useMemo<I18n>(
    () => ({
      lang,
      tr: (key, vars) => translate(lang, key, vars),
      tList: (key) => translateList(lang, key),
    }),
    [lang]
  );
  return value;
}
