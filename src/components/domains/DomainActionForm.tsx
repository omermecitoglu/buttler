"use client";

import { useState } from "react";
import Button from "~/components/ui/button";
import Form from "~/components/ui/form";
import type { FormAction } from "@omer-x/next-form-actions";

export type DomainActionFormProps<Data> = {
  action: FormAction<Data>,
  label: string,
  pendingLabel: string,
};

/** The result of the action is in the status of the domain */
const DomainActionForm = <Data,>({ action, label, pendingLabel }: DomainActionFormProps<Data>) => {
  const [isPending, setIsPending] = useState(false);

  const handleAction: typeof action = async (state, formData) => {
    setIsPending(true);
    try {
      return await action(state, formData);
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Form action={handleAction} className="gap-0">
      <Button type="submit" variant="outline" size="xs" pending={isPending}>
        {isPending ? pendingLabel : label}
      </Button>
    </Form>
  );
};

export default DomainActionForm;
