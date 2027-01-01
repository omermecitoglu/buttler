"use client";

import { faTrash } from "@fortawesome/free-solid-svg-icons/faTrash";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import ConfirmActionModal from "~/components/ConfirmActionModal";
import Button from "~/components/ui/button";
import Checkbox from "~/components/ui/checkbox";
import CheckboxGroup from "~/components/ui/checkbox-group";
import type { ServiceVolume } from "~/data/services";
import type { FormAction } from "@omer-x/next-form-actions";

export type DeleteServiceModalProps = {
  action: FormAction<unknown>,
  volumes: ServiceVolume[],
  /** The running services that inherit its variables, which keep them until they are recreated */
  inheritors: string[],
  name: string,
  disabled: boolean,
};

const DeleteServiceModal = ({ action, volumes, inheritors, name, disabled }: DeleteServiceModalProps) => {
  const t = useTranslations("ServicePage.delete");

  const handleAction: typeof action = (state, formData) => {
    // The checked volumes are separate values, the action expects them in one field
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
          className="text-slate-300 hover:text-rose-400 hover:border-rose-500/40"
          icon={<FontAwesomeIcon icon={faTrash} className="size-3 text-rose-400" />}
        >
          {t("button")}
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
        <CheckboxGroup name="chosenVolume" title={t("volumes")} description={t("volumesHelp")}>
          {volumes.map(({ name: volume, keptAs }) => (
            <Checkbox
              key={volume}
              value={volume}
              disabled={keptAs !== null}
              labelClassName="font-mono break-all"
              label={(
                <>
                  {volume}
                  {keptAs && <span className="ml-2 font-sans text-slate-500">{t(`keptAs.${keptAs}`)}</span>}
                </>
              )}
            />
          ))}
        </CheckboxGroup>
      )}
    </ConfirmActionModal>
  );
};

export default DeleteServiceModal;
