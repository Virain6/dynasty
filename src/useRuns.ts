import { useCallback, useEffect, useRef, useState } from "react";
import { readRuns, writeRun } from "./data";
import type { Change, Snapshot } from "./domain";
export type Save = (change: Change) => Promise<string | undefined>;
export type Screen = { data: Snapshot; save: Save };
export function useRuns() {
  const [data, setData] = useState<Snapshot | null>();
  const [issue, setIssue] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const serial = useRef(0);
  const writing = useRef(false);
  const retry = useRef(new Map<string, string>());
  const refresh = useCallback(async () => {
    const id = ++serial.current;
    try {
      const result = await readRuns();
      if (id === serial.current) {
        if (!result) retry.current.clear();
        setData(result);
        setIssue("");
      }
      return result;
    } catch {
      if (id === serial.current)
        setIssue("Could not refresh. Check your connection and retry.");
    }
  }, []);
  useEffect(() => {
    function focus() {
      if (document.visibilityState === "visible" && navigator.onLine)
        void refresh();
    }
    function network() {
      if (navigator.onLine) setIssue("Checking access…");
      else serial.current++;
      setOffline(!navigator.onLine);
      focus();
    }
    void refresh();
    document.addEventListener("visibilitychange", focus);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    return () => {
      serial.current++;
      document.removeEventListener("visibilitychange", focus);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, [refresh]);
  useEffect(() => {
    if (message !== "Saved.") return;
    const timer = window.setTimeout(() => setMessage(""), 2500);
    return () => window.clearTimeout(timer);
  }, [message]);
  const save: Save = async (change) => {
    if (!data || writing.current || !navigator.onLine) return;
    const key = JSON.stringify([data.group_id, change]);
    const request = retry.current.get(key) ?? crypto.randomUUID();
    retry.current.set(key, request);
    writing.current = true;
    setBusy(true);
    setMessage("");
    try {
      const id = await writeRun(data.group_id, request, change);
      retry.current.delete(key);
      setMessage("Saved.");
      await refresh();
      return id;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "PT409") {
        await refresh();
        setMessage(
          "Someone changed this record. Review the latest values and try again.",
        );
      } else if (code === "42501") {
        retry.current.clear();
        setData(null);
      } else
        setMessage(
          code?.startsWith("2")
            ? "Update rejected. Check your entries and refresh."
            : "Save unconfirmed. Retry with the same values.",
        );
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };
  return { data, refresh, save, busy, issue, message, offline };
}
