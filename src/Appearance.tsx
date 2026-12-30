import { Warning } from "./Precision";
import { useState, type ComponentProps } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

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
        <Warning>Storage unavailable. Changes apply only to this page.</Warning>
      )}
    </>
  );
}
