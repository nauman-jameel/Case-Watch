import { useEffect, useRef, useState } from "react";
import { Icon } from "../design/DesignStyles";

function useOutside(ref: React.RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("mousedown", onClick);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("mousedown", onClick); window.removeEventListener("keydown", onKey); };
  }, [open, close, ref]);
}

/** The design's multi-select filter (.rv-dd). */
export function RvDropdown({
  label,
  options,
  value,
  onChange,
  dots,
}: {
  label: string;
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
  dots?: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, open, () => setOpen(false));
  const text = value.length === 0 ? "" : value.length <= 2 ? value.join(", ") : `${value.length} selected`;
  return (
    <div ref={ref} className={`rv-dd${open ? " is-open" : ""}${value.length ? " has-val" : ""}`}>
      <button type="button" className="rv-dd-t" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="rv-dd-l">{label}</span>
        <span className="rv-dd-v">{text}</span>
        <Icon name="chevron-down" />
      </button>
      <div className="rv-dd-m" role="listbox" aria-multiselectable="true" aria-label={label}>
        {options.map((o) => (
          <label className="rv-dd-o" key={o}>
            <input type="checkbox" checked={value.includes(o)} onChange={(e) => onChange(e.target.checked ? [...value, o] : value.filter((x) => x !== o))} />
            {dots?.[o] && <i className="rv-dd-dot" style={{ background: dots[o] }}></i>}
            <span>{o}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

/** A popover menu anchored to its trigger, using the design's .menu and .menu-item. */
export function PopoverMenu({
  trigger,
  items,
  className = "",
  align = "right",
}: {
  trigger: (open: boolean, toggle: () => void) => React.ReactNode;
  items: { label: string; icon?: string; onClick: () => void; danger?: boolean }[];
  className?: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useOutside(ref, open, () => setOpen(false));
  return (
    <span ref={ref} className={`popover-anchor ${className}`}>
      {trigger(open, () => setOpen((o) => !o))}
      {open && (
        <div className="menu" data-floating="" role="menu" style={{ top: "calc(100% + var(--space-4))", [align]: 0 }}>
          {items.map((it) => (
            <button key={it.label} type="button" className="menu-item" role="menuitem" data-tone={it.danger ? "danger" : undefined} onClick={() => { setOpen(false); it.onClick(); }}>
              {it.icon && <Icon name={it.icon} />}
              {it.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
