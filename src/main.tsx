import { Wordmark, Monogram } from "./Brand";
import { Feedback } from "./Precision";
import { AccountIdentity } from "./preferences";
import { courtAccount, clearCourt } from "./courtStorage";
import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Routes, Route, Navigate, useLocation } from "react-router";
import { Account } from "./Account";
import { Navigation, TabMemory } from "./Navigation";
import { Roster } from "./Players";
import { IconButton } from "./Appearance";
import { RefreshCw } from "lucide-react";
import { access, client, login } from "./auth";
import "./style.css";
import { Schedule } from "./Timeline";
import { EventRoute } from "./Events";
const Stats = lazy(() => import("./stats/Stats"));
import { useRuns } from "./useRuns";

function LegacyEvent() {
  const loc = useLocation();
  return (
    <Navigate
      replace
      to={{
        pathname: loc.pathname.replace(/^\/events/i, "/runs"),
        search: loc.search,
        hash: loc.hash,
      }}
    />
  );
}
function Header({
  logout,
  children,
}: {
  logout?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <header className="app-bar">
      {logout && <Wordmark />}
      {children}
      <Account logout={logout} />
    </header>
  );
}
function Shell({ logout }: { logout: () => void }) {
  const { data, save, refresh, busy, message, issue, offline } = useRuns();
  useEffect(() => {
    if (data === null) clearCourt();
  }, [data]);
  if (data === null)
    return (
      <>
        <Header logout={logout} />
        <p role="alert">
          Access unavailable. Ask your group owner to check your membership.{" "}
          <button onClick={refresh}>Try again</button>
        </p>
      </>
    );
  const warning = offline ? "You’re offline. Reconnect to continue." : issue;
  return (
    <>
      <Header logout={logout}>
        <IconButton
          label="Refresh"
          onClick={refresh}
          disabled={busy || offline}
        >
          <RefreshCw aria-hidden />
        </IconButton>
      </Header>
      <Feedback
        message={warning || (busy ? "Saving…" : message)}
        busy={
          busy ||
          offline ||
          issue === "Checking access…" ||
          (!warning && !message)
        }
        success={!warning && !busy && message === "Saved."}
      />
      {data ? (
        <TabMemory key={data.group_id}>
          <fieldset
            tabIndex={-1}
            disabled={busy || !!warning}
            hidden={!!warning}
          >
            <Routes>
              <Route path="/events/*" element={<LegacyEvent />} />
              <Route
                path="/players/:player?"
                element={<Roster data={data} save={save} blocked={!!warning} />}
              />
              <Route
                path="/runs/:id/games/:game"
                element={
                  <EventRoute refresh={refresh} data={data} save={save} />
                }
              />
              <Route path="/" element={<Schedule save={save} data={data} />} />
              <Route
                path="/runs"
                element={<Schedule save={save} data={data} calendar />}
              />
              <Route
                path="/runs/new"
                element={
                  <EventRoute refresh={refresh} data={data} save={save} edit />
                }
              />
              <Route
                path="/runs/:id"
                element={
                  <EventRoute refresh={refresh} data={data} save={save} />
                }
              />
              <Route
                path="/runs/:id/edit"
                element={
                  <EventRoute refresh={refresh} data={data} save={save} edit />
                }
              />
              <Route
                path="/stats"
                element={
                  <Suspense fallback={<p>Loading Stats…</p>}>
                    <Stats blocked={!!warning} data={data} save={save} />
                  </Suspense>
                }
              />
              <Route path="*" element={<Navigate replace to="/" />} />
            </Routes>
          </fieldset>
          <Navigation data={data} blocked={!!warning} />
        </TabMemory>
      ) : (
        !warning && <p>Loading runs…</p>
      )}
    </>
  );
}
const messages = {
  loading: "Checking access…",
  setup:
    "Sign-in needs a Supabase URL and publishable key. See the setup guide in README.md.",
  login: "Sign in with your approved Google account.",
  pending: "Ask your group owner to approve your account, then try again.",
  offline: "You’re offline. Reconnect to check access.",
  error: "Could not verify access. Check your connection and try again.",
};
function App() {
  const [identity, identify] = useState({ id: "", name: "", email: "" });
  const [state, set] = useState<keyof typeof messages | "approved">("loading");
  useEffect(() => {
    let version = 0;
    function refresh() {
      const id = ++version;

      void access()
        .catch(() => "error" as const)
        .then((result) => {
          if (id === version) {
            if (result === "pending" || result === "login") clearCourt();
            set(result);
          }
        });
    }
    let current: string | undefined;
    const subscription = client?.auth.onAuthStateChange((event, session) => {
      if (session && current === session.user.id && event !== "INITIAL_SESSION")
        return;
      current = session?.user.id;
      courtAccount(current ?? "");
      const name = session?.user.user_metadata?.full_name;
      identify({
        id: current ?? "",
        name: typeof name === "string" ? name : "",
        email: session?.user.email ?? "",
      });
      set("loading");
      setTimeout(refresh, 0);
    });
    if (!subscription) refresh();
    // Once signed in, useRuns revalidates access while retaining in-memory drafts.

    return () => {
      version++;
      subscription?.data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (state !== "offline") return;
    const reload = () => location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, [state]);
  async function act(signIn: boolean) {
    try {
      const result = signIn
        ? await login()
        : await client?.auth.signOut({ scope: "local" });
      if (result?.error) set("error");
    } catch {
      set("error");
    }
  }
  return (
    <AccountIdentity.Provider value={identity}>
      <HashRouter>
        <main className="mx-auto max-w-2xl px-5 pb-32">
          {state === "approved" ? (
            <Shell logout={() => act(false)} />
          ) : (
            <>
              <Header
                logout={
                  ["pending", "error"].includes(state)
                    ? () => act(false)
                    : undefined
                }
              />
              <section className="entry">
                <Monogram />
                <Wordmark />
                <h1>
                  {state === "pending"
                    ? "Approval required"
                    : "Private basketball runs"}
                </h1>
                <p role="status">{messages[state]}</p>
                {state === "login" ? (
                  <button className="action" onClick={() => act(true)}>
                    Continue with Google
                  </button>
                ) : (
                  state !== "loading" && (
                    <button
                      className="action"
                      onClick={() => location.reload()}
                    >
                      Try again
                    </button>
                  )
                )}
              </section>
            </>
          )}
        </main>
      </HashRouter>
    </AccountIdentity.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
