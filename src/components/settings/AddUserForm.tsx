"use client";

import { faPlus } from "@fortawesome/free-solid-svg-icons/faPlus";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import { useId } from "react";
import Form from "~/components/ui/form";
import Input from "~/components/ui/input";
import Label from "~/components/ui/label";
import SubmitButton from "~/components/ui/submit-button";
import type { FormAction } from "@omer-x/next-form-actions";

export type AddUserFormProps = {
  action: FormAction<unknown>,
};

const AddUserForm = ({ action }: AddUserFormProps) => {
  const t = useTranslations("SettingsPage.users");
  const id = useId();

  const messages = {
    unknown_user: t("messages.unknown_user"),
    already_added: t("messages.already_added"),
    github_unreachable: t("messages.github_unreachable"),
  };

  return (
    <Form action={action} messages={messages} resetOnSuccess className="flex w-full flex-col items-stretch gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label htmlFor={id}>{t("loginLabel")}</Label>
          <Input
            id={id}
            name="login"
            required
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t("loginPlaceholder")}
          />
        </div>
        <SubmitButton variant="primary" size="md" pendingChildren={<span>{t("adding")}</span>} className="gap-2">
          <FontAwesomeIcon icon={faPlus} className="size-3" />
          <span>{t("add")}</span>
        </SubmitButton>
      </div>
    </Form>
  );
};

export default AddUserForm;
