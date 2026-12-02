"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import Form from "~/components/ui/form";
import Label from "~/components/ui/label";
import PendingFieldset from "~/components/ui/pending-fieldset";
import SubmitButton from "~/components/ui/submit-button";
import type { FormAction } from "@omer-x/next-form-actions";

export type SystemServicesFormProps = {
  action: FormAction<"saved">,
  show: boolean,
};

const SystemServicesForm = ({ action, show: savedShow }: SystemServicesFormProps) => {
  const t = useTranslations("SettingsPage.systemServices");
  const id = useId();
  const [show, setShow] = useState(savedShow);

  const messages = {
    saved: t("messages.saved"),
  };

  return (
    <Form action={action} messages={messages} successMessage={data => messages[data]} className="w-full">
      <PendingFieldset className="flex items-start gap-2">
        <input
          id={id}
          type="checkbox"
          name="show"
          checked={show}
          onChange={event => setShow(event.target.checked)}
          className="mt-0.5 size-4 shrink-0 rounded border-slate-700 bg-slate-900 accent-sky-500"
        />
        <Label htmlFor={id} className="font-normal tracking-normal normal-case">{t("show")}</Label>
      </PendingFieldset>
      <SubmitButton variant="secondary" size="xs" pendingChildren={t("saving")}>{t("save")}</SubmitButton>
    </Form>
  );
};

export default SystemServicesForm;
