"use client";

import { useFormSubmission } from "@omer-x/tailwind-ui-kit/form";
import Button, { type ButtonProps } from "~/components/ui/button";
import type { ReactNode } from "react";

export type SubmitButtonProps = Omit<ButtonProps, "type" | "pending" | "iconOnly" | "children"> & {
  children: ReactNode,
  /** Shown instead of the children while the form submits */
  pendingChildren: ReactNode,
};

/** The submit button of a `Form`, whose content changes while the form submits */
const SubmitButton = ({ children, pendingChildren, ...props }: SubmitButtonProps) => {
  const { pending } = useFormSubmission();
  return <Button {...props} type="submit">{pending ? pendingChildren : children}</Button>;
};

export default SubmitButton;
