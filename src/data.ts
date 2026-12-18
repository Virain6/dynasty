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
