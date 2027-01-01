"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import Button from "~/components/ui/button";
import Checkbox from "~/components/ui/checkbox";
import Input from "~/components/ui/input";
import Label from "~/components/ui/label";

type ManifestFormProps = {
  /** The domain, which the requests from GitHub need */
  publicOrigin: string,
  /** The login also works without the tunnel */
  localOrigin: string,
};

const ManifestForm = ({ publicOrigin, localOrigin }: ManifestFormProps) => {
  const t = useTranslations("InstallPage.manifest");
  const [appName, setAppName] = useState("Buttler");
  const [organization, setOrganization] = useState("");
  const [isPublic, setIsPublic] = useState(false);

  const manifest = {
    name: appName,
    url: publicOrigin,
    hook_attributes: {
      url: `${publicOrigin}/webhooks/github`,
    },
    redirect_url: `${publicOrigin}/auth/github-install`,
    setup_url: `${publicOrigin}/services/new`,
    setup_on_update: true,
    callback_urls: [publicOrigin, localOrigin].map(origin => `${origin}/auth/github`),
    default_permissions: {
      contents: "read",
      metadata: "read",
    },
    default_events: ["push"],
    public: isPublic,
  };

  const formAction = organization.trim()
    ? `https://github.com/organizations/${encodeURIComponent(organization.trim())}/settings/apps/new`
    : "https://github.com/settings/apps/new";

  return (
    <form
      action={formAction}
      method="post"
      className="space-y-4"
    >
      <input
        type="hidden"
        name="manifest"
        value={JSON.stringify(manifest)}
      />
      <div className="space-y-1.5">
        <Label htmlFor="appName">{t("appNameLabel")}</Label>
        <Input
          id="appName"
          name="appName"
          type="text"
          value={appName}
          onChange={e => setAppName(e.target.value)}
          placeholder="Buttler"
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="organization">{t("organizationLabel")}</Label>
        <Input
          id="organization"
          name="organization"
          type="text"
          value={organization}
          onChange={e => setOrganization(e.target.value)}
          placeholder={t("organizationPlaceholder")}
        />
        <p className="text-xs text-slate-500">
          {t("organizationHelp")}
        </p>
      </div>
      <Checkbox
        label={t("publicLabel")}
        description={t("publicHelp")}
        checked={isPublic}
        onChange={e => setIsPublic(e.target.checked)}
      />
      <Button type="submit" size="md" className="w-full">
        {t("submit")}
      </Button>
    </form>
  );
};

export default ManifestForm;
