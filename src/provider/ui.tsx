/* Small shared pieces for provider pages. Markup and class names always come from the design boards. */
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Toast } from "../components/auth";

export { Toast };
export { Icon, DesignStyles } from "../design/DesignStyles";
export { RvDropdown, PopoverMenu } from "../components/controls";
export { useOutsideClose } from "../components/AppShell";

/** A toast message slot: `const [toast, show] = useToast();` then render `toast` in the shell overlay. */
export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const close = useCallback(() => setMsg(null), []);
  const node = msg ? <Toast title={msg} onClose={close} /> : null;
  return [node, setMsg] as const;
}

/** Closes on Escape. */
export function useEscape(onClose: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose, enabled]);
}

/**
 * Portal wrapper for a design dialog: renders `children` (the board's own `.dialog` markup) above a scrim.
 * Clicking the scrim or pressing Escape closes it. Pass the board's scrim class if it has one.
 */
export function Modal({ onClose, children, scrimClass = "scrim" }: { onClose: () => void; children: React.ReactNode; scrimClass?: string }) {
  useEscape(onClose);
  return createPortal(
    <div className={scrimClass} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </div>,
    document.body,
  );
}

/** Simulated file picker: opens the real file dialog and returns the chosen names (or sample names if none). */
export function pickFiles(onPick: (names: string[]) => void, accept = ".pdf,.jpg,.jpeg,.png") {
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.accept = accept;
  input.onchange = () => onPick(Array.from(input.files ?? []).map((f) => f.name));
  input.click();
}
