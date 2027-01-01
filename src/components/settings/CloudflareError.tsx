import { getTranslations } from "next-intl/server";
import Alert from "~/components/ui/alert";

type KnownError = "access_denied" | "invalid_state" | "failed";

const isKnownError = (value: unknown): value is KnownError => (
  value === "access_denied" || value === "invalid_state" || value === "failed"
);

export type CloudflareErrorProps = {
  /** From the address, so it may be anything */
  error: unknown,
};

/** Why the connection could not be completed */
const CloudflareError = async ({ error }: CloudflareErrorProps) => {
  if (!isKnownError(error)) return null;
  const t = await getTranslations("SettingsPage.cloudflare.errors");
  return <Alert type="error">{t(error)}</Alert>;
};

export default CloudflareError;
