"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import RecreateSubmit, { getRecreateHelpKey } from "~/components/services/RecreateSubmit";
import Form from "~/components/ui/form";
import Label from "~/components/ui/label";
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
  const id = useId();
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
          <div key={kind} className="flex items-start gap-2">
            <input
              id={`${id}-${kind}`}
              type="checkbox"
              checked={selected.includes(kind)}
              onChange={event => toggle(kind, event.target.checked)}
              className="mt-0.5 size-4 shrink-0 rounded border-slate-700 bg-slate-900 accent-sky-500"
            />
            <div>
              <Label htmlFor={`${id}-${kind}`} className="font-normal tracking-normal normal-case">{t(`kinds.${kind}.label`)}</Label>
              <p className="mt-1 text-xs text-slate-500">{t(`kinds.${kind}.description`)}</p>
            </div>
          </div>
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
