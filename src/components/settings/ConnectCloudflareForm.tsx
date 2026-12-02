"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import Button from "~/components/ui/button";
import Form from "~/components/ui/form";
import type { FormAction } from "@omer-x/next-form-actions";

export type ConnectCloudflareFormProps<Data> = {
  action: FormAction<Data>,
  isLost: boolean,
};

const ConnectCloudflareForm = <Data,>({ action, isLost }: ConnectCloudflareFormProps<Data>) => {
  const t = useTranslations("SettingsPage.cloudflare");
  const [isConnecting, setIsConnecting] = useState(false);

  const handleAction: typeof action = async (state, formData) => {
    setIsConnecting(true);
    try {
      return await action(state, formData);
    } finally {
      setIsConnecting(false);
    }
  };

  const label = isLost ? t("connectAgain") : t("connect");

  return (
    <Form action={handleAction} messages={{}}>
      <Button type="submit" variant="primary" size="md" pending={isConnecting}>
        {isConnecting ? t("connecting") : label}
      </Button>
    </Form>
  );
};

export default ConnectCloudflareForm;
