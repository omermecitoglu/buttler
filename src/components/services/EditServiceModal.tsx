"use client";

import { faPen } from "@fortawesome/free-solid-svg-icons/faPen";
import { faXmark } from "@fortawesome/free-solid-svg-icons/faXmark";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { BaseDialog } from "@omer-x/tailwind-ui-kit/dialog";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ServiceEdit } from "~/components/services/EditServiceFields";
import EditServiceForm, { type ServiceEditAction } from "~/components/services/EditServiceForm";
import Button from "~/components/ui/button";

export type EditServiceModalProps = {
  action: ServiceEditAction,
  edit: ServiceEdit,
  iconOnly?: boolean,
};

const EditServiceModal = ({ action, edit, iconOnly = false }: EditServiceModalProps) => {
  const t = useTranslations("ServicePage.edit");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const title = t(`titles.${edit.section}`);
  const isNarrow = edit.section === "name" || edit.section === "source";

  return (
    <>
      <Button
        size="xs"
        variant="ghost"
        onClick={() => setOpen(true)}
        aria-label={title}
        title={title}
        icon={<FontAwesomeIcon icon={faPen} className="size-3" />}
        className="shrink-0 text-slate-400"
      >
        {!iconOnly && <span>{t("button")}</span>}
      </Button>
      <BaseDialog.Root open={open} onOpenChange={setOpen}>
        <BaseDialog.Popup
          renderBackdrop={<div className="fixed inset-0 bg-black/60 backdrop-blur-xs" />}
          className={cn(
            "mt-0 flex max-h-[90dvh] w-full flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl",
            isNarrow ? "max-w-[min(32rem,calc(100vw-2rem))]" : "max-w-[min(48rem,calc(100vw-2rem))]",
          )}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-6 py-4">
            <BaseDialog.Title className="text-base font-semibold text-slate-100">
              {title}
            </BaseDialog.Title>
            <Button
              size="xs"
              variant="ghost"
              onClick={close}
              icon={<FontAwesomeIcon icon={faXmark} className="size-3.5" />}
              aria-label={t("close")}
              className="shrink-0"
            />
          </div>
          <div className="overflow-y-auto p-6">
            <EditServiceForm action={action} edit={edit} onClose={close} />
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Root>
    </>
  );
};

export default EditServiceModal;
