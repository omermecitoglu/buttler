"use client";

import { faPen } from "@fortawesome/free-solid-svg-icons/faPen";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ServiceEdit } from "~/components/services/EditServiceFields";
import EditServiceForm, { type ServiceEditAction } from "~/components/services/EditServiceForm";
import Button from "~/components/ui/button";
import Modal from "~/components/ui/modal";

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
      <Modal open={open} onOpenChange={setOpen} title={title} size={isNarrow ? "md" : "lg"}>
        <EditServiceForm action={action} edit={edit} onClose={close} />
      </Modal>
    </>
  );
};

export default EditServiceModal;
