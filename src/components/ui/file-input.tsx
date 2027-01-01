import { cn } from "cn";
import type { ComponentProps } from "react";

export type FileInputProps = Omit<ComponentProps<"input">, "type">;

const FileInput = ({ className, ...props }: FileInputProps) => (
  <input
    type="file"
    className={cn(
      "block w-full rounded-md text-xs text-slate-400",
      "file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-1.5",
      "file:text-xs file:font-medium file:text-slate-200 hover:file:bg-slate-700",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400",
      "disabled:cursor-not-allowed disabled:text-slate-600 disabled:file:text-slate-500 disabled:hover:file:bg-slate-800",
      className,
    )}
    {...props}
  />
);

export default FileInput;
