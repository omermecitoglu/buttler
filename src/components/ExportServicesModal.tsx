"use client";

import { faFileExport } from "@fortawesome/free-solid-svg-icons/faFileExport";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Button from "~/components/ui/button";
import Checkbox from "~/components/ui/checkbox";
import CheckboxGroup from "~/components/ui/checkbox-group";
import Modal from "~/components/ui/modal";

export type ExportServicesModalProps = {
  services: { id: string, name: string }[],
};

const ExportServicesModal = ({ services }: ExportServicesModalProps) => {
  const t = useTranslations("DashboardPage.export");
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const close = () => setOpen(false);

  const openModal = () => {
    // Every service is chosen each time the list is opened
    setChosen(services.map(({ id }) => id));
    setOpen(true);
  };

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        disabled={services.length === 0}
        onClick={openModal}
        icon={<FontAwesomeIcon icon={faFileExport} className="size-3 text-slate-400" />}
      >
        {t("button")}
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={t("title")}>
        {/* A plain form, so the browser downloads the file */}
        <form action="/api/services/export" method="get" onSubmit={close} className="flex flex-col gap-6">
          <p className="text-sm text-slate-400">{t("description")}</p>
          <CheckboxGroup name="id" title={t("services")} isTitleHidden value={chosen} onValueChange={setChosen}>
            {services.map(({ id, name }) => (
              <Checkbox key={id} value={id} label={name} labelClassName="break-all" />
            ))}
          </CheckboxGroup>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={close}>{t("cancel")}</Button>
            <Button type="submit" variant="primary" size="sm" disabled={chosen.length === 0}>
              {t("submit")}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};

export default ExportServicesModal;
