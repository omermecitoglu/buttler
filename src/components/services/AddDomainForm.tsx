"use client";

import { faPlus } from "@fortawesome/free-solid-svg-icons/faPlus";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import HostnameFields, { type HostnameFieldsProps } from "~/components/domains/HostnameFields";
import Form from "~/components/ui/form";
import Input from "~/components/ui/input";
import Label from "~/components/ui/label";
import SubmitButton from "~/components/ui/submit-button";
import type { FormAction } from "@omer-x/next-form-actions";

export type AddDomainFormProps = {
  action: FormAction<unknown>,
  zones: HostnameFieldsProps["zones"],
  defaultPort?: number,
};

const AddDomainForm = ({ action, zones, defaultPort }: AddDomainFormProps) => {
  const t = useTranslations("ServicePage.settings.domains");
  const idPrefix = useId();
  const [subdomain, setSubdomain] = useState("");
  const [zoneId, setZoneId] = useState(zones[0].id);
  const [port, setPort] = useState(defaultPort?.toString() ?? "");

  const messages = {
    add_failed: t("messages.add_failed"),
    connect_failed: t("messages.connect_failed"),
    invalid_hostname: t("messages.invalid_hostname"),
    hostname_taken: t("messages.hostname_taken"),
    reload_failed: t("messages.reload_failed"),
    zone_unavailable: t("messages.zone_unavailable"),
    invalid_port: t("messages.invalid_port"),
  };

  return (
    <Form
      action={action}
      messages={messages}
      onResult={result => result.status === "success" && setSubdomain("")}
      className="flex w-full flex-col items-stretch gap-4"
    >
      {/* The zone is chosen in a select without a name */}
      <input type="hidden" name="zoneId" value={zoneId} />
      <HostnameFields
        zones={zones}
        subdomain={subdomain}
        onSubdomainChange={setSubdomain}
        zoneId={zoneId}
        onZoneChange={setZoneId}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="space-y-1.5 sm:w-36">
          <Label htmlFor={`${idPrefix}-port`}>{t("portLabel")}</Label>
          <Input
            id={`${idPrefix}-port`}
            name="port"
            type="number"
            min={1}
            max={65535}
            required
            placeholder={t("portPlaceholder")}
            value={port}
            onChange={e => setPort(e.target.value)}
          />
        </div>
        <SubmitButton variant="primary" size="md" pendingChildren={<span>{t("adding")}</span>} className="gap-2">
          <FontAwesomeIcon icon={faPlus} className="size-3" />
          <span>{t("add")}</span>
        </SubmitButton>
      </div>
    </Form>
  );
};

export default AddDomainForm;
