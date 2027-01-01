"use client";

import { cn } from "cn";
import { type ComponentProps, type ReactNode, useId } from "react";
import Label from "~/components/ui/label";

export type CheckboxProps = Omit<ComponentProps<"input">, "type" | "id" | "children"> & {
  label: ReactNode,
  /** Help text below the label */
  description?: ReactNode,
  labelClassName?: string,
};

/** A native checkbox, so it isn't submitted while it's unchecked and a disabled fieldset disables it */
const Checkbox = ({ label, description, className, labelClassName, ...props }: CheckboxProps) => {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 items-start gap-2", className)}>
      <input
        id={id}
        type="checkbox"
        className={cn(
          "size-4 shrink-0 rounded accent-sky-500",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400",
        )}
        {...props}
      />
      <div className="min-w-0">
        <Label htmlFor={id} className={cn("font-normal tracking-normal normal-case", labelClassName)}>{label}</Label>
        {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
      </div>
    </div>
  );
};

export default Checkbox;
