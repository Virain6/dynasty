import { client } from "../../src/auth";

const button = document.querySelector("button")!;
const output = document.querySelector("output")!;
const url = import.meta.env.VITE_SUPABASE_URL;
const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (
  !import.meta.env.DEV ||
  location.origin !== "http://127.0.0.1:5173" ||
  !client ||
  !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)
)
  throw Error("Use the linked local development server.");
// Retain the original browser token in memory only for this tab's lifetime.
// Subsequent probes deliberately bypass refresh to verify live revocation.
let original: string | undefined;
async function probe() {
  const { data } = await client!.auth.getSession();
  if (!data.session)
    return "Sign in through Dynatasy, then return here and run checks.";
  original ??= data.session.access_token;
  const headers = {
    apikey,
    Authorization: "Bearer " + original,
    "Content-Type": "application/json",
  };
  const call = (path: string, method = "GET", body?: object) =>
    fetch(url + path, {
      method,
      headers,
      cache: "no-store",
      referrerPolicy: "no-referrer",
      redirect: "error",
      credentials: "omit",
      body: body ? JSON.stringify(body) : undefined,
    });
  const user = await call("/auth/v1/user");
  if (!user.ok)
    return "Session unavailable. Reload and sign in again before starting a new test.";
  const { id } = await user.json();
  if (id !== data.session.user.id) return "Account changed. Reload this page.";
  const [g, m] = await Promise.all([
    call("/rest/v1/groups?select=id"),
    call("/rest/v1/memberships?select=user_id,group_id,role,active"),
  ]);
  if (g.status !== 200 || m.status !== 200)
    return "Read failed. Groups " + g.status + " · memberships " + m.status;
  const groups = await g.json(),
    rows = await m.json();
  const empty = groups.length === 0 && rows.length === 0;
  const own =
    rows.length === 1 &&
    groups.length === 1 &&
    rows[0].user_id === id &&
    rows[0].active === true &&
    rows[0].group_id === groups[0].id;
  const visibility = empty
    ? "No protected rows"
    : own && rows[0].role === "owner"
      ? "Own active owner and group only"
      : own && rows[0].role === "member"
        ? "Own active member and group only"
        : "Unexpected visibility";
  const tables = [
    "players",
    "events",
    "event_attendance",
    "soft_teams",
    "games",
    "game_players",
    "game_lineups",
  ];
  const reads = await Promise.all(
    tables.map(async (table) => {
      const response = await call("/rest/v1/" + table + "?select=group_id");
      const list = await response.json();
      const ok =
        response.status === 200 &&
        Array.isArray(list) &&
        list.every((row) => own && row.group_id === groups[0].id);
      return table + " " + response.status + (ok ? " scoped" : " failed");
    }),
  );
  const snapshot = await call("/rest/v1/rpc/run_snapshot", "POST", {});
  const view = await snapshot.json();
  const valid = own
    ? view?.group_id === groups[0].id &&
      ["players", "events", "attendance"].every(
        (k) =>
          Array.isArray(view[k]) &&
          view[k].every(
            (r: { group_id: string }) => r.group_id === view.group_id,
          ),
      )
    : empty && view === null;
  const booking = valid && own ? view.events[0]?.id : undefined;
  const play = await call("/rest/v1/rpc/event_play_snapshot", "POST", {
    booking: booking ?? crypto.randomUUID(),
  });
  const event = await play.json();
  const scoped = booking
    ? Array.isArray(event?.teams) &&
      Array.isArray(event?.games) &&
      event.games.every(
        (r: { group_id: string; event_id: string }) =>
          r.group_id === view.group_id && r.event_id === booking,
      ) &&
      [event.players, event.attendance].every(
        (list) =>
          Array.isArray(list) &&
          list.every((r: { group_id: string }) => r.group_id === view.group_id),
      )
    : event === null;
  async function denied(g: string, code: string, rpc = "save_run_change") {
    const response = await call("/rest/v1/rpc/" + rpc, "POST", {
      g,
      request_id: crypto.randomUUID(),
      command: { op: "verify_only", version: 0 },
    });
    const result = await response.json();
    return (
      response.status +
      " " +
      (result.code === code ? "expected denial" : "unexpected response")
    );
  }
  return [
    visibility,
    ...reads,
    "Event snapshot " + play.status + (scoped ? " scoped" : " failed"),
    ...(own
      ? [
          "M2 invalid command " +
            (await denied(groups[0].id, "22023", "save_play_change")),
        ]
      : []),
    "M2 unrelated group " +
      (await denied(crypto.randomUUID(), "42501", "save_play_change")),
    "Snapshot " + snapshot.status + (valid ? " scoped" : " failed"),
    ...(own
      ? ["Own group invalid command " + (await denied(groups[0].id, "22023"))]
      : []),
    "Unrelated group " + (await denied(crypto.randomUUID(), "42501")),
  ].join("\n");
}
button.disabled = false;
button.onclick = async () => {
  button.disabled = true;
  output.textContent = "Checking…";
  try {
    output.textContent = await probe();
  } catch {
    output.textContent = "Verification interrupted. Retry.";
  } finally {
    button.disabled = false;
  }
};
