import { cn } from "cn";
import Card from "~/components/ui/card";
import type { ReactNode } from "react";

export type RepeaterSectionProps = {
  title: string,
  description?: string,
  /** The buttons next to the title */
  actions: ReactNode,
  /** A section of a page, instead of a box inside a modal */
  isCard?: boolean,
  children: ReactNode,
};

/** The frame of the ports, variables and volumes of a service */
const RepeaterSection = ({ title, description, actions, isCard = false, children }: RepeaterSectionProps) => {
  const Heading = isCard ? "h2" : "h3";
  const content = (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div>
          <Heading className={cn("font-semibold", isCard ? "text-base text-slate-100" : "text-sm text-slate-200")}>
            {title}
          </Heading>
          {description && <p className="mt-1 text-xs text-slate-400">{description}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      </div>
      {children}
    </>
  );
  if (isCard) return <Card className="flex flex-col gap-4 p-6">{content}</Card>;
  return <div className="space-y-4 rounded-lg border border-slate-800 bg-slate-950/50 p-4">{content}</div>;
};

export default RepeaterSection;
