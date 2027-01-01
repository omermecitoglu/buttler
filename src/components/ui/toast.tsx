"use client";

import { faCircleCheck } from "@fortawesome/free-solid-svg-icons/faCircleCheck";
import { faCircleExclamation } from "@fortawesome/free-solid-svg-icons/faCircleExclamation";
import { faSpinner } from "@fortawesome/free-solid-svg-icons/faSpinner";
import { faXmark } from "@fortawesome/free-solid-svg-icons/faXmark";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { BaseToast } from "@omer-x/tailwind-ui-kit/feedback";
import { ToastProvider as BaseToastProvider } from "@omer-x/tailwind-ui-kit/providers";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

function getIcon(type?: string) {
  switch (type) {
    case "loading":
      return { icon: faSpinner, className: "text-slate-400" };
    case "error":
      return { icon: faCircleExclamation, className: "text-rose-400" };
    default:
      return { icon: faCircleCheck, className: "text-emerald-400" };
  }
}

const Toasts = () => {
  const t = useTranslations("BaseLayout");
  return (
    <BaseToast.Viewport aria-label={t("notifications")} className="w-[min(22rem,calc(100vw-2rem))]">
      {toast => {
        const { icon, className } = getIcon(toast.type);
        return (
          <BaseToast.Root toast={toast} className="rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <BaseToast.Content className="flex items-center gap-3 px-4 py-3">
              <FontAwesomeIcon icon={icon} spinPulse={toast.type === "loading"} className={cn("size-4 shrink-0", className)} />
              <BaseToast.Description className="min-w-0 flex-1 text-sm text-slate-200" />
              <BaseToast.Close
                aria-label={t("dismissNotification")}
                className="rounded p-1 text-slate-500 hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-slate-400"
              >
                <FontAwesomeIcon icon={faXmark} className="size-3" />
              </BaseToast.Close>
            </BaseToast.Content>
          </BaseToast.Root>
        );
      }}
    </BaseToast.Viewport>
  );
};

export type ToastProviderProps = {
  children: ReactNode,
};

const ToastProvider = ({ children }: ToastProviderProps) => (
  <BaseToastProvider>
    {children}
    <Toasts />
  </BaseToastProvider>
);

export default ToastProvider;
