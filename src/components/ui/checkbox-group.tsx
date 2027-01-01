"use client";

import { BaseCheckboxGroup } from "@omer-x/tailwind-ui-kit/form";
import { cn } from "cn";
import { type ComponentProps, type ReactNode, useId } from "react";

export type CheckboxGroupProps = Omit<
  ComponentProps<typeof BaseCheckboxGroup>,
  "title" | "aria-label" | "aria-labelledby" | "aria-describedby"
> & {
  title: string,
  /** Only screen readers get the title, e.g. when the text above the group already tells what it is */
  isTitleHidden?: boolean,
  /** Help text below the title */
  description?: ReactNode,
};

/** A box with a list of `Checkbox`es. The `value`s of the checked ones are submitted under its `name`. */
const CheckboxGroup = ({ title, isTitleHidden, description, className, children, ...props }: CheckboxGroupProps) => {
  const id = useId();
  return (
    <BaseCheckboxGroup
      {...props}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      className={cn("rounded-lg border border-slate-800 bg-slate-950/50 p-4", className)}
    >
      <p id={`${id}-title`} className={isTitleHidden ? "sr-only" : "text-sm font-semibold text-slate-200"}>{title}</p>
      {description && <p id={`${id}-description`} className="-mt-1 mb-1 text-xs text-slate-500">{description}</p>}
      {children}
    </BaseCheckboxGroup>
  );
};

export default CheckboxGroup;
