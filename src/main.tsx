import "./signature.css";
import { Wordmark, Monogram } from "./Brand";
import { Feedback } from "./Precision";
import { AccountIdentity } from "./preferences";
import { courtAccount, clearCourt } from "./courtStorage";
import { lazy, Suspense, useRef, useEffect, useState } from "react";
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
    return <Signature state="denied" retry={refresh} logout={logout} />;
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
const authCopy = {
  loading: ["Signing in", "Checking your group access…"],
  setup: ["Sign-in unavailable", "Check the application configuration."],
  login: ["", "Access is limited to approved members."],
  pending: ["Access pending", "Your account is waiting for group approval."],
  denied: [
    "Access denied",
    "Access unavailable. Ask your group owner to check membership.",
  ],
  error: ["Sign-in failed", "We couldn’t complete sign-in. Please try again."],
  offline: ["You’re offline", "Reconnect to sign in to Dynasty."],
  expired: ["Session expired", "Sign in again to return to your group."],
};
type AuthState = keyof typeof authCopy;
function Signature({
  state,
  retry,
  logout,
}: {
  state: AuthState;
  retry: () => void;
  logout?: () => void;
}) {
  const [title, copy] = authCopy[state];
  const initial = state === "login";
  return (
    <section className={"entry signature" + (initial ? " ready" : "")}>
      <Account logout={logout} />
      <div className="identity">
        <Monogram />
        <Wordmark />
      </div>
      <div className="auth-copy" role="status">
        {title && (
          <>
            <h1>{title}</h1>
            <p>{copy}</p>
          </>
        )}
        {state !== "loading" && (
          <button className="google" onClick={retry}>
            {initial ? (
              <>
                <svg aria-hidden viewBox="0 0 48 48">
                  <path
                    fill="#4285F4"
                    d="M46 24.5c0-1.6-.15-3.1-.42-4.5H24v8.51h12.34a10.55 10.55 0 0 1-4.58 6.93v5.52h7.42C43.52 36.96 46 31.06 46 24.5Z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 47c6.2 0 11.4-2.05 15.18-6.04l-7.42-5.52C29.7 36.8 27.1 37.6 24 37.6c-6 0-11.1-4-13-9.4H3.4v5.7C7.3 41.7 15.2 47 24 47"
                  />
                  <path
                    fill="#FBBC05"
                    d="M11 28.2a14 14 0 0 1 0-8.4v-5.7H3.4a23 23 0 0 0 0 19.8Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M24 10.4c3.4 0 6.45 1.2 8.85 3.5l6.7-6.7A22.3 22.3 0 0 0 24 1C15.2 1 7.3 6.3 3.4 14.1l7.6 5.7c1.9-5.4 7-9.4 13-9.4"
                  />
                </svg>
                Continue with Google
              </>
            ) : state === "expired" ? (
              "Sign in again"
            ) : state === "offline" ? (
              "Retry"
            ) : (
              "Try again"
            )}
          </button>
        )}
        {initial && <p>{copy}</p>}
        {logout && <button onClick={logout}>Switch account</button>}
      </div>
    </section>
  );
}
function App() {
  const signingOut = useRef(false);
  const requesting = useRef(false);
  const [identity, identify] = useState({ id: "", name: "", email: "" });
  const [state, set] = useState<AuthState | "approved">("loading");
  useEffect(() => {
    let version = 0;
    function refresh(expired = false) {
      const id = ++version;

      void access()
        .catch(() => "error" as const)
        .then((result) => {
          if (id === version) {
            if (result === "pending" || result === "login") clearCourt();
            set(expired && result === "login" ? "expired" : result);
          }
        });
    }
    let current: string | undefined;
    const subscription = client?.auth.onAuthStateChange((event, session) => {
      if (session && current === session.user.id && event !== "INITIAL_SESSION")
        return;
      const expired =
        event === "SIGNED_OUT" && !!current && !signingOut.current;
      signingOut.current = false;
      requesting.current = false;
      current = session?.user.id;
      courtAccount(current ?? "");
      const name = session?.user.user_metadata?.full_name;
      identify({
        id: current ?? "",
        name: typeof name === "string" ? name : "",
        email: session?.user.email ?? "",
      });
      set("loading");
      setTimeout(() => refresh(expired), 0);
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
    if (requesting.current) return;
    requesting.current = true;
    signingOut.current = !signIn;
    set("loading");
    try {
      const result = signIn
        ? await login()
        : await client?.auth.signOut({ scope: "local" });
      if (result?.error) throw result.error;
    } catch {
      requesting.current = false;
      signingOut.current = false;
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
            <Signature
              state={state}
              retry={() =>
                state === "login" || state === "expired"
                  ? act(true)
                  : location.reload()
              }
              logout={identity.id ? () => act(false) : undefined}
            />
          )}
        </main>
      </HashRouter>
    </AccountIdentity.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
