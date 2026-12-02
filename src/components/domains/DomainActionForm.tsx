"use client";

import Form from "~/components/ui/form";
import SubmitButton from "~/components/ui/submit-button";
import type { FormAction } from "@omer-x/next-form-actions";

export type DomainActionFormProps = {
  action: FormAction<unknown>,
  label: string,
  pendingLabel: string,
};

/** The result of the action is in the status of the domain */
const DomainActionForm = ({ action, label, pendingLabel }: DomainActionFormProps) => (
  <Form action={action} className="gap-0">
    <SubmitButton variant="outline" size="xs" pendingChildren={pendingLabel}>{label}</SubmitButton>
  </Form>
);

export default DomainActionForm;
