import { client } from "./auth";
import type { Snapshot, Change } from "./domain";
export async function readRuns() {
  const { data, error } = await client!.rpc("run_snapshot");
  if (error && !["42501", "PGRST301"].includes(error.code)) throw error;
  return data as Snapshot | null;
}
export async function writeRun(
  group: string,
  request: string,
  command: Change,
) {
  const { data, error } = await client!.rpc("save_run_change", {
    g: group,
    request_id: request,
    command,
  });
  if (error) throw error;
  return data as string;
}

import type { Mutation, Play } from "./play";
export async function readPlay(booking: string) {
  const { data, error } = await client!.rpc("event_play_snapshot", { booking });
  if (error) throw error;
  return data as Play | null;
}
export async function writePlay(
  g: string,
  event_id: string,
  request_id: string,
  change: Mutation,
) {
  const { data, error } = await client!.rpc("save_play_change", {
    g,
    request_id,
    command: { ...change, event_id },
  });
  if (error) throw error;
  return data as string;
}

export async function readStats(range: {
  from_time: string | null;
  until_time: string | null;
}) {
  const { data, error } = await client!.rpc("stats_snapshot", range);
  if (error) throw error;
  return data as import("./stats/analytics").Source | null;
}
