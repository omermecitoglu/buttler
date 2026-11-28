"use client";

import { faPlus } from "@fortawesome/free-solid-svg-icons/faPlus";
import { faTrash } from "@fortawesome/free-solid-svg-icons/faTrash";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import Button from "~/components/ui/button";
import Card from "~/components/ui/card";
import Input from "~/components/ui/input";
import Label from "~/components/ui/label";
import Select from "~/components/ui/select";
import type { LinkOption } from "~/data/services";

export type NewServiceLinkItem = {
  serviceId: string,
  inherits: boolean,
  /** The new names of the shared variables of the linked service, by their ID */
  names: Partial<Record<string, string>>,
};

export type NewServiceLinksProps = {
  items: NewServiceLinkItem[],
  onChange: (items: NewServiceLinkItem[]) => void,
  /** The services that can be linked */
  options: LinkOption[],
};

/** The links of a new service, so it's started with them and the variables it inherits through them */
const NewServiceLinks = ({ items, onChange, options }: NewServiceLinksProps) => {
  const t = useTranslations("NewServicePage.linksSection");
  const tInheritance = useTranslations("ServicePage.links.inheritance");
  const idPrefix = useId();

  const candidates = options.filter(option => !items.some(({ serviceId }) => serviceId === option.id));
  const [selected, setSelected] = useState("");
  // The selection follows the candidates after one of them is added
  const selectedId = candidates.some(({ id }) => id === selected) ? selected : candidates[0]?.id;

  const linked = items.flatMap(item => {
    const option = options.find(({ id }) => id === item.serviceId);
    return option ? [{ item, option }] : [];
  });
  const getName = (item: NewServiceLinkItem, variable: LinkOption["sharedVariables"][number]) => {
    return item.names[variable.id]?.trim() || variable.key;
  };
  const inheritedNames = linked.flatMap(({ item, option }) => {
    return item.inherits ? option.sharedVariables.map(variable => getName(item, variable)) : [];
  });
  const isDuplicate = (name: string) => inheritedNames.filter(other => other === name).length > 1;

  const update = (serviceId: string, change: Partial<NewServiceLinkItem>) => {
    onChange(items.map(item => (item.serviceId === serviceId ? { ...item, ...change } : item)));
  };

  const add = () => {
    const option = options.find(({ id }) => id === selectedId);
    if (!option) return;
    // A service that is linked on creation is usually there for what it shares
    onChange([...items, { serviceId: option.id, inherits: option.sharedVariables.length > 0, names: {} }]);
  };

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-base font-semibold text-slate-100">{t("title")}</h2>
        <p className="mt-1 text-xs text-slate-400">{t("description")}</p>
      </div>
      {options.length === 0 ? (
        <p className="text-sm text-slate-500">{t("noCandidates")}</p>
      ) : candidates.length > 0 && (
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor={`${idPrefix}-service`}>{t("serviceLabel")}</Label>
            <Select id={`${idPrefix}-service`} value={selectedId} onChange={event => setSelected(event.target.value)}>
              {candidates.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </div>
          <Button type="button" variant="secondary" size="md" onClick={add} className="gap-2">
            <FontAwesomeIcon icon={faPlus} className="size-3" />
            <span>{t("add")}</span>
          </Button>
        </div>
      )}
      {linked.length > 0 && (
        <ul className="divide-y divide-slate-800/80">
          {linked.map(({ item, option }) => (
            <li key={option.id} className="space-y-3 py-3">
              <div className="flex min-h-8 items-center gap-3">
                <span className="min-w-0 truncate text-sm font-medium text-slate-200">{option.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => onChange(items.filter(({ serviceId }) => serviceId !== option.id))}
                  aria-label={t("remove", { name: option.name })}
                  className="ml-auto text-slate-400 hover:bg-rose-500/10 hover:text-rose-400"
                >
                  <FontAwesomeIcon icon={faTrash} className="size-3.5" />
                </Button>
              </div>
              {option.sharedVariables.length === 0 ? (
                <p className="text-xs text-slate-500">{tInheritance("nothingShared", { name: option.name })}</p>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-2">
                    <input
                      id={`${idPrefix}-${option.id}-inherits`}
                      type="checkbox"
                      checked={item.inherits}
                      onChange={event => update(option.id, { inherits: event.target.checked })}
                      className="mt-0.5 size-4 shrink-0 rounded border-slate-700 bg-slate-900 accent-sky-500"
                    />
                    <Label htmlFor={`${idPrefix}-${option.id}-inherits`} className="font-normal tracking-normal normal-case">
                      {tInheritance("inherit", { name: option.name })}
                    </Label>
                  </div>
                  {item.inherits && (
                    <ul className="space-y-2 pl-6">
                      {option.sharedVariables.map(variable => {
                        const name = getName(item, variable);
                        const inputId = `${idPrefix}-${option.id}-name-${variable.id}`;
                        return (
                          <li key={variable.id} className="space-y-1">
                            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                              <code className="truncate font-mono text-xs text-slate-300">{variable.key}</code>
                              <span className="font-mono text-xs text-slate-500 select-none">→</span>
                              <div>
                                <Label htmlFor={inputId} className="sr-only">
                                  {tInheritance("nameLabel", { key: variable.key })}
                                </Label>
                                <Input
                                  id={inputId}
                                  type="text"
                                  size="sm"
                                  className="font-mono text-xs"
                                  placeholder={tInheritance("keepName")}
                                  value={item.names[variable.id] ?? ""}
                                  onChange={event => update(option.id, {
                                    names: { ...item.names, [variable.id]: event.target.value },
                                  })}
                                />
                              </div>
                            </div>
                            {isDuplicate(name) && (
                              <p className="text-xs text-rose-400">{tInheritance("duplicateName", { name })}</p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

export default NewServiceLinks;
