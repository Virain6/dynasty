import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { TriangleAlert, CircleCheck, CircleAlert } from "lucide-react";

function outside(e: React.MouseEvent<HTMLDialogElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  return (
    e.clientY < box.top ||
    e.clientX < box.left ||
    e.clientX > box.right ||
    e.clientY > box.bottom
  );
}
// Native modal focus, Escape, inert background and return focus stay with dialog.
export function Sheet({
  children,
  className,
  ...props
}: ComponentProps<"dialog">) {
  const grip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const dialog = grip.current?.closest("dialog");
    if (!viewport || !dialog) return;
    const fit=()=>{
      const space = viewport.height;
      dialog.style.setProperty("--available", space + "px");
      dialog.style.marginBottom =
        Math.max(0, window.innerHeight - space - viewport.offsetTop) + "px";
    }
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, []);
  const start = useRef<number | null>(null);
  const backdrop = useRef(false);
  return (
    <dialog
      {...props}
      className={"precision-sheet " + className}
      onPointerDown={(e) => {
        backdrop.current = e.target === e.currentTarget && outside(e);
      }}
      onClick={(e) => {
        if (backdrop.current && e.target === e.currentTarget && outside(e))
          e.currentTarget.close();
        backdrop.current = false;
      }}
    >
      <div
        ref={grip}
        className="grip"
        aria-hidden
        onPointerDown={(e) => {
          start.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerCancel={() => (start.current = null)}
        onPointerUp={(e) => {
          if (start.current !== null && e.clientY - start.current > 48)
            e.currentTarget.closest("dialog")?.close();
          start.current = null;
        }}
      />
      {children}
    </dialog>
  );
}

export function SectionTabs({
  children,
  className,
  ...props
}: ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = ref.current!;
    const active = row.querySelector<HTMLElement>(
      '[aria-current="page"],[aria-pressed="true"]',
    );
    if (!active) return;
    const position=()=>{
      const x = active.offsetLeft,
        w = active.offsetWidth;
      row.style.setProperty("--tab-x", x + "px");
      row.style.setProperty("--tab-w", w + "px");
      if (x < row.scrollLeft) row.scrollLeft = x;
      else if (x + w > row.scrollLeft + row.clientWidth)
        row.scrollLeft = x + w - row.clientWidth;
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(row);
    for (const child of row.children) observer.observe(child);
    return () => observer.disconnect();
  }, [children]);
  return (
    <div {...props} ref={ref} className={"section-tabs " + className}>
      {children}
    </div>
  );
}

export function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="warning">
      <TriangleAlert aria-hidden size={20} />
      {children}
    </p>
  );
}

export function Feedback({
  message,
  success = false,
  busy = false,
}: {
  message: string;
  success?: boolean;
  busy?: boolean;
}) {
  return (
    <div
      className={"notice " + (success ? "toast" : busy ? "pending" : "failure")}
      role={success || busy || !message ? "status" : "alert"}
      aria-atomic="true"
    >
      {message && (
        <>
          {success ? (
            <CircleCheck aria-hidden size={20} />
          ) : (
            !busy && <CircleAlert aria-hidden size={20} />
          )}
          {message}
        </>
      )}
    </div>
  );
}
