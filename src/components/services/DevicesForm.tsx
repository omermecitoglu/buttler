"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import RecreateSubmit, { getRecreateHelpKey } from "~/components/services/RecreateSubmit";
import Checkbox from "~/components/ui/checkbox";
import Form from "~/components/ui/form";
import PendingFieldset from "~/components/ui/pending-fieldset";
import { DEVICE_KINDS, type DeviceKind } from "~/core/devices";
import type { ContainerState } from "~/utils/containerState";
import type { FormAction } from "@omer-x/next-form-actions";

export type DevicesFormProps = {
  action: FormAction<"saved" | "recreated">,
  devices: DeviceKind[],
  containerState: ContainerState,
};

const DevicesForm = ({ action, devices, containerState }: DevicesFormProps) => {
  const t = useTranslations("ServicePage.settings.devices");
  const tRecreate = useTranslations("Recreate");
  const [selected, setSelected] = useState<DeviceKind[]>(devices);
  const [recreate, setRecreate] = useState(false);
  const canRecreate = containerState === "running";

  const toggle = (kind: DeviceKind, checked: boolean) => {
    const next = new Set<DeviceKind>(selected);
    if (checked) next.add(kind);
    else next.delete(kind);
    setSelected([...next]);
  };

  const messages = {
    saved: t("messages.saved"),
    recreated: t("messages.recreated"),
    update_failed: t("messages.update_failed"),
    recreate_failed: t("messages.recreate_failed"),
    service_busy: t("messages.service_busy"),
    invalid_devices: t("messages.invalid_devices"),
  };

  return (
    <Form action={action} messages={messages} successMessage={data => messages[data]} className="flex w-full flex-col items-stretch gap-4">
      <input type="hidden" name="devices" value={JSON.stringify(DEVICE_KINDS.filter(kind => selected.includes(kind)))} />
      <PendingFieldset className="flex flex-col gap-4">
        {DEVICE_KINDS.map(kind => (
          <Checkbox
            key={kind}
            label={t(`kinds.${kind}.label`)}
            description={t(`kinds.${kind}.description`)}
            checked={selected.includes(kind)}
            onChange={event => toggle(kind, event.target.checked)}
          />
        ))}
      </PendingFieldset>
      <RecreateSubmit
        options={canRecreate ? [{
          name: "recreate",
          label: tRecreate("container"),
          checked: recreate,
          onChange: setRecreate,
        }] : []}
        help={tRecreate(`help.${getRecreateHelpKey(containerState, recreate)}`)}
        submitLabel={t("save")}
        pendingLabel={t("saving")}
      />
    </Form>
  );
};

export default DevicesForm;
