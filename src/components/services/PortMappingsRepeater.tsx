"use client";

import { faPlus } from "@fortawesome/free-solid-svg-icons/faPlus";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useState } from "react";
import RepeaterSection from "~/components/services/RepeaterSection";
import Button from "~/components/ui/button";
import Input from "~/components/ui/input";
import Label from "~/components/ui/label";
import RemoveButton from "~/components/ui/remove-button";

export type PortMappingItem = {
  id?: string,
  external: number | string,
  internal: number | string,
};

export type PortMappingsRepeaterLabels = {
  title?: string,
  description?: string,
  addButton?: string,
  removeButton?: string,
  hostPortLabel?: string,
  hostPortPlaceholder?: string,
  containerPortLabel?: string,
  containerPortPlaceholder?: string,
  emptyMessage?: string,
};

export type PortMappingsRepeaterProps = {
  items?: PortMappingItem[],
  onChange?: (items: PortMappingItem[]) => void,
  disabled?: boolean,
  labels?: PortMappingsRepeaterLabels,
  /** A section of a page, instead of a box inside a modal */
  isCard?: boolean,
};

const createEmptyPort = (): PortMappingItem => ({
  id: typeof crypto !== "undefined" ? crypto.randomUUID() : Math.random().toString(),
  external: "",
  internal: "",
});

const PortMappingsRepeater = ({
  items: controlledItems,
  onChange,
  disabled = false,
  labels,
  isCard,
}: PortMappingsRepeaterProps) => {
  const [internalItems, setInternalItems] = useState<PortMappingItem[]>(controlledItems ?? []);

  useEffect(() => {
    if (controlledItems !== undefined) {
      setInternalItems(controlledItems);
    }
  }, [controlledItems]);

  const updateItems = (nextItems: PortMappingItem[]) => {
    setInternalItems(nextItems);
    onChange?.(nextItems);
  };

  const handleAdd = () => {
    updateItems([...internalItems, createEmptyPort()]);
  };

  const handleRemove = (indexToRemove: number) => {
    updateItems(internalItems.filter((_, idx) => idx !== indexToRemove));
  };

  const handleChange = (index: number, field: "external" | "internal", value: string) => {
    const next = internalItems.map((item, idx) => {
      if (idx !== index) return item;
      return {
        ...item,
        [field]: value === "" ? "" : Number(value) || value,
      };
    });
    updateItems(next);
  };

  const title = labels?.title ?? "Port Mappings";
  const description = labels?.description ?? "Map host ports to container ports.";
  const addButton = labels?.addButton ?? "Add Port";
  const removeButton = labels?.removeButton ?? "Remove port mapping";
  const hostPortLabel = labels?.hostPortLabel ?? "Host Port";
  const hostPortPlaceholder = labels?.hostPortPlaceholder ?? "e.g. 8080";
  const containerPortLabel = labels?.containerPortLabel ?? "Container Port";
  const containerPortPlaceholder = labels?.containerPortPlaceholder ?? "e.g. 80";
  const emptyMessage = labels?.emptyMessage ?? "No port mappings configured.";

  return (
    <RepeaterSection
      title={title}
      description={description}
      isCard={isCard}
      actions={(
        <Button
          type="button"
          variant="secondary"
          size="xs"
          onClick={handleAdd}
          disabled={disabled}
          className="gap-1.5"
        >
          <FontAwesomeIcon icon={faPlus} className="size-3" />
          <span>{addButton}</span>
        </Button>
      )}
    >
      {internalItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-slate-800 py-6 text-center">
          <p className="text-xs text-slate-500">{emptyMessage}</p>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={handleAdd}
            disabled={disabled}
            className="mt-2 text-slate-400 hover:text-slate-200"
          >
            <FontAwesomeIcon icon={faPlus} className="mr-1 size-3" />
            <span>{addButton}</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2 px-1 text-xs font-medium text-slate-400">
            <span>{hostPortLabel}</span>
            <span className="w-4" />
            <span>{containerPortLabel}</span>
            <span className="w-8" />
          </div>
          {internalItems.map((item, index) => {
            const key = item.id ?? `port-${index}`;
            return (
              <div
                key={key}
                className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2"
              >
                <div>
                  <Label htmlFor={`host-port-${index}`} className="sr-only">
                    {hostPortLabel}
                  </Label>
                  <Input
                    id={`host-port-${index}`}
                    type="number"
                    min={1}
                    max={65535}
                    size="sm"
                    placeholder={hostPortPlaceholder}
                    value={item.external}
                    onChange={e => handleChange(index, "external", e.target.value)}
                    disabled={disabled}
                  />
                </div>
                <span className="text-center text-xs text-slate-500 select-none">→</span>
                <div>
                  <Label htmlFor={`container-port-${index}`} className="sr-only">
                    {containerPortLabel}
                  </Label>
                  <Input
                    id={`container-port-${index}`}
                    type="number"
                    min={1}
                    max={65535}
                    size="sm"
                    placeholder={containerPortPlaceholder}
                    value={item.internal}
                    onChange={e => handleChange(index, "internal", e.target.value)}
                    disabled={disabled}
                  />
                </div>
                <RemoveButton label={removeButton} onClick={() => handleRemove(index)} disabled={disabled} />
              </div>
            );
          })}
        </div>
      )}
    </RepeaterSection>
  );
};

export default PortMappingsRepeater;
