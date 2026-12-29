import { useContext, useState } from "react";
import {
  AccountIdentity,
  options,
  readDefaults,
  standard,
  storeDefaults,
  type Defaults,
} from "./preferences";
const labels = {
  size: "Team size",
  generation: "Team generation",
  rotation: "Rotation",
  scoring: "Scoring",
  duration: "Run duration",
};
export function CourtChoices({
  value,
  change,
  booking = false,
}: {
  value: Defaults;
  change: (v: Defaults) => void;
  booking?: boolean;
}) {
  return (
    <div className="court-choices">
      {(Object.keys(options) as (keyof Defaults)[])
        .filter((k) => !booking || (k !== "size" && k !== "duration"))
        .map((k) => (
          <label key={k}>
            {labels[k]}
            <select
              aria-label={labels[k]}
              value={value[k]}
              onChange={(e) => change({ ...value, [k]: e.target.value })}
            >
              {Object.entries(options[k]).map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
        ))}
    </div>
  );
}
export function Basketball() {
  const { id } = useContext(AccountIdentity);
  const [value, set] = useState(() => readDefaults(id));
  const [message, report] = useState("");
  function change(next: Defaults) {
    if (storeDefaults(id, next)) {
      set(next);
      report("Saved on this device.");
    } else
      report("Couldn’t save preferences. Check device storage and try again.");
  }
  return (
    <>
      <p>Personal defaults for new runs you create on this device.</p>
      <CourtChoices value={value} change={change} />
      <p>
        Team size and duration fill in the booking. Generation, rotation
        suggestions and scoring buttons stay personal. You can adjust them when
        creating a run.
      </p>
      <button className="reset-defaults" onClick={() => change(standard)}>
        Reset defaults
      </button>
      <p role="status">{message}</p>
    </>
  );
}
