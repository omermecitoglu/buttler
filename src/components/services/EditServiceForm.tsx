"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import EditServiceFields, { type ServiceEdit } from "~/components/services/EditServiceFields";
import RecreateSubmit, { getRecreateHelpKey } from "~/components/services/RecreateSubmit";
import Button from "~/components/ui/button";
import Form from "~/components/ui/form";
import type { FormAction } from "@omer-x/next-form-actions";

export type ServiceEditAction = FormAction;

export type EditServiceFormProps = {
  action: ServiceEditAction,
  edit: ServiceEdit,
  onClose: () => void,
};

/** Ports, storage mounts and runtime variables can't be changed on an existing container */
function canRecreate(edit: ServiceEdit) {
  return "containerState" in edit && edit.containerState === "running";
}

const EditServiceForm = ({ action, edit, onClose }: EditServiceFormProps) => {
  const t = useTranslations("ServicePage.edit");
  const tRecreate = useTranslations("Recreate");
  const [isSaving, setIsSaving] = useState(false);
  // Controlled, so it isn't reset when the action fails
  const [recreate, setRecreate] = useState(false);
  const [recreateLinked, setRecreateLinked] = useState(false);
  const canRecreateLinked = edit.section === "variables" && edit.canRecreateLinked;

  /** Tells what needs to be done to apply the changes */
  const getHelp = () => {
    if (edit.section === "name") return null;
    if ("containerState" in edit) {
      return [
        tRecreate(`help.${getRecreateHelpKey(edit.containerState, recreate)}`),
        canRecreateLinked && tRecreate(recreateLinked ? "linkedHelp.alsoNow" : "linkedHelp.alsoLater"),
        // Recreating the container doesn't build the image again
        edit.section === "variables" && edit.isGitHub && t("help.buildVariables"),
      ].filter(Boolean).join(" ");
    }
    if (edit.isGitHub) return t("help.build");
    return t("help.restart");
  };

  const handleAction: typeof action = async (state, formData) => {
    setIsSaving(true);
    try {
      const result = await action(state, formData);
      if (result.status === "success") onClose();
      return result;
    } finally {
      setIsSaving(false);
    }
  };

  const messages = {
    update_failed: t("messages.update_failed"),
    recreate_failed: t("messages.recreate_failed"),
    linked_recreate_failed: t("messages.linked_recreate_failed"),
    service_busy: t("messages.service_busy"),
    secret_value_required: t("messages.secret_value_required"),
    inherited_variable_name: t("messages.inherited_variable_name"),
    too_small: t("messages.field_required"),
    invalid_ports: t("messages.invalid_ports"),
    invalid_environment_variables: t("messages.invalid_environment_variables"),
    invalid_volumes: t("messages.invalid_volumes"),
    volume_name_required: t("messages.volume_name_required"),
    invalid_volume_name: t("messages.invalid_volume_name"),
  };

  return (
    <Form action={handleAction} messages={messages} className="flex w-full flex-col items-stretch gap-6">
      <EditServiceFields edit={edit} />
      <RecreateSubmit
        options={[
          ...canRecreate(edit) ? [{
            name: "recreate",
            label: tRecreate("container"),
            checked: recreate,
            onChange: setRecreate,
          }] : [],
          ...canRecreateLinked ? [{
            name: "recreateLinked",
            label: tRecreate("linkedServices"),
            checked: recreateLinked,
            onChange: setRecreateLinked,
          }] : [],
        ]}
        help={getHelp()}
        submitLabel={isSaving ? t("saving") : t("save")}
        isSaving={isSaving}
      >
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>{t("cancel")}</Button>
      </RecreateSubmit>
    </Form>
  );
};

export default EditServiceForm;
