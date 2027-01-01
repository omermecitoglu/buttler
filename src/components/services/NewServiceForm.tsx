"use client";

import { faDocker } from "@fortawesome/free-brands-svg-icons/faDocker";
import { faGithub } from "@fortawesome/free-brands-svg-icons/faGithub";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons/faArrowLeft";
import { faPlus } from "@fortawesome/free-solid-svg-icons/faPlus";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import DockerHubSourcePicker from "~/components/services/DockerHubSourcePicker";
import EnvironmentVariablesRepeater, {
  type EnvironmentVariableItem,
} from "~/components/services/EnvironmentVariablesRepeater";
import GitHubSourcePicker from "~/components/services/GitHubSourcePicker";
import InternetAccessChoice from "~/components/services/InternetAccessChoice";
import NewServiceLinks, { type NewServiceLinkItem } from "~/components/services/NewServiceLinks";
import PortMappingsRepeater, {
  type PortMappingItem,
} from "~/components/services/PortMappingsRepeater";
import SharedVariablesRepeater, {
  type SharedVariableItem,
} from "~/components/services/SharedVariablesRepeater";
import VolumeMountsRepeater, {
  type VolumeMountItem,
} from "~/components/services/VolumeMountsRepeater";
import useServiceFormLabels from "~/components/services/useServiceFormLabels";
import Button from "~/components/ui/button";
import Card from "~/components/ui/card";
import Form from "~/components/ui/form";
import Input from "~/components/ui/input";
import Label from "~/components/ui/label";
import { generatePassword, getImagePreset } from "~/core/image-presets";
import type { SharedVariableSource } from "~/core/shared-variables";
import type { LinkOption, VolumeOptions } from "~/data/services";
import { Link } from "~/i18n/navigation";
import type { FormAction } from "@omer-x/next-form-actions";

export type NewServiceFormProps = {
  action: FormAction<unknown>,
  volumeOptions: VolumeOptions,
  linkOptions: LinkOption[],
};

type ServiceSourceType = "github" | "dockerhub";

/** The image of the preset that added an item, which removes it when another image is chosen */
type PresetItem<T> = T & { preset?: string };

/** A new volume gets a number when its name is taken, so it doesn't use the data of another service */
function getFreeName(name: string, taken: string[]) {
  let candidate = name;
  for (let number = 2; taken.includes(candidate); number++) candidate = `${name}-${number}`;
  return candidate;
}

/** The container name has the ID of the service, which isn't known yet */
const previewHost = "buttler-service-…";

const NewServiceForm = ({ action, volumeOptions, linkOptions }: NewServiceFormProps) => {
  const t = useTranslations("NewServicePage");
  const labels = useServiceFormLabels();

  const [sourceType, setSourceType] = useState<ServiceSourceType>("github");
  const [repository, setRepository] = useState<string>("");
  const [branch, setBranch] = useState<string>("");
  const [ports, setPorts] = useState<PortMappingItem[]>([]);
  const [envVars, setEnvVars] = useState<PresetItem<EnvironmentVariableItem>[]>([]);
  const [sharedVars, setSharedVars] = useState<PresetItem<SharedVariableItem>[]>([]);
  const [volumes, setVolumes] = useState<PresetItem<VolumeMountItem>[]>([]);
  const [links, setLinks] = useState<NewServiceLinkItem[]>([]);
  // There is no default, the user must choose
  const [internetAccess, setInternetAccess] = useState<boolean | null>(null);

  const nameInputId = useId();

  const presetImage = sourceType === "dockerhub" ? getImagePreset(repository)?.image : undefined;

  /** Replaces the items of the previous preset, the ones that are already there are kept */
  const applyPreset = (image: string, tag = branch) => {
    const preset = getImagePreset(image, tag);
    if (preset?.image === presetImage) return;
    const note = preset ? t("sharedSection.presetNote", { image: preset.image }) : undefined;
    const keptEnvVars = envVars.filter(({ preset: added }) => !added);
    const keptSharedVars = sharedVars.filter(({ preset: added }) => !added);
    const envKeys = keptEnvVars.map(({ key }) => key.trim());
    const sharedKeys = keptSharedVars.map(({ key }) => key.trim());
    setEnvVars([
      ...keptEnvVars,
      ...(preset?.variables ?? [])
        .filter(({ key }) => !envKeys.includes(key))
        .map(({ key, value }) => ({
          id: crypto.randomUUID(),
          key,
          value: value ?? generatePassword(),
          scope: "runtime" as const,
          isSecret: value === null,
          note,
          preset: preset?.image,
        })),
    ]);
    setSharedVars([
      ...keptSharedVars,
      ...(preset?.sharedVariables ?? [])
        .filter(({ key }) => !sharedKeys.includes(key))
        .map(({ key, template }) => ({ uid: crypto.randomUUID(), key, template, note, preset: preset?.image })),
    ]);
    const keptVolumes = volumes.filter(({ preset: added }) => !added);
    const containerPaths = keptVolumes.map(({ containerPath }) => containerPath.trim());
    const takenNames = [...volumeOptions.existing, ...keptVolumes.map(({ name }) => (name ?? "").trim())];
    setVolumes([
      ...keptVolumes,
      ...(preset?.volumes ?? [])
        .filter(({ containerPath }) => !containerPaths.includes(containerPath))
        .map(({ name, containerPath }) => ({
          id: crypto.randomUUID(),
          containerPath,
          name: getFreeName(name, takenNames),
          source: "new" as const,
          preset: preset?.image,
        })),
    ]);
  };

  /** Moves preset-added volumes to the container paths for the newly selected tag */
  const updatePresetVolumes = (tag: string) => {
    if (sourceType !== "dockerhub" || !presetImage) return;
    const prevPaths = getImagePreset(repository, branch)?.volumes?.map(v => v.containerPath) ?? [];
    const nextVolumes = getImagePreset(repository, tag)?.volumes ?? [];
    if (nextVolumes.length === 0) return;
    setVolumes(current => current.map(item => {
      if (item.preset !== presetImage) return item;
      const idx = prevPaths.indexOf(item.containerPath);
      const next = idx !== -1 ? nextVolumes[idx] : undefined;
      return next ? { ...item, containerPath: next.containerPath } : item;
    }));
  };

  const handleSourceTypeChange = (type: ServiceSourceType) => {
    applyPreset("");
    setSourceType(type);
    setRepository("");
    setBranch(type === "dockerhub" ? "latest" : "");
  };

  const cleanPorts = ports
    .filter(p => p.external !== "" && p.internal !== "")
    .map(p => ({
      external: Number(p.external),
      internal: Number(p.internal),
    }));

  const cleanEnvVars = envVars
    .filter(e => e.key.trim() !== "")
    .map(e => ({
      key: e.key.trim(),
      value: e.value,
      scope: e.scope,
      isSecret: e.isSecret,
    }));

  const cleanSharedVars = sharedVars
    .filter(v => v.key.trim() !== "")
    .map(v => ({ key: v.key.trim(), template: v.template }));

  const sharedSource: SharedVariableSource = {
    host: previewHost,
    variables: cleanEnvVars.map(variable => ({
      ...variable,
      // Services without a build step only have runtime variables
      scope: sourceType === "github" ? variable.scope : "runtime",
      // Secrets are masked in the preview
      value: variable.isSecret ? null : variable.value,
    })),
  };

  const cleanVolumes = volumes
    .filter(v => v.containerPath.trim() !== "")
    .map(v => ({
      name: (v.name ?? "").trim(),
      containerPath: v.containerPath.trim(),
    }));

  const cleanLinks = links.map(({ serviceId, inherits, names }) => ({
    serviceId,
    inherits,
    // Only the renamed variables, the others keep their key
    names: inherits ? Object.entries(names).flatMap(([sharedVariableId, name]) => {
      const variable = linkOptions.find(({ id }) => id === serviceId)?.sharedVariables
        .find(({ id }) => id === sharedVariableId);
      const trimmed = name?.trim();
      return variable && trimmed && trimmed !== variable.key ? [{ sharedVariableId, name: trimmed }] : [];
    }) : [],
  }));

  const messages = {
    create_failed: t("messages.create_failed"),
    service_name_required: t("messages.service_name_required"),
    repository_required: t("messages.repository_required"),
    branch_required: t("messages.branch_required"),
    invalid_ports: t("messages.invalid_ports"),
    invalid_environment_variables: t("messages.invalid_environment_variables"),
    invalid_volumes: t("messages.invalid_volumes"),
    volume_name_required: t("messages.volume_name_required"),
    invalid_volume_name: t("messages.invalid_volume_name"),
    internet_access_required: t("messages.internet_access_required"),
    invalid_shared_variables: t("messages.invalid_shared_variables"),
    duplicate_shared_variables: t("messages.duplicate_shared_variables"),
    invalid_links: t("messages.invalid_links"),
    duplicate_links: t("messages.duplicate_links"),
    link_failed: t("messages.link_failed"),
    duplicate_inherited_names: t("messages.duplicate_inherited_names"),
  };

  return (
    <Form
      action={action}
      messages={messages}
      className="flex flex-col gap-6 w-full max-w-4xl"
    >
      <input type="hidden" name="type" value={sourceType} />
      <input type="hidden" name="repository" value={repository} />
      <input type="hidden" name="branch" value={branch} />
      <input type="hidden" name="ports" value={JSON.stringify(cleanPorts)} />
      <input type="hidden" name="environmentVariables" value={JSON.stringify(cleanEnvVars)} />
      <input type="hidden" name="volumes" value={JSON.stringify(cleanVolumes)} />
      <input type="hidden" name="sharedVariables" value={JSON.stringify(cleanSharedVars)} />
      <input type="hidden" name="links" value={JSON.stringify(cleanLinks)} />
      {/* Source Selection Card */}
      <Card className="flex flex-col gap-6 p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-100">{t("sourceSection.title")}</h2>
          <p className="mt-1 text-xs text-slate-400">{t("sourceSection.description")}</p>
        </div>
        {/* Source Toggle */}
        <div className="grid grid-cols-2 gap-3 max-w-md">
          <button
            type="button"
            onClick={() => handleSourceTypeChange("github")}
            aria-pressed={sourceType === "github"}
            className={cn(
              "flex items-center justify-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium transition-all",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400",
              sourceType === "github"
                ? "border-sky-500 bg-sky-500/10 text-sky-300 shadow-xs"
                : "border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200",
            )}
          >
            <FontAwesomeIcon icon={faGithub} className="size-4" />
            <span>{t("sourceSection.github")}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSourceTypeChange("dockerhub")}
            aria-pressed={sourceType === "dockerhub"}
            className={cn(
              "flex items-center justify-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium transition-all",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400",
              sourceType === "dockerhub"
                ? "border-sky-500 bg-sky-500/10 text-sky-300 shadow-xs"
                : "border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200",
            )}
          >
            <FontAwesomeIcon icon={faDocker} className="size-4" />
            <span>{t("sourceSection.dockerhub")}</span>
          </button>
        </div>
        {/* Source Pickers */}
        <div className="pt-2">
          {sourceType === "github" ? (
            <GitHubSourcePicker
              selectedRepo={repository}
              selectedBranch={branch}
              onSelectRepo={(repo, defaultBranch) => {
                setRepository(repo);
                setBranch(defaultBranch);
              }}
              onSelectBranch={b => setBranch(b)}
            />
          ) : (
            <DockerHubSourcePicker
              selectedImage={repository}
              selectedTag={branch}
              onSelectImage={img => {
                applyPreset(img);
                setRepository(img);
              }}
              onSelectTag={tag => {
                updatePresetVolumes(tag);
                setBranch(tag);
              }}
            />
          )}
        </div>
      </Card>
      {/* General Settings Card */}
      <Card className="flex flex-col gap-4 p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-100">{t("generalSection.title")}</h2>
          <p className="mt-1 text-xs text-slate-400">{t("generalSection.nameHelp")}</p>
        </div>
        <div className="space-y-1.5 max-w-lg">
          <Label htmlFor={nameInputId}>
            {t("generalSection.nameLabel")}
            {" "}
            <span className="text-rose-400">*</span>
          </Label>
          <Input
            id={nameInputId}
            name="name"
            required
            placeholder={t("generalSection.namePlaceholder")}
          />
        </div>
      </Card>
      {/* Internet Access Section */}
      <Card className="flex flex-col gap-4 p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            {t("internetSection.title")}
            {" "}
            <span className="text-rose-400">*</span>
          </h2>
          <p className="mt-1 text-xs text-slate-400">{t("internetSection.description")}</p>
        </div>
        <InternetAccessChoice value={internetAccess} onChange={setInternetAccess} />
      </Card>
      {/* Port Mappings Section */}
      <PortMappingsRepeater
        isCard
        items={ports}
        onChange={setPorts}
        labels={labels.ports}
      />
      {/* Environment Variables Section */}
      <EnvironmentVariablesRepeater
        isCard
        items={envVars}
        onChange={setEnvVars}
        hasBuild={sourceType === "github"}
        labels={labels.env}
      />
      {/* Shared Variables Section */}
      <Card className="flex flex-col gap-4 p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-100">{t("sharedSection.title")}</h2>
          <p className="mt-1 text-xs text-slate-400">{t("sharedSection.description")}</p>
        </div>
        <SharedVariablesRepeater items={sharedVars} onChange={setSharedVars} source={sharedSource} />
      </Card>
      {/* Links Section */}
      <NewServiceLinks items={links} onChange={setLinks} options={linkOptions} />
      {/* Volume Mounts Section */}
      <VolumeMountsRepeater
        isCard
        items={volumes}
        onChange={setVolumes}
        labels={labels.volumes}
        options={volumeOptions}
      />
      {/* Form Action Buttons */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-800">
        <Button
          variant="ghost"
          size="sm"
          icon={<FontAwesomeIcon icon={faArrowLeft} className="size-3" />}
          render={<Link href="/services" />}
          nativeButton={false}
          className="text-slate-400"
        >
          {t("back")}
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="md"
          icon={<FontAwesomeIcon icon={faPlus} className="size-3" />}
        >
          {t("submit")}
        </Button>
      </div>
    </Form>
  );
};

export default NewServiceForm;
