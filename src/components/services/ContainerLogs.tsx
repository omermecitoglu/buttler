"use client";

import { useTranslations } from "next-intl";
import LogViewer from "./LogViewer";
import useContainerLogs from "./useContainerLogs";

export type ContainerLogsProps = {
  serviceId: string,
  serviceName: string,
  isRunning: boolean,
};

const ContainerLogs = ({ serviceId, serviceName, isRunning }: ContainerLogsProps) => {
  const t = useTranslations("ServicePage.logs");
  const { lines, status, clear, reconnect } = useContainerLogs(serviceId, isRunning);

  return (
    <LogViewer
      lines={lines}
      status={status}
      clear={clear}
      reconnect={reconnect}
      fileName={serviceName}
      statusLabel={t(`status.${status}`)}
      emptyMessage={t("empty")}
      errorMessage={t("error")}
      stoppedMessage={t("notRunning")}
    />
  );
};

export default ContainerLogs;
