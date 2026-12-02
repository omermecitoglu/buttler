"use client";

import { faTrash } from "@fortawesome/free-solid-svg-icons/faTrash";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import { useId } from "react";
import ConfirmActionModal from "~/components/ConfirmActionModal";
import Button from "~/components/ui/button";
import Label from "~/components/ui/label";
import type { ServiceVolume } from "~/data/services";
import type { FormAction } from "@omer-x/next-form-actions";

export type DeleteServiceModalProps<Data> = {
  action: FormAction<Data>,
  volumes: ServiceVolume[],
  /** The running services that inherit its variables, which keep them until they are recreated */
  inheritors: string[],
  name: string,
  disabled: boolean,
};

const DeleteServiceModal = <Data,>({ action, volumes, inheritors, name, disabled }: DeleteServiceModalProps<Data>) => {
  const t = useTranslations("ServicePage.delete");
  const idPrefix = useId();

  const handleAction: typeof action = (state, formData) => {
    // Read from the form, because it's reset after a failure. What is submitted must be what is seen.
    formData.set("volumes", JSON.stringify(formData.getAll("chosenVolume")));
    return action(state, formData);
  };

  return (
    <ConfirmActionModal
      action={handleAction}
      messages={{
        delete_failed: t("messages.delete_failed"),
        service_busy: t("messages.service_busy"),
      }}
      trigger={open => (
        <Button
          size="xs"
          variant="outline"
          disabled={disabled}
          onClick={open}
          className="gap-1.5 text-slate-300 hover:text-rose-400 hover:border-rose-500/40"
        >
          <FontAwesomeIcon icon={faTrash} className="size-3 text-rose-400" />
          <span>{t("button")}</span>
        </Button>
      )}
      title={t("title", { name })}
      description={t("description")}
      submitLabel={t("submit")}
      submittingLabel={t("submitting")}
      recreateOptions={inheritors.length > 0
        ? [{ name: "recreate", label: t("recreateInheritors", { names: inheritors.join(", ") }) }]
        : []}
    >
      {volumes.length > 0 && (
        <fieldset className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
          <legend className="sr-only">{t("volumes")}</legend>
          <p aria-hidden className="text-sm font-semibold text-slate-200">{t("volumes")}</p>
          <p className="mt-1 text-xs text-slate-500">{t("volumesHelp")}</p>
          <ul className="mt-3 space-y-2">
            {volumes.map(({ name: volume, keptAs }, index) => {
              const id = `${idPrefix}-${index}`;
              return (
                <li key={volume} className="flex items-start gap-2">
                  <input
                    id={id}
                    type="checkbox"
                    name="chosenVolume"
                    value={volume}
                    disabled={keptAs !== null}
                    className="mt-0.5 size-4 shrink-0 rounded border-slate-700 bg-slate-900 accent-rose-500"
                  />
                  <Label htmlFor={id} className="min-w-0 font-mono font-normal tracking-normal break-all normal-case">
                    {volume}
                    {keptAs && <span className="ml-2 font-sans text-slate-500">{t(`keptAs.${keptAs}`)}</span>}
                  </Label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}
    </ConfirmActionModal>
  );
};

export default DeleteServiceModal;
