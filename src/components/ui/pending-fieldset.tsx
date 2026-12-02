"use client";

import { useFormSubmission } from "@omer-x/tailwind-ui-kit/form";
import { cn } from "cn";
import type { ReactNode } from "react";

export type PendingFieldsetProps = {
  children: ReactNode,
  className?: string,
};

/** Disables the fields inside it while its `Form` submits, it has no box of its own by default */
const PendingFieldset = ({ children, className }: PendingFieldsetProps) => {
  const { pending } = useFormSubmission();
  return <fieldset disabled={pending} className={cn("contents", className)}>{children}</fieldset>;
};

export default PendingFieldset;
