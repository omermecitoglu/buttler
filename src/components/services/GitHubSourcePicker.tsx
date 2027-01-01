"use client";
import { faGithub } from "@fortawesome/free-brands-svg-icons/faGithub";
import { faArrowUpRightFromSquare } from "@fortawesome/free-solid-svg-icons/faArrowUpRightFromSquare";
import { faArrowsRotate } from "@fortawesome/free-solid-svg-icons/faArrowsRotate";
import { faCodeBranch } from "@fortawesome/free-solid-svg-icons/faCodeBranch";
import { faSpinner } from "@fortawesome/free-solid-svg-icons/faSpinner";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import Alert from "~/components/ui/alert";
import Button from "~/components/ui/button";
import Label from "~/components/ui/label";
import { navLinkClass } from "~/components/ui/linkStyles";
import Select from "~/components/ui/select";

export type GitHubRepoItem = {
  id: number,
  name: string,
  fullName: string,
  defaultBranch: string,
  private: boolean,
  owner: string,
};

export type GitHubSourcePickerProps = {
  selectedRepo?: string,
  selectedBranch?: string,
  onSelectRepo?: (repoFullName: string, defaultBranch: string) => void,
  onSelectBranch?: (branch: string) => void,
  disabled?: boolean,
  className?: string,
};

type LoadErrorProps = {
  message: string,
  retryLabel: string,
  onRetry: () => void,
};

const LoadError = ({ message, retryLabel, onRetry }: LoadErrorProps) => (
  <Alert type="error" className="flex items-center justify-between gap-4">
    <span>{message}</span>
    <Button
      type="button"
      size="xs"
      variant="ghost"
      onClick={onRetry}
      icon={<FontAwesomeIcon icon={faArrowsRotate} className="size-3.5" />}
      aria-label={retryLabel}
      className="shrink-0 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
    />
  </Alert>
);

const GitHubSourcePicker = ({
  selectedRepo: controlledRepo,
  selectedBranch: controlledBranch,
  onSelectRepo,
  onSelectBranch,
  disabled = false,
  className,
}: GitHubSourcePickerProps) => {
  const t = useTranslations("NewServicePage.githubSource");

  const [repositories, setRepositories] = useState<GitHubRepoItem[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [currentRepo, setCurrentRepo] = useState<string>(controlledRepo ?? "");
  const [currentBranch, setCurrentBranch] = useState<string>(controlledBranch ?? "");
  const [isLoadingRepos, setIsLoadingRepos] = useState<boolean>(true);
  const [isLoadingBranches, setIsLoadingBranches] = useState<boolean>(false);
  const [hasFailed, setHasFailed] = useState<boolean>(false);
  const [haveBranchesFailed, setHaveBranchesFailed] = useState<boolean>(false);
  // Loads the branches again when it changes
  const [branchesAttempt, setBranchesAttempt] = useState<number>(0);
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [installationUrl, setInstallationUrl] = useState<string | null>(null);
  const [manageUrl, setManageUrl] = useState<string | null>(null);

  const loadRepositories = useCallback(async () => {
    setIsLoadingRepos(true);
    setHasFailed(false);
    try {
      const response = await fetch("/api/sources/github/repos");
      if (!response.ok) {
        throw new Error("Failed to load repositories.");
      }
      const data = await response.json();
      setIsConnected(data.isConnected ?? true);
      setInstallationUrl(data.installationUrl ?? null);
      setManageUrl(data.manageUrl ?? null);
      setRepositories(data.repositories || []);
    } catch {
      setHasFailed(true);
    } finally {
      setIsLoadingRepos(false);
    }
  }, []);

  // Fetch repositories on mount. GitHub redirects back here with
  // installation_id/setup_action after an install or access update; the
  // repositories are already fresh, so just strip the params from the URL.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("installation_id")) {
      url.searchParams.delete("installation_id");
      url.searchParams.delete("setup_action");
      window.history.replaceState(window.history.state, "", url);
    }
    void loadRepositories();
  }, [loadRepositories]);

  // Update currentRepo when controlled prop changes
  useEffect(() => {
    if (controlledRepo !== undefined) {
      setCurrentRepo(controlledRepo);
    }
  }, [controlledRepo]);

  // Update currentBranch when controlled prop changes
  useEffect(() => {
    if (controlledBranch !== undefined) {
      setCurrentBranch(controlledBranch);
    }
  }, [controlledBranch]);

  // Fetch branches whenever currentRepo changes
  useEffect(() => {
    if (!currentRepo) {
      setBranches([]);
      setCurrentBranch("");
      return;
    }

    let isCancelled = false;
    async function loadBranches() {
      setIsLoadingBranches(true);
      setHaveBranchesFailed(false);
      try {
        const response = await fetch(`/api/sources/github/branches?repo=${encodeURIComponent(currentRepo)}`);
        if (!response.ok) {
          throw new Error("Failed to load branches.");
        }
        const data = await response.json();
        if (!isCancelled) {
          const branchList: string[] = data.branches || [];
          setBranches(branchList);

          // Find default branch from repo if not already set
          const repoMeta = repositories.find(r => r.fullName === currentRepo);
          const defaultBranch = repoMeta?.defaultBranch || branchList[0] || "main";

          if (!currentBranch || !branchList.includes(currentBranch)) {
            setCurrentBranch(defaultBranch);
            onSelectBranch?.(defaultBranch);
          }
        }
      } catch {
        if (!isCancelled) {
          setBranches([]);
          setHaveBranchesFailed(true);
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingBranches(false);
        }
      }
    }

    loadBranches();
    return () => {
      isCancelled = true;
    };
  }, [currentRepo, repositories, branchesAttempt]);

  const handleRepoChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextRepo = e.target.value;
    setCurrentRepo(nextRepo);
    const repoMeta = repositories.find(r => r.fullName === nextRepo);
    const defaultBranch = repoMeta?.defaultBranch || "main";
    onSelectRepo?.(nextRepo, defaultBranch);
  };

  const handleBranchChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextBranch = e.target.value;
    setCurrentBranch(nextBranch);
    onSelectBranch?.(nextBranch);
  };

  return (
    <div className={cn("space-y-4", className)}>
      <input type="hidden" name="repository" value={currentRepo} />
      <input type="hidden" name="branch" value={currentBranch} />
      {/* Repository Selection */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="github-repo-select" className="flex items-center gap-1.5">
            <FontAwesomeIcon icon={faGithub} className="text-slate-400" />
            {t("repoLabel")}
          </Label>
          {isLoadingRepos && (
            <span className="flex items-center gap-1 text-xs text-slate-400">
              <FontAwesomeIcon icon={faSpinner} spinPulse />
              {t("loadingRepos")}
            </span>
          )}
        </div>
        {hasFailed ? (
          <LoadError
            message={t("loadReposFailed")}
            retryLabel={t("notConnected.refreshButton")}
            onRetry={loadRepositories}
          />
        ) : !isConnected ? (
          <Alert type="warning" className="space-y-3">
            <div className="space-y-1">
              <p className="font-semibold">{t("notConnected.title")}</p>
              <p className="text-xs leading-relaxed">{t("notConnected.description")}</p>
            </div>
            <div className="flex items-center gap-2">
              {installationUrl && (
                <Button
                  size="sm"
                  variant="primary"
                  icon={<FontAwesomeIcon icon={faArrowUpRightFromSquare} className="size-3" />}
                  // The content comes from the button
                  // eslint-disable-next-line jsx-a11y/anchor-has-content
                  render={<a href={installationUrl} />}
                  nativeButton={false}
                >
                  {t("notConnected.installButton")}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={loadRepositories}
                pending={isLoadingRepos}
                icon={<FontAwesomeIcon icon={faArrowsRotate} className="size-3" />}
              >
                {t("notConnected.refreshButton")}
              </Button>
            </div>
          </Alert>
        ) : (
          <>
            <Select
              id="github-repo-select"
              value={currentRepo}
              onChange={handleRepoChange}
              disabled={disabled || isLoadingRepos || repositories.length === 0}
            >
              <option value="" disabled>
                {isLoadingRepos
                  ? t("loadingReposPlaceholder")
                  : repositories.length === 0
                    ? t("noRepos")
                    : t("selectRepo")}
              </option>
              {repositories.map(repo => (
                <option key={repo.id} value={repo.fullName}>
                  {repo.fullName}
                  {" "}
                  {repo.private ? `(${t("privateBadge")})` : ""}
                </option>
              ))}
            </Select>
            {manageUrl && (
              <div className="flex items-center justify-end pt-1">
                <a
                  href={manageUrl}
                  className={navLinkClass}
                >
                  <span>{t("manageAccess")}</span>
                  <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="size-2.5" />
                </a>
              </div>
            )}
          </>
        )}
      </div>
      {/* Branch Selection (Shown when repository is selected) */}
      {currentRepo && isConnected && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="github-branch-select" className="flex items-center gap-1.5">
              <FontAwesomeIcon icon={faCodeBranch} className="text-slate-400" />
              {t("branchLabel")}
            </Label>
            {isLoadingBranches && (
              <span className="flex items-center gap-1 text-xs text-slate-400">
                <FontAwesomeIcon icon={faSpinner} spinPulse />
                {t("loadingBranches")}
              </span>
            )}
          </div>
          {haveBranchesFailed ? (
            <LoadError
              message={t("loadBranchesFailed", { branch: currentBranch })}
              retryLabel={t("notConnected.refreshButton")}
              onRetry={() => setBranchesAttempt(attempt => attempt + 1)}
            />
          ) : (
            <Select
              id="github-branch-select"
              value={currentBranch}
              onChange={handleBranchChange}
              disabled={disabled || isLoadingBranches || branches.length === 0}
            >
              <option value="" disabled>
                {isLoadingBranches ? t("loadingBranches") : t("selectBranch")}
              </option>
              {branches.map(branch => (
                <option key={branch} value={branch}>
                  {branch}
                </option>
              ))}
            </Select>
          )}
        </div>
      )}
    </div>
  );
};

export default GitHubSourcePicker;
