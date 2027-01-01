"use client";

import { BaseForm, type BaseFormProps, useFormMessages, useFormSubmission } from "@omer-x/tailwind-ui-kit/form";
import { cn } from "cn";
import Alert from "~/components/ui/alert";

export type FormProps<Data> = Omit<BaseFormProps<Data>, "formatMessage"> & {
  /** Display texts of the error codes, a code without one is shown as it is */
  messages?: Record<string, string>,
  /** Shown after a successful submission, until the next one */
  successMessage?: (data: Data) => string | undefined,
};

const FormAlerts = () => {
  const { messages } = useFormMessages();
  return messages.map(message => (
    <Alert key={message.key} type={message.type}>{message.text}</Alert>
  ));
};

const FormSuccess = <Data,>({ message }: { message: (data: Data) => string | undefined }) => {
  const { result } = useFormSubmission<Data>();
  const text = result.status === "success" ? message(result.data) : undefined;
  if (!text) return null;
  return <Alert type="success">{text}</Alert>;
};

const Form = <Data,>({
  messages,
  successMessage,
  className,
  children,
  ...otherProps
}: FormProps<Data>) => (
  <BaseForm
    {...otherProps}
    formatMessage={code => messages?.[code] ?? code}
    className={cn("grid justify-items-start gap-6", className)}
  >
    <FormAlerts />
    {successMessage && <FormSuccess message={successMessage} />}
    {children}
  </BaseForm>
);

export default Form;
