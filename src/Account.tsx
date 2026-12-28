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
  const visible = page === "account" || page === "appearance";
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
  const appearance = page === "appearance" || !logout;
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
        <div className="row">
          <h2 id="settings-title">
            {appearance ? "Appearance" : "Account settings"}
          </h2>
          <IconButton
            label={appearance && logout ? "Back to settings" : "Close settings"}
            onClick={back}
          >
            {appearance && logout ? (
              <ChevronLeft aria-hidden />
            ) : (
              <X aria-hidden />
            )}
          </IconButton>
        </div>
        {appearance ? (
          <Appearance />
        ) : (
          <>
            <div className="account-id">
              <CircleUserRound aria-hidden />
              <div>
                <strong>My account</strong>
                <p>Signed in with Google</p>
              </div>
            </div>
            <button className="setting" onClick={() => show("appearance")}>
              <SunMoon aria-hidden />
              Appearance
              <ChevronRight aria-hidden />
            </button>
            <button
              className="setting"
              onClick={() => {
                const q = new URLSearchParams(params);
                q.delete("settings");
                setParams(q, { replace: true });
                logout();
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
