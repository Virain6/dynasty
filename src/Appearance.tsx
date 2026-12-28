import { useRef, useState, type ComponentProps } from "react";
import { Monitor, Moon, Sun, SunMoon, X } from "lucide-react";

export function IconButton({
  label,
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      title={label}
      {...props}
    />
  );
}

const themes = [
  ["dark", "Summit Dark", Moon],
  ["light", "Snowfall Light", Sun],
  ["system", "Follow System", Monitor],
] as const;

export function Appearance() {
  const dialog = useRef<HTMLDialogElement>(null);
  const root = document.documentElement;
  const [theme, setTheme] = useState(root.dataset.theme ?? "dark");
  const [reduce, setReduce] = useState(root.dataset.motion === "reduced");
  const [failed, setFailed] = useState(false);
  function apply(next: string, reduced: boolean) {
    setTheme(next);
    setReduce(reduced);
    root.dataset.theme = next;
    root.dataset.motion = reduced ? "reduced" : "system";
    try {
      localStorage.setItem(
        "dynasty.appearance.v1",
        JSON.stringify({ theme: next, reduced }),
      );
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <IconButton
        label="Appearance"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <SunMoon aria-hidden />
      </IconButton>
      <dialog
        className="appearance"
        ref={dialog}
        aria-labelledby="appearance-title"
      >
        <div className="row">
          <h2 id="appearance-title">Appearance</h2>
          <IconButton
            label="Close appearance"
            onClick={() => dialog.current?.close()}
          >
            <X aria-hidden />
          </IconButton>
        </div>
        <fieldset>
          <legend>Theme</legend>
          {themes.map(([value, label, Icon]) => (
            <label key={value}>
              <Icon aria-hidden />
              {label}
              <input
                type="radio"
                name="theme"
                checked={theme === value}
                onChange={() => apply(value, reduce)}
              />
            </label>
          ))}
        </fieldset>
        <label>
          Reduce motion
          <input
            type="checkbox"
            checked={reduce}
            onChange={(e) => apply(theme, e.target.checked)}
          />
        </label>
        <p>Your device’s reduced motion setting always takes priority.</p>
        {failed && (
          <p role="alert">
            Storage unavailable. Changes apply only to this page.
          </p>
        )}
      </dialog>
    </>
  );
}
