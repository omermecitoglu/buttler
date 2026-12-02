"use client";

import { useTranslations } from "next-intl";
import Form from "~/components/ui/form";
import SubmitButton from "~/components/ui/submit-button";
import type { FormAction } from "@omer-x/next-form-actions";

export type ConnectCloudflareFormProps = {
  action: FormAction<unknown>,
  isLost: boolean,
};

const ConnectCloudflareForm = ({ action, isLost }: ConnectCloudflareFormProps) => {
  const t = useTranslations("SettingsPage.cloudflare");
  return (
    <Form action={action}>
      <SubmitButton variant="primary" size="md" pendingChildren={t("connecting")}>
        {isLost ? t("connectAgain") : t("connect")}
      </SubmitButton>
    </Form>
  );
};

export default ConnectCloudflareForm;
