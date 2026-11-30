"use client";

import { useTranslations } from "next-intl";
import LogViewer from "./LogViewer";
import useBuildLog from "./useBuildLog";

export type BuildLogProps = {
  serviceId: string,
  serviceName: string,
  isBuilding: boolean,
};

const BuildLog = ({ serviceId, serviceName, isBuilding }: BuildLogProps) => {
  const t = useTranslations("ServicePage.builds.log");
  const { lines, status, clear, reconnect } = useBuildLog(serviceId, isBuilding);

  return (
    <section aria-label={t("title")} className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-slate-100">{t("title")}</h2>
      <LogViewer
        lines={lines}
        status={status}
        clear={clear}
        reconnect={reconnect}
        fileName={`${serviceName}-build`}
        statusLabel={t(`status.${status}`)}
        emptyMessage={t("empty")}
        errorMessage={t("error")}
      />
    </section>
  );
};

export default BuildLog;
