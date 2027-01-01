"use client";

import { faFileExport } from "@fortawesome/free-solid-svg-icons/faFileExport";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import Button from "~/components/ui/button";
import Label from "~/components/ui/label";
import Modal from "~/components/ui/modal";

export type ExportServicesModalProps = {
  services: { id: string, name: string }[],
};

const ExportServicesModal = ({ services }: ExportServicesModalProps) => {
  const t = useTranslations("DashboardPage.export");
  const idPrefix = useId();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const close = () => setOpen(false);

  const openModal = () => {
    // Every service is chosen each time the list is opened
    setChosen(services.map(({ id }) => id));
    setOpen(true);
  };

  const toggle = (serviceId: string, checked: boolean) => {
    setChosen(current => (checked ? [...current, serviceId] : current.filter(id => id !== serviceId)));
  };

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        disabled={services.length === 0}
        onClick={openModal}
        className="gap-2"
      >
        <FontAwesomeIcon icon={faFileExport} className="size-3 text-slate-400" />
        <span>{t("button")}</span>
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={t("title")}>
        {/* A plain form, so the browser downloads the file */}
        <form action="/api/services/export" method="get" onSubmit={close} className="flex flex-col gap-6">
          <p className="text-sm text-slate-400">{t("description")}</p>
          <fieldset className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
            <legend className="sr-only">{t("services")}</legend>
            <ul className="space-y-2">
              {services.map(({ id, name }) => {
                const inputId = `${idPrefix}-${id}`;
                return (
                  <li key={id} className="flex items-center gap-2">
                    <input
                      id={inputId}
                      type="checkbox"
                      name="id"
                      value={id}
                      checked={chosen.includes(id)}
                      onChange={event => toggle(id, event.target.checked)}
                      className="size-4 shrink-0 rounded border-slate-700 bg-slate-900 accent-slate-400"
                    />
                    <Label htmlFor={inputId} className="min-w-0 font-normal tracking-normal break-all normal-case">
                      {name}
                    </Label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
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
