"use client";

import { faBars } from "@fortawesome/free-solid-svg-icons/faBars";
import { faXmark } from "@fortawesome/free-solid-svg-icons/faXmark";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { BaseDrawer } from "@omer-x/tailwind-ui-kit/dialog";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useState } from "react";
import LogoutButton from "~/components/LogoutButton";
import Brand from "~/components/layout/Brand";
import MainNav from "~/components/layout/MainNav";

const iconButtonClass = cn(
  "flex size-10 items-center justify-center rounded-lg text-slate-400 transition-colors",
  "hover:bg-slate-800/60 hover:text-slate-100",
  "focus-visible:outline-2 focus-visible:outline-slate-500",
);

export type MobileHeaderProps = {
  currentUser: ReactNode,
  isAdmin: Promise<boolean>,
};

const MobileHeader = ({ currentUser, isAdmin }: MobileHeaderProps) => {
  const t = useTranslations("BaseLayout");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  // The drawer is hidden on wide screens, an open one would keep the page locked
  useEffect(() => {
    const wideScreen = window.matchMedia("(width >= 64rem)");
    const handleChange = () => {
      if (wideScreen.matches) setOpen(false);
    };
    wideScreen.addEventListener("change", handleChange);
    return () => wideScreen.removeEventListener("change", handleChange);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-14 items-center justify-between pr-2 pl-4 lg:hidden",
        "border-b border-slate-800 bg-slate-950/90 backdrop-blur-md",
      )}
    >
      <Brand />
      <BaseDrawer.Root open={open} onOpenChange={setOpen} swipeDirection="right">
        <BaseDrawer.Trigger aria-label={t("openMenu")} className={iconButtonClass}>
          <FontAwesomeIcon icon={faBars} className="size-4" />
        </BaseDrawer.Trigger>
        <BaseDrawer.Popup
          size="xs"
          renderBackdrop={<div className="z-40 backdrop-blur-xs lg:hidden" />}
          renderViewport={<div className="z-50 lg:hidden" />}
          className="flex max-w-[85vw] flex-col border-l border-slate-800 bg-slate-900 text-slate-100"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 pr-2 pl-6">
            <BaseDrawer.Title className="text-sm font-semibold">{t("menu")}</BaseDrawer.Title>
            <BaseDrawer.Close aria-label={t("closeMenu")} className={iconButtonClass}>
              <FontAwesomeIcon icon={faXmark} className="size-4" />
            </BaseDrawer.Close>
          </div>
          <MainNav isAdmin={isAdmin} onNavigate={close} />
          <div className="flex items-center gap-2 border-t border-slate-800 p-3">
            {currentUser}
            <LogoutButton />
          </div>
        </BaseDrawer.Popup>
      </BaseDrawer.Root>
    </header>
  );
};

export default MobileHeader;
