"use client";

import { useFormSubmission } from "@omer-x/tailwind-ui-kit/form";
import Button, { type ButtonProps } from "~/components/ui/button";
import Checkbox from "~/components/ui/checkbox";
import type { ContainerState } from "~/utils/containerState";
import type { ReactNode } from "react";

export type RecreateOption = {
  /** The field that is sent with "on" when it's checked */
  name: string,
  label: string,
  checked: boolean,
  onChange: (checked: boolean) => void,
};

export type RecreateSubmitProps = {
  /** The checkboxes that recreate containers when the form is saved, the ones that can't be used are left out */
  options: RecreateOption[],
  /** Tells when the changes are applied */
  help?: ReactNode,
  submitLabel: string,
  /** The label of the submit button while the form submits */
  pendingLabel: string,
  /** The look of the submit button, a primary button by default */
  submitProps?: Pick<ButtonProps, "variant" | "size" | "className" | "aria-label">,
  /** Other buttons, before the submit button */
  children?: ReactNode,
};

/** The submit button of a form with the checkboxes that decide whether it recreates containers */
const RecreateSubmit = ({ options, help, submitLabel, pendingLabel, submitProps, children }: RecreateSubmitProps) => {
  const { pending } = useFormSubmission();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {help && <p className="text-xs text-slate-500">{help}</p>}
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-2 sm:ml-auto">
        {options.map(option => (
          <Checkbox
            key={option.name}
            name={option.name}
            label={option.label}
            checked={option.checked}
            onChange={event => option.onChange(event.target.checked)}
            disabled={pending}
          />
        ))}
        <div className="flex shrink-0 gap-2">
          {children}
          <Button type="submit" variant="primary" size="sm" {...submitProps}>
            {pending ? pendingLabel : submitLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default RecreateSubmit;

/** Tells when the changes are applied to the container, the keys of `Recreate.help` */
export function getRecreateHelpKey(state: ContainerState, recreate: boolean) {
  if (state === "stopped") return "onStart";
  if (state === "busy") return "onDeploy";
  return recreate ? "now" : "onRestart";
}
