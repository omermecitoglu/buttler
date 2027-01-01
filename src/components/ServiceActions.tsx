"use client";

import { faCloudArrowDown } from "@fortawesome/free-solid-svg-icons/faCloudArrowDown";
import { faHammer } from "@fortawesome/free-solid-svg-icons/faHammer";
import { faPlay } from "@fortawesome/free-solid-svg-icons/faPlay";
import { faRotateRight } from "@fortawesome/free-solid-svg-icons/faRotateRight";
import { faStop } from "@fortawesome/free-solid-svg-icons/faStop";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useToast } from "@omer-x/tailwind-ui-kit/feedback";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { redeployService, restartService, startService, stopService, triggerBuild } from "~/actions/service";
import ConfirmActionModal from "~/components/ConfirmActionModal";
import Button from "~/components/ui/button";
import DisabledReason from "~/components/ui/disabled-reason";
import type { ContainerRuntimeStatus } from "~/core/docker/status";
import { useRouter } from "~/i18n/navigation";

const actions = {
  start: startService,
  stop: stopService,
  restart: restartService,
  rebuild: triggerBuild,
  redeploy: redeployService,
};

type ServiceActionName = keyof typeof actions;

export type ServiceActionsProps = {
  serviceId: string,
  serviceName: string,
  type: "github" | "dockerhub" | "system",
  status: ContainerRuntimeStatus,
  /** Stopping or restarting the service would cut the connection of this page */
  carriesThisPage?: boolean,
  /** A GitHub service can't be started before it has a build */
  isBuilt?: boolean,
};

const ServiceActions = ({
  serviceId,
  serviceName,
  type,
  status,
  carriesThisPage = false,
  isBuilt = true,
}: ServiceActionsProps) => {
  const t = useTranslations("DashboardPage.service.actions");
  const router = useRouter();
  const toastManager = useToast();
  const [isPending, startTransition] = useTransition();
  // Falls back to null with the refreshed status, when the action is completed
  const [pendingAction, setPendingAction] = useOptimistic<ServiceActionName | null>(null);

  const run = (name: ServiceActionName) => {
    startTransition(async () => {
      setPendingAction(name);
      try {
        await toastManager.promise(actions[name](serviceId), {
          loading: { description: t(`toasts.pending.${name}`) },
          success: ({ outcome }) => ({ description: t(`toasts.done.${outcome}`) }),
          error: { description: t(`toasts.failed.${name}`), priority: "high" },
        });
      } catch {
        // The toast shows the failure, which may have left the container in another state
        router.refresh();
      }
    });
  };

  const isBuilding = status === "building" || pendingAction === "rebuild";
  const isPulling = status === "pulling" || pendingAction === "redeploy";
  // A container that keeps crashing is restarted by Docker, until it's stopped
  const hasLiveContainer = (status === "running" || status === "restarting") && !isBuilding && !isPulling;
  const isStartBusy = pendingAction === "start" || isPulling || isBuilding;
  const isDisabled = isPending || isPulling || isBuilding;

  const startButtonLabel = isPulling
    ? t("pulling")
    : isBuilding
      ? t("building")
      : pendingAction === "start"
        ? t("starting")
        : t("start");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {hasLiveContainer ? (
        <>
          <ConfirmActionModal
            action={() => {
              // The toast shows the progress, so the modal is closed right away
              run("stop");
              return Promise.resolve({ status: "success", data: undefined } as const);
            }}
            messages={{}}
            trigger={open => (
              <DisabledReason reason={carriesThisPage ? t("carriesThisPage") : null}>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={isDisabled || carriesThisPage}
                  onClick={open}
                  pending={pendingAction === "stop"}
                  icon={<FontAwesomeIcon icon={faStop} className="size-3 text-rose-400" />}
                  className="text-slate-300 hover:border-rose-500/40 hover:text-rose-400"
                >
                  {pendingAction === "stop" ? t("stopping") : t("stop")}
                </Button>
              </DisabledReason>
            )}
            title={t("stopConfirmation.title", { name: serviceName })}
            description={t("stopConfirmation.description", { name: serviceName })}
            submitLabel={t("stopConfirmation.submit")}
            submittingLabel={t("stopping")}
          />
          <DisabledReason reason={carriesThisPage ? t("carriesThisPage") : null}>
            <Button
              size="xs"
              variant="secondary"
              disabled={isDisabled || carriesThisPage}
              onClick={() => run("restart")}
              pending={pendingAction === "restart"}
              icon={<FontAwesomeIcon icon={faRotateRight} className="size-3 text-slate-400" />}
            >
              {pendingAction === "restart" ? t("restarting") : t("restart")}
            </Button>
          </DisabledReason>
        </>
      ) : (
        <DisabledReason reason={isBuilt || isStartBusy ? null : t("buildFirst")}>
          <Button
            size="xs"
            variant="secondary"
            disabled={isDisabled || !isBuilt}
            onClick={() => run("start")}
            pending={isStartBusy}
            icon={<FontAwesomeIcon icon={faPlay} className="size-3 text-emerald-400" />}
          >
            {startButtonLabel}
          </Button>
        </DisabledReason>
      )}
      {type !== "system" && (
        <Button
          size="xs"
          variant="primary"
          disabled={isDisabled}
          onClick={() => run(type === "github" ? "rebuild" : "redeploy")}
          icon={<FontAwesomeIcon icon={type === "github" ? faHammer : faCloudArrowDown} className="size-3" />}
        >
          {t(type === "github" ? "rebuild" : "redeploy")}
        </Button>
      )}
    </div>
  );
};

export default ServiceActions;
