"use client";

import { faTrash } from "@fortawesome/free-solid-svg-icons/faTrash";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { cn } from "cn";
import Button from "~/components/ui/button";

export type RemoveButtonProps = {
  /** Tells what is removed */
  label: string,
  onClick: () => void,
  disabled?: boolean,
  className?: string,
};

/** Removes a row of a form, as high as the small inputs next to it */
const RemoveButton = ({ label, onClick, disabled, className }: RemoveButtonProps) => (
  <Button
    type="button"
    variant="ghost"
    size="sm"
    onClick={onClick}
    disabled={disabled}
    icon={<FontAwesomeIcon icon={faTrash} className="size-3.5" />}
    aria-label={label}
    className={cn("text-slate-400 hover:bg-rose-500/10 hover:text-rose-400", className)}
  />
);

export default RemoveButton;
