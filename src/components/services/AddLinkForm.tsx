"use client";

import { faPlus } from "@fortawesome/free-solid-svg-icons/faPlus";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import { useId } from "react";
import Form from "~/components/ui/form";
import Label from "~/components/ui/label";
import Select from "~/components/ui/select";
import SubmitButton from "~/components/ui/submit-button";
import type { FormAction } from "@omer-x/next-form-actions";

export type AddLinkFormProps = {
  action: FormAction<unknown>,
  /** The services that can be linked, at least one */
  services: { id: string, name: string }[],
};

const AddLinkForm = ({ action, services }: AddLinkFormProps) => {
  const t = useTranslations("ServicePage.links");
  const idPrefix = useId();

  const messages = {
    add_failed: t("messages.add_failed"),
    already_linked: t("messages.already_linked"),
    connect_failed: t("messages.connect_failed"),
  };

  return (
    <Form action={action} messages={messages} className="flex w-full flex-col gap-3 sm:flex-row sm:items-end">
      <div className="min-w-0 flex-1 space-y-1.5">
        <Label htmlFor={`${idPrefix}-service`}>{t("serviceLabel")}</Label>
        {/* The options change after a link is added, so the selection must follow them */}
        <Select key={services.map(({ id }) => id).join()} id={`${idPrefix}-service`} name="linkedServiceId" required>
          {services.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
      </div>
      <SubmitButton variant="primary" size="md" pendingChildren={<span>{t("adding")}</span>} className="gap-2">
        <FontAwesomeIcon icon={faPlus} className="size-3" />
        <span>{t("add")}</span>
      </SubmitButton>
    </Form>
  );
};

export default AddLinkForm;
