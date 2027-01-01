import { cn } from "cn";
import type { ComponentProps } from "react";

export type SelectProps = Omit<ComponentProps<"select">, "size"> & {
  /** The heights are the same as those of `Input` and `Button` */
  size?: "sm" | "md",
};

const Select = ({ className, size = "md", ...props }: SelectProps) => (
  <select
    className={cn(
      {
        "h-9 px-2 text-sm": size === "md",
        "h-8 px-1.5 text-xs": size === "sm",
      },
      "w-full rounded-md border border-slate-700 bg-slate-900/90 text-slate-100 shadow-xs",
      "hover:border-slate-600",
      "focus:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400",
      "disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-950 disabled:text-slate-600",
      className,
    )}
    {...props}
  />
);

export default Select;
