"use client";

import { BaseTooltip } from "@omer-x/tailwind-ui-kit/overlay";
import { cn } from "cn";
import type { ReactElement, ReactNode } from "react";

export type TooltipProps = {
  content: ReactNode,
  /** The element that shows the tooltip, it must accept a ref and the props of the trigger */
  children: ReactElement,
  className?: string,
};

const Tooltip = ({
  content,
  children,
  className,
}: TooltipProps) => (
  <BaseTooltip.Root>
    <BaseTooltip.Trigger render={children} delay={100} />
    <BaseTooltip.Popup
      sideOffset={6}
      className={cn(
        "max-w-xs rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 shadow-lg",
        className,
      )}
    >
      {content}
    </BaseTooltip.Popup>
  </BaseTooltip.Root>
);

export default Tooltip;
