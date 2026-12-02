"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import InternetAccessChoice from "~/components/services/InternetAccessChoice";
import RecreateSubmit, { getRecreateHelpKey } from "~/components/services/RecreateSubmit";
import Form from "~/components/ui/form";
import PendingFieldset from "~/components/ui/pending-fieldset";
import type { ContainerState } from "~/utils/containerState";
import type { FormAction } from "@omer-x/next-form-actions";

export type InternetAccessFormProps = {
  action: FormAction<"saved" | "recreated">,
  hasInternetAccess: boolean,
  containerState: ContainerState,
};

const InternetAccessForm = ({ action, hasInternetAccess, containerState }: InternetAccessFormProps) => {
  const t = useTranslations("ServicePage.settings.internetAccess");
  const tRecreate = useTranslations("Recreate");
  // Controlled inputs, so they aren't reset when the action fails
  const [internetAccess, setInternetAccess] = useState(hasInternetAccess);
  const [recreate, setRecreate] = useState(false);
  const canRecreate = containerState === "running";

  const messages = {
    saved: t("messages.saved"),
    recreated: t("messages.recreated"),
    update_failed: t("messages.update_failed"),
    recreate_failed: t("messages.recreate_failed"),
    service_busy: t("messages.service_busy"),
  };

  return (
    <Form action={action} messages={messages} successMessage={data => messages[data]} className="flex w-full flex-col items-stretch gap-4">
      <PendingFieldset>
        <InternetAccessChoice value={internetAccess} onChange={setInternetAccess} />
      </PendingFieldset>
      <RecreateSubmit
        options={canRecreate ? [{
          name: "recreate",
          label: tRecreate("container"),
          checked: recreate,
          onChange: setRecreate,
        }] : []}
        help={tRecreate(`help.${getRecreateHelpKey(containerState, recreate)}`)}
        submitLabel={t("save")}
        pendingLabel={t("saving")}
      />
    </Form>
  );
};

export default InternetAccessForm;
