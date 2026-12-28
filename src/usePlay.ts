import { useCallback, useEffect, useRef, useState } from "react";
import { readPlay, writePlay } from "./data";
import type { Mutation, Play } from "./play";
import type { Snapshot } from "./domain";
type Submission = { id: string; change: Mutation; done: (id: string) => void };
export type Submit = (
  change: Mutation,
  done: (id: string) => void,
  requestId?: string,
) => void;
export function usePlay(
  data: Snapshot,
  event: string,
  refresh: () => Promise<unknown>,
) {
  const [play, set] = useState<Play>();
  const [pending, hold] = useState<Submission>();
  const [busy, working] = useState(false);
  const [error, report] = useState("");
  const [failed, fail] = useState(false);
  const serial = useRef(0);
  const lock = useRef(false);
  const load = useCallback(async () => {
    const n = ++serial.current;
    try {
      const latest = await readPlay(event);
      if (n !== serial.current) return;
      if (!latest) {
        set(undefined);
        hold(undefined);
        fail(true);
        await refresh();
        return;
      }
      set(latest);
      fail(false);
      return latest;
    } catch (err) {
      if (n === serial.current) {
        if (
          ["42501", "PGRST301"].includes((err as { code?: string }).code ?? "")
        ) {
          set(undefined);
          hold(undefined);
          await refresh();
        }
        fail(true);
      }
    }
  }, [event, refresh]);
  useEffect(() => {
    void load();
    return () => {
      serial.current++;
    };
  }, [data, load]);
  async function send(s: Submission) {
    if (lock.current || !navigator.onLine) return;
    lock.current = true;
    working(true);
    report("");
    try {
      const result = await writePlay(data.group_id, event, s.id, s.change);
      hold(undefined);
      await load();
      s.done(result);
      await refresh();
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (code === "PT409" || code.startsWith("2") || code === "42501") {
        hold(undefined);
        report(
          code === "PT409"
            ? "Changed elsewhere. Review the latest data below."
            : "Update rejected. Check players, scores and event status.",
        );
        await refresh();
      } else {
        hold(s);
        report("Save unconfirmed. Retry the same submission.");
      }
    } finally {
      working(false);
      lock.current = false;
    }
  }
  const submit: Submit = (change, done, requestId) => {
    if (!pending) void send({ change, done, id: requestId ?? crypto.randomUUID() });
  };
  return {
    play,
    submit,
    busy,
    error,
    failed,
    load,
    pending,
    retry: () => pending && void send(pending),
  };
}
