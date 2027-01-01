import { cn } from "cn";

const focusRing = "rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500";

/** A link in a text, or a button that looks like one */
export const textLinkClass = cn(
  "font-medium text-slate-200 underline underline-offset-2 transition-colors hover:text-white",
  focusRing,
);

/** A link that stands alone with an icon, e.g. to go back or to open the details */
export const navLinkClass = cn(
  "inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-slate-100",
  focusRing,
);

/** The name of an item that is also the link to it, the size and the color come from the item */
export const titleLinkClass = cn("underline-offset-2 hover:text-white hover:underline", focusRing);
