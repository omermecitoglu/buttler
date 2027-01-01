"use client";

import { faXmark } from "@fortawesome/free-solid-svg-icons/faXmark";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { BaseDialog } from "@omer-x/tailwind-ui-kit/dialog";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import Button from "~/components/ui/button";
import type { ReactNode } from "react";

export type ModalProps = {
  open: boolean,
  onOpenChange: (open: boolean) => void,
  title: string,
  size?: "md" | "lg",
  /** Scrolls when it doesn't fit, below the title */
  children: ReactNode,
};

const Modal = ({ open, onOpenChange, title, size = "md", children }: ModalProps) => {
  const t = useTranslations("Modal");
  return (
    <BaseDialog.Root open={open} onOpenChange={next => onOpenChange(next)}>
      <BaseDialog.Popup
        renderBackdrop={<div className="backdrop-blur-xs" />}
        className={cn(
          "mt-0 flex max-h-[90dvh] w-full flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl",
          size === "lg" ? "max-w-[min(48rem,calc(100vw-2rem))]" : "max-w-[min(32rem,calc(100vw-2rem))]",
        )}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <BaseDialog.Title className="m-0 min-w-0 truncate text-base font-semibold text-slate-100">{title}</BaseDialog.Title>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            icon={<FontAwesomeIcon icon={faXmark} className="size-3.5" />}
            aria-label={t("close")}
            className="shrink-0"
          />
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </BaseDialog.Popup>
    </BaseDialog.Root>
  );
};

export default Modal;
