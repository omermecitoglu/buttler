"use client";

import { faCheck } from "@fortawesome/free-solid-svg-icons/faCheck";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { BaseCheckbox, type BaseCheckboxProps, useFormSubmission } from "@omer-x/tailwind-ui-kit/form";
import { cn } from "cn";
import { type ReactNode, useId } from "react";

export type CheckboxProps = Omit<
  Extract<BaseCheckboxProps, { label: ReactNode }>,
  "icon" | "indeterminateIcon" | "aria-describedby"
> & {
  /** Help text below the label */
  description?: ReactNode,
};

/**
 * A checkbox with its label, disabled while its `Form` submits. It's submitted as "true" or "false", or as its `value`
 * when it's checked in a `CheckboxGroup`.
 */
const Checkbox = ({ label, description, disabled, className, labelClassName, ...props }: CheckboxProps) => {
  const descriptionId = useId();
  // A disabled fieldset only disables native fields
  const { pending } = useFormSubmission();
  return (
    <div className="min-w-0">
      <BaseCheckbox
        {...props}
        disabled={pending || disabled}
        aria-describedby={description ? descriptionId : undefined}
        label={<span className="min-w-0">{label}</span>}
        labelClassName={cn("items-start text-xs text-slate-300", labelClassName)}
        icon={<FontAwesomeIcon icon={faCheck} className="size-2.5" />}
        className={cn(
          "rounded border border-slate-600 bg-slate-900 text-white",
          "hover:border-slate-500 focus-visible:outline-slate-400",
          "data-checked:border-sky-500 data-checked:bg-sky-500",
          "data-disabled:border-slate-700 data-disabled:bg-slate-800 data-disabled:text-slate-500",
          className,
        )}
      />
      {description && <p id={descriptionId} className="mt-1 pl-6 text-xs text-slate-500">{description}</p>}
    </div>
  );
};

export default Checkbox;
