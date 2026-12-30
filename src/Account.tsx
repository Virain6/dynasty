import { Wordmark } from "./Brand";
import { useContext } from "react";
import { AccountIdentity } from "./preferences";
import { Basketball } from "./Basketball";
import { Volleyball, LockKeyhole } from "lucide-react";
import "./preferences.css";
import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  LogOut,
  SunMoon,
  X,
} from "lucide-react";
import { Appearance, IconButton } from "./Appearance";

export function Account({ logout }: { logout?: () => void }) {
  const [params, setParams] = useSearchParams();
  const page = params.get("settings");
  const location = useLocation();
  const navigate = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
  const visible =
    !!page &&
    ["account", "appearance", "basketball", "identity"].includes(page);
  function show(next: string) {
    const query = new URLSearchParams(params);
    query.set("settings", next);
    setParams(query, { state: { settings: true } });
  }
  function back() {
    if (location.state?.settings) navigate(-1);
    else {
      const query = new URLSearchParams(params);
      query.delete("settings");
      setParams(query, { replace: true });
    }
  }
  useLayoutEffect(() => {
    if (!visible) return;
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, [visible]);
  useLayoutEffect(() => {
    if (visible) ref.current?.querySelector("button")?.focus();
  }, [visible, page]);
  const { id, name, email } = useContext(AccountIdentity);
  const title =
    !logout || page === "appearance"
      ? "Appearance"
      : page === "basketball" && id
        ? "Basketball"
        : page === "identity"
          ? "My account"
          : "Settings";
  const sub = logout && title !== "Settings";
  const avatar = (
    <span className="personal-avatar">
      {name.trim() ? (
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase()
      ) : (
        <CircleUserRound aria-hidden />
      )}
    </span>
  );
  return (
    <>
      <IconButton
        label="Account settings"
        aria-haspopup="dialog"
        onClick={() => show(logout ? "account" : "appearance")}
      >
        <CircleUserRound aria-hidden />
      </IconButton>
      <dialog
        className="appearance account"
        ref={ref}
        aria-labelledby="settings-title"
        onCancel={(e) => {
          e.preventDefault();
          back();
        }}
      >
        <button
          className="preferences-back"
          aria-label={sub ? "Back to settings" : "Close settings"}
          onClick={back}
        >
          {sub ? (
            <>
              <ChevronLeft aria-hidden />
              Settings
            </>
          ) : (
            <>
              <X aria-hidden />
              Close
            </>
          )}
        </button>
        <h2 id="settings-title">{title}</h2>
        {title === "Appearance" ? (
          <Appearance />
        ) : title === "Basketball" ? (
          <Basketball />
        ) : title === "Settings" ? (
          <>
            <button className="account-id" onClick={() => show("identity")}>
              {avatar}
              <span>
                {name || "My account"}
                <small>View account ›</small>
              </span>
            </button>
            <h3 className="eyebrow">Preferences</h3>
            {id && (
              <button className="setting" onClick={() => show("basketball")}>
                <Volleyball aria-hidden />
                Basketball preferences
                <ChevronRight aria-hidden />
              </button>
            )}
            <button className="setting" onClick={() => show("appearance")}>
              <SunMoon aria-hidden />
              Appearance
              <ChevronRight aria-hidden />
            </button>
            <h3 className="eyebrow">Group</h3>
            <button className="setting admin-placeholder" disabled>
              <LockKeyhole aria-hidden />
              <span>
                Group Administration<small>Coming soon</small>
              </span>
            </button>
            <div className="settings-wordmark">
              <Wordmark />
            </div>
          </>
        ) : (
          <>
            <div className="account-portrait">{avatar}</div>
            <h3 className="eyebrow">Account</h3>
            <div className="account-name">{name || "Google account"}</div>
            <p>{email || "Signed in with Google"}</p>
            <h3 className="eyebrow">Player profile</h3>
            <p>No linked player</p>
            <button
              className="setting"
              onClick={() => {
                const q = new URLSearchParams(params);
                q.delete("settings");
                setParams(q, { replace: true });
                logout?.();
              }}
            >
              <LogOut aria-hidden />
              Sign out
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
