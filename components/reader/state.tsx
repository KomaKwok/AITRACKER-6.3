"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { freshReaderState, parseReaderState, text, type ReaderLocale, type ReaderState } from "@/components/reader/model";

type ReaderContextValue = {
  state: ReaderState;
  ready: boolean;
  previousVisit: string | null;
  name: string;
  identified: boolean;
  notice: string;
  setNotice: (message: string) => void;
  update: (transform: (state: ReaderState) => ReaderState) => void;
};
const ReaderContext = createContext<ReaderContextValue | null>(null);
export function useReader() {
  const value = useContext(ReaderContext);
  if (!value) throw new Error("Reading workspace is missing");
  return value;
}
export function ReaderProvider({ children, locale }: { children: React.ReactNode; locale: ReaderLocale }) {
  const [state, setState] = useState<ReaderState>(freshReaderState);
  const [ready, setReady] = useState(false);
  const [previousVisit, setPreviousVisit] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [identified, setIdentified] = useState(false);
  const [notice, setNotice] = useState("");
  const current = useRef(state);
  const storageKey = useRef("");
  const loaded = useRef(false);
  const writable = useRef(true);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    async function initialize() {
      let user = "guest";
      let displayName = "";
      try {
        const response = await fetch("/ts:auth/tauth/info.ashx", { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        if (response.ok && response.headers.get("content-type")?.includes("json")) {
          const payload: unknown = await response.json();
          if (payload && typeof payload === "object" && "EngName" in payload && typeof payload.EngName === "string" && /^[a-zA-Z0-9._-]{1,100}$/.test(payload.EngName)) {
            user = `user:${payload.EngName}`;
            displayName = "ChnName" in payload && typeof payload.ChnName === "string" ? payload.ChnName : payload.EngName;
          }
        }
      } catch { /* Identity is optional; local reading remains available. */ }
      finally { clearTimeout(timeout); }
      if (cancelled) return;
      const key = `ai-radar:reader:v1:${user}`;
      let saved = freshReaderState();
      writable.current = true;
      try { saved = parseReaderState(localStorage.getItem(key)); }
      catch {
        writable.current = false;
        setNotice(text(locale, "本地数据不可读取。本次更改仅保留在当前页面，原有数据不会被覆盖；请导出简报备份。", "Local data could not be read. Changes remain in memory without overwriting existing data; export a backup."));
      }
      const visit = new Date().toISOString();
      let baseline = saved.lastVisit;
      try {
        const session = sessionStorage.getItem(`${key}:session`);
        if (session) {
          const value: unknown = JSON.parse(session);
          if (value && typeof value === "object" && "started" in value && typeof value.started === "string" && Date.now() - Date.parse(value.started) < 30 * 60000 && "baseline" in value) {
            baseline = typeof value.baseline === "string" && Number.isFinite(Date.parse(value.baseline)) ? value.baseline : null;
          }
        }
        sessionStorage.setItem(`${key}:session`, JSON.stringify({ baseline, started: visit }));
      } catch { /* Session storage is optional. */ }
      const next = { ...saved, lastVisit: visit };
      if (writable.current) {
        try { localStorage.setItem(key, JSON.stringify(next)); }
        catch { writable.current = false; setNotice(text(locale, "浏览器无法保存数据，当前操作仍然可用，请及时导出简报。", "Browser storage is unavailable. You can keep reading; export your briefing.")); }
      }
      storageKey.current = key;
      current.current = next;
      loaded.current = true;
      setState(next); setPreviousVisit(baseline); setName(displayName); setIdentified(user !== "guest"); setReady(true);
    }
    void initialize();
    const synchronize = (event: StorageEvent) => {
      if (event.key !== storageKey.current) return;
      try {
        const next = parseReaderState(event.newValue);
        current.current = next; setState(next);
      } catch { setNotice(text(locale, "另一个标签页的数据无法读取，已保留当前阅读状态。", "Could not read changes from another tab; current state is preserved.")); }
    };
    window.addEventListener("storage", synchronize);
    return () => { cancelled = true; controller.abort(); clearTimeout(timeout); loaded.current = false; window.removeEventListener("storage", synchronize); };
  }, [locale]);

  const update = useCallback((transform: (value: ReaderState) => ReaderState) => {
    if (!loaded.current) return;
    let latest = current.current;
    if (writable.current) {
      try { latest = parseReaderState(localStorage.getItem(storageKey.current)); }
      catch { writable.current = false; }
    }
    const next = transform(latest);
    current.current = next; setState(next);
    if (!writable.current) return;
    try { localStorage.setItem(storageKey.current, JSON.stringify(next)); }
    catch {
      writable.current = false;
      setNotice(text(locale, "本地存储已满或被禁用，后续更改仅在当前页面保留，请导出备份。", "Local storage is full or disabled. Further changes remain in memory; export a backup."));
    }
  }, [locale]);

  return <ReaderContext.Provider value={{ state, ready, previousVisit, name, identified, notice, setNotice, update }}>{children}</ReaderContext.Provider>;
}