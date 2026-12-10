"use client";
import { useI18n } from "@/i18n/client";

// Small notifications in the top-right corner: green for a success, red for an error. Each one
// shows a bar that empties until it closes itself; hovering the stack pauses the timers and the
// bar. Built on base-ui Toast: announced to screen readers, F6 reaches the region, swipe right
// or the × button dismisses.
import { Toast } from "@base-ui/react/toast";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

const toastManager = Toast.createToastManager();

const SUCCESS_MS = 4500;
const ERROR_MS = 7000;

/** Callable from anywhere in the client, including outside React components. */
export const notify = {
  success(title: string, description?: string) {
    toastManager.add({ type: "success", title, description, timeout: SUCCESS_MS });
  },
  error(title: string, description?: string) {
    toastManager.add({ type: "error", title, description, timeout: ERROR_MS, priority: "high" });
  },
};

export function Toaster({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider toastManager={toastManager} limit={4}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="ui-toasts">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function ToastList() {
  const { t: tr } = useI18n();
  const { toasts } = Toast.useToastManager();
  return toasts.map((t) => (
    <Toast.Root
      key={t.id}
      toast={t}
      swipeDirection="right"
      className="ui-toast"
      style={{ "--toast-duration": `${t.timeout ?? SUCCESS_MS}ms` } as CSSProperties}
    >
      <span className="ui-toast-icon" aria-hidden>
        {t.type === "error" ? <CircleAlert size={20} /> : <CircleCheck size={20} />}
      </span>
      <div className="ui-toast-text">
        <Toast.Title className="ui-toast-title">{tr(t.title)}</Toast.Title>
        {t.description ? <Toast.Description className="ui-toast-desc">{tr(t.description)}</Toast.Description> : null}
      </div>
      <Toast.Close className="ui-toast-close" aria-label={tr("Dismiss notification")}>
        <X size={15} aria-hidden />
      </Toast.Close>
      <span className="ui-toast-timer" aria-hidden />
    </Toast.Root>
  ));
}
