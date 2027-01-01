import { cn } from "cn";
import type { ComponentProps } from "react";

export type AlertProps = ComponentProps<"div"> & {
  type: "error" | "warning" | "success",
};

/** A message box, for a message that is about a whole form or section */
const Alert = ({ type, className, ...props }: AlertProps) => (
  <div
    role={type === "success" ? "status" : "alert"}
    className={cn(
      "w-full rounded-md border px-4 py-3 text-sm",
      {
        "border-rose-500/20 bg-rose-500/10 text-rose-400": type === "error",
        "border-amber-500/20 bg-amber-500/10 text-amber-400": type === "warning",
        "border-emerald-500/20 bg-emerald-500/10 text-emerald-400": type === "success",
      },
      className,
    )}
    {...props}
  />
);

export default Alert;
