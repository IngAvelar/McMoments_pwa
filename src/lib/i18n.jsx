import { createContext, useContext, useMemo, useState } from "react";
import es from "../locales/es.json";
import en from "../locales/en.json";
import nahuatl from "../locales/nahuatl.json";

const LANG_KEY = "mcmoments_lang";

const dictionaries = {
  es,
  en,
  nah: nahuatl,
};

const I18nContext = createContext({
  lang: "es",
  setLang: () => {},
  t: (key) => key,
  languages: [],
});

function getByPath(obj, path) {
  return path.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), obj);
}

function interpolate(template, params = {}) {
  return String(template).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) =>
    Object.prototype.hasOwnProperty.call(params, k) ? String(params[k]) : `{{${k}}}`
  );
}

export function I18nProvider({ children }) {
  const initial = localStorage.getItem(LANG_KEY) || "es";
  const [lang, setLangState] = useState(dictionaries[initial] ? initial : "es");

  const setLang = (nextLang) => {
    const safeLang = dictionaries[nextLang] ? nextLang : "es";
    setLangState(safeLang);
    localStorage.setItem(LANG_KEY, safeLang);
  };

  const t = (key, params) => {
    const dict = dictionaries[lang] || dictionaries.es;
    const fallback = dictionaries.es;
    const value = getByPath(dict, key) ?? getByPath(fallback, key) ?? key;
    return interpolate(value, params);
  };

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      languages: [
        { code: "es", label: dictionaries.es.langName || "Español" },
        { code: "en", label: dictionaries.en.langName || "English" },
        { code: "nah", label: dictionaries.nah.langName || "Nahuatl" },
      ],
    }),
    [lang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
