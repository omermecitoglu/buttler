"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import Checkbox from "~/components/ui/checkbox";
import Form from "~/components/ui/form";
import PendingFieldset from "~/components/ui/pending-fieldset";
import SubmitButton from "~/components/ui/submit-button";
import type { FormAction } from "@omer-x/next-form-actions";

export type SystemServicesFormProps = {
  action: FormAction<"saved">,
  show: boolean,
};

const SystemServicesForm = ({ action, show: savedShow }: SystemServicesFormProps) => {
  const t = useTranslations("SettingsPage.systemServices");
  const [show, setShow] = useState(savedShow);

  const messages = {
    saved: t("messages.saved"),
  };

  return (
    <Form action={action} messages={messages} successMessage={data => messages[data]} className="w-full">
      <PendingFieldset>
        <Checkbox name="show" label={t("show")} checked={show} onChange={event => setShow(event.target.checked)} />
      </PendingFieldset>
      <SubmitButton variant="secondary" size="xs" pendingChildren={t("saving")}>{t("save")}</SubmitButton>
    </Form>
  );
};

export default SystemServicesForm;
