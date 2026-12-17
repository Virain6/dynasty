import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, NavLink, Routes, Route, Navigate } from "react-router";
import {
  House,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
} from "lucide-react";
import { access, client, login } from "./auth";
import "./style.css";

const tabs = [
  {
    path: "/",
    label: "Home",
    Icon: House,
    title: "No upcoming runs",
    detail: "Your next booking will appear here.",
  },
  {
    path: "/events",
    label: "Events",
    Icon: CalendarDays,
    title: "No events yet",
    detail: "Upcoming bookings and past runs will appear here.",
  },
  {
    path: "/stats",
    label: "Stats",
    Icon: ChartNoAxesColumn,
    title: "No games recorded",
    detail: "Player rankings will appear after the first game.",
  },
];
function Shell() {
  return (
    <HashRouter>
      <Routes>
        {tabs.map(({ path, label, Icon, title, detail }) => (
          <Route
            key={path}
            path={path}
            element={
              <>
                <h1>{label}</h1>
                <section>
                  <Icon aria-hidden size={36} />
                  <h2>{title}</h2>
                  <p>{detail}</p>
                  {path === "/" && (
                    <NavLink className="action" to="/events">
                      View events <ChevronRight size={18} />
                    </NavLink>
                  )}
                </section>
              </>
            }
          />
        ))}
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes>
      <nav aria-label="Main">
        {tabs.map(({ path, label, Icon }) => (
          <NavLink key={path} to={path}>
            <Icon aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
    </HashRouter>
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
  const [state, set] = useState<keyof typeof messages | "approved">("loading");
  useEffect(() => {
    let version = 0;
    function refresh() {
      const id = ++version;
      set("loading");
      void access()
        .catch(() => "error" as const)
        .then((result) => {
          if (id === version) set(result);
        });
    }
    const subscription = client?.auth.onAuthStateChange(() => {
      setTimeout(refresh, 0);
    });
    if (!subscription) refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      version++;
      subscription?.data.subscription.unsubscribe();
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, []);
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
    <main className="mx-auto max-w-2xl px-5 pb-32">
      <header className="flex items-center justify-between">
        <strong>Dynatasy</strong>
        {["pending", "approved", "error"].includes(state) && (
          <button onClick={() => act(false)}>Sign out</button>
        )}
      </header>
      {state === "approved" ? (
        <Shell />
      ) : (
        <section className="mt-16">
          <img
            width="76"
            height="76"
            className="rounded-2xl"
            src={import.meta.env.BASE_URL + "ball-192.png"}
            alt=""
          />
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
              <button className="action" onClick={() => location.reload()}>
                Try again
              </button>
            )
          )}
        </section>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
