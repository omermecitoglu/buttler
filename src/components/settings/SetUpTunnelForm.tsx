"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import Form from "~/components/ui/form";
import Label from "~/components/ui/label";
import Select from "~/components/ui/select";
import SubmitButton from "~/components/ui/submit-button";
import type { FormAction } from "@omer-x/next-form-actions";

export type SetUpTunnelFormProps = {
  action: FormAction<unknown>,
  accounts: { id: string, name: string }[],
};

const SetUpTunnelForm = ({ action, accounts }: SetUpTunnelFormProps) => {
  const t = useTranslations("SettingsPage.cloudflare");
  const id = useId();
  const [accountId, setAccountId] = useState(accounts[0].id);

  return (
    <Form action={action} messages={{ setup_failed: t("messages.setup_failed") }} className="gap-3">
      {/* The select is only shown when there are several accounts */}
      <input type="hidden" name="accountId" value={accountId} />
      {accounts.length > 1 && (
        <div className="space-y-1.5">
          <Label htmlFor={id}>{t("tunnel.account")}</Label>
          <Select id={id} value={accountId} onChange={e => setAccountId(e.target.value)}>
            {accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
          </Select>
        </div>
      )}
      <SubmitButton variant="primary" size="md" pendingChildren={t("tunnel.settingUp")}>
        {t("tunnel.setUp")}
      </SubmitButton>
    </Form>
  );
};

export default SetUpTunnelForm;
