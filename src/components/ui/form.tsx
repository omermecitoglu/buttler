"use client";

import { BaseForm, useFormMessages } from "@omer-x/tailwind-ui-kit/form";
import { cn } from "cn";
import { type ComponentProps, useState } from "react";

export type FormProps<Data> = Omit<ComponentProps<typeof BaseForm<Data>>, "formatMessage"> & {
  /** Display texts of the error codes, a code without one is shown as it is */
  messages?: Record<string, string>,
  /** Shown after a successful submission, until the next one */
  successMessage?: (data: Data) => string | undefined,
};

const FormAlerts = () => {
  const { messages } = useFormMessages();
  return messages.map(message => (
    <div
      key={message.key}
      role="alert"
      data-type={message.type}
      className={cn(
        "w-full flex items-start gap-3 rounded-md border px-4 py-3 text-sm",
        "data-[type=error]:border-rose-500/20 data-[type=error]:bg-rose-500/10 data-[type=error]:text-rose-400",
        "data-[type=warning]:border-amber-500/20 data-[type=warning]:bg-amber-500/10 data-[type=warning]:text-amber-400",
      )}
    >
      {message.text}
    </div>
  ));
};

const Form = <Data,>({
  messages,
  successMessage,
  onResult,
  className,
  children,
  ...otherProps
}: FormProps<Data>) => {
  const [success, setSuccess] = useState<string>();
  return (
    <BaseForm
      {...otherProps}
      formatMessage={code => messages?.[code] ?? code}
      onResult={result => {
        setSuccess(result.status === "success" ? successMessage?.(result.data) : undefined);
        onResult?.(result);
      }}
      className={cn("grid justify-items-start gap-6", className)}
    >
      <FormAlerts />
      {success && (
        <div
          role="status"
          className="w-full flex items-start gap-3 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400"
        >
          {success}
        </div>
      )}
      {children}
    </BaseForm>
  );
};

export default Form;
