"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import HostnameFields, { type HostnameFieldsProps } from "~/components/domains/HostnameFields";
import Form from "~/components/ui/form";
import SubmitButton from "~/components/ui/submit-button";
import { findZone, getSubdomain, joinHostname, normalizeHostname } from "~/core/domains";
import type { FormAction } from "@omer-x/next-form-actions";

export type DashboardDomainFormProps = {
  action: FormAction<unknown>,
  zones: HostnameFieldsProps["zones"],
  currentHostname: string | null,
};

const DashboardDomainForm = ({ action, zones, currentHostname }: DashboardDomainFormProps) => {
  const t = useTranslations("SettingsPage.domain");
  const currentZone = currentHostname === null ? undefined : findZone(currentHostname, zones);
  const currentSubdomain = currentHostname !== null && currentZone ? getSubdomain(currentHostname, currentZone.name) : "";
  const [subdomain, setSubdomain] = useState(currentSubdomain);
  const [zoneId, setZoneId] = useState((currentZone ?? zones[0]).id);

  const messages = {
    hostname_taken: t("messages.hostname_taken"),
    reload_failed: t("messages.reload_failed"),
    invalid_hostname: t("messages.invalid_hostname"),
    zone_unavailable: t("messages.zone_unavailable"),
  };

  const zone = zones.find(({ id }) => id === zoneId);
  const hostname = zone && joinHostname(normalizeHostname(subdomain), zone.name);

  return (
    <Form action={action} messages={messages} className="flex w-full flex-col items-stretch gap-4">
      {/* The zone is chosen in a select without a name */}
      <input type="hidden" name="zoneId" value={zoneId} />
      <HostnameFields
        zones={zones}
        subdomain={subdomain}
        onSubdomainChange={setSubdomain}
        zoneId={zoneId}
        onZoneChange={setZoneId}
      />
      <div>
        <SubmitButton variant="primary" size="md" disabled={hostname === currentHostname} pendingChildren={t("saving")}>
          {t("save")}
        </SubmitButton>
      </div>
    </Form>
  );
};

export default DashboardDomainForm;
