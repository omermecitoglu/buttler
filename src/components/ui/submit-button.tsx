"use client";

import { useFormSubmission } from "@omer-x/tailwind-ui-kit/form";
import Button, { type ButtonProps } from "~/components/ui/button";
import type { DistributiveOmit } from "@omer-x/tailwind-ui-kit/utils";
import type { ReactNode } from "react";

export type SubmitButtonProps = DistributiveOmit<ButtonProps, "type" | "pending" | "icon" | "children"> & {
  /** Leading icon, replaced by the spinner while the form submits */
  icon?: ReactNode,
  children: ReactNode,
  /** Shown instead of the children while the form submits */
  pendingChildren: ReactNode,
};

/** The submit button of a `Form`, whose content changes while the form submits */
const SubmitButton = ({ icon, children, pendingChildren, ...props }: SubmitButtonProps) => {
  const { pending } = useFormSubmission();
  return <Button {...props} type="submit" icon={icon}>{pending ? pendingChildren : children}</Button>;
};

export default SubmitButton;
