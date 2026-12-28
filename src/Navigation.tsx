import { activeCourt } from "./courtStorage";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigationType } from "react-router";
import { House, UsersRound, ChartNoAxesColumn, ArrowRight } from "lucide-react";
import { schedule, type Snapshot } from "./domain";

function Hoop() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 11V4h18v7M8 9V7h8v2M4 12h16M6 12l2 9m10-9-2 9M7 16l5 4 5-4M8 12l8 7m0-7-8 7" />
    </svg>
  );
}
const tabs = [
  { path: "/", label: "Home", Icon: House },
  { path: "/runs", label: "Runs", Icon: Hoop },
  { path: "/players", label: "Players", Icon: UsersRound },
  { path: "/stats", label: "Stats", Icon: ChartNoAxesColumn },
];
function destination(path: string) {
  return (
    tabs.find((t) => path === t.path || path.startsWith(t.path + "/"))?.path ??
    "/"
  );
}

// Session-only UI memory. Never store fetched records, tokens or form drafts here.
const Memory = createContext<Map<string, unknown> | null>(null);
export function TabMemory({ children }: { children: ReactNode }) {
  const [memory] = useState(() => new Map<string, unknown>());
  return <Memory.Provider value={memory}>{children}</Memory.Provider>;
}
export function useTabValue<T>(key: string, initial: T) {
  const memory = useContext(Memory)!;
  const state = useState<T>(() =>
    memory.has(key) ? (memory.get(key) as T) : initial,
  );
  const [value] = state;
  useLayoutEffect(() => {
    memory.set(key, value);
  }, [key, memory, value]);
  return state;
}

export function Navigation({
  data,
  blocked,
}: {
  data: Snapshot;
  blocked: boolean;
}) {
  const { pathname, search, state } = useLocation();
  const type = useNavigationType();
  const active = destination(pathname);
  const scrollKey = pathname.startsWith("/players/") ? "/players" : pathname;
  const [last, setLast] = useState<Record<string, string>>({});
  const offsets = useRef(new Map<string, number>());
  const params = new URLSearchParams(search);
  params.delete("settings");
  const target = pathname + (params.size ? "?" + params : "");
  useLayoutEffect(() => {
    if (pathname !== "/" && active === "/") return;
    setLast((prev) => ({ ...prev, [active]: target }));
  }, [target, active, pathname]);
  useLayoutEffect(() => {
    const original = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = original;
    };
  }, []);
  useLayoutEffect(() => {
    if (blocked) return;
    const field = document.querySelector<HTMLElement>("fieldset[tabindex]");
    if (!field) return;
    const restore = type === "POP" || state?.tab;
    const y = restore ? (offsets.current.get(scrollKey) ?? 0) : 0;
    field.focus({ preventScroll: true });
    // Stats and game history load asynchronously. Stop restoring on user input.
    const observer = new ResizeObserver(scroll);
    function stop() {
      observer.disconnect();
    }
    function scroll() {
      window.scrollTo(0, y);
      if (Math.abs(window.scrollY - y) < 1) stop();
    }
    observer.observe(field);
    scroll();
    const save = () => offsets.current.set(scrollKey, window.scrollY);
    window.addEventListener("scroll", save);
    window.addEventListener("wheel", stop);
    window.addEventListener("touchstart", stop);
    window.addEventListener("keydown", stop);
    return () => {
      stop();
      window.removeEventListener("scroll", save);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
    // Query-only changes (profiles, appearance and calendar) manage their own focus.
  }, [scrollKey, blocked]);
  const court = !blocked && activeCourt(data.group_id, data.events);
  const live =
    court ||
    (!blocked &&
      schedule(data.events).next.find((e) => e.status === "in_progress")?.id);
  const onLive = live && pathname === "/runs/" + live;
  return (
    <div className="tab-dock">
      {live && !onLive && (
        <Link className="resume" to={"/runs/" + live + (court ? "?court" : "")}>
          <span>Resume run</span>
          <ArrowRight aria-hidden />
        </Link>
      )}
      <nav aria-label="Main">
        {tabs.map(({ path, label, Icon }) => {
          const current = active === path;
          return (
            <Link
              key={path}
              className={current ? "active" : undefined}
              aria-current={current ? "page" : undefined}
              to={current ? path : (last[path] ?? path)}
              state={{ tab: !current }}
              onClick={() => {
                if (current && pathname === path) window.scrollTo(0, 0);
              }}
            >
              <Icon aria-hidden />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
