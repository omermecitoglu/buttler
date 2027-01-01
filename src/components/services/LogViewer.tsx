"use client";

import { faArrowsRotate } from "@fortawesome/free-solid-svg-icons/faArrowsRotate";
import { faCheck } from "@fortawesome/free-solid-svg-icons/faCheck";
import { faCopy } from "@fortawesome/free-solid-svg-icons/faCopy";
import { faDownload } from "@fortawesome/free-solid-svg-icons/faDownload";
import { faEraser } from "@fortawesome/free-solid-svg-icons/faEraser";
import { faPause } from "@fortawesome/free-solid-svg-icons/faPause";
import { faPlay } from "@fortawesome/free-solid-svg-icons/faPlay";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState } from "react";
import Button from "~/components/ui/button";
import Card from "~/components/ui/card";
import Input from "~/components/ui/input";
import ContainerLogLine from "./ContainerLogLine";
import LogStreamStatusBadge from "./LogStreamStatusBadge";
import type { LogStreamStatus, NumberedLogLine } from "./useContainerLogs";

/** Distance to the bottom in pixels, which is still considered as the bottom */
const BOTTOM_THRESHOLD = 24;

function formatLines(lines: NumberedLogLine[]) {
  return lines.map(line => (line.timestamp ? `${line.timestamp} ${line.text}` : line.text)).join("\n");
}

export type LogViewerProps = {
  lines: NumberedLogLine[],
  status: LogStreamStatus,
  clear: () => void,
  reconnect: () => void,
  /** Without the extension */
  fileName: string,
  statusLabel: string,
  emptyMessage: string,
  errorMessage: string,
  /** Shown when the stream has ended normally */
  stoppedMessage?: string,
};

const LogViewer = ({
  lines,
  status,
  clear,
  reconnect,
  fileName,
  statusLabel,
  emptyMessage,
  errorMessage,
  stoppedMessage,
}: LogViewerProps) => {
  const t = useTranslations("ServicePage.logs");
  const [filter, setFilter] = useState("");
  const [autoScroll, setAutoScroll] = useState(true);
  const [copied, setCopied] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const lastScrollTop = useRef(0);

  const keyword = filter.trim().toLowerCase();
  const visibleLines = keyword ? lines.filter(line => line.text.toLowerCase().includes(keyword)) : lines;

  useLayoutEffect(() => {
    if (autoScroll && viewport.current) {
      viewport.current.scrollTop = viewport.current.scrollHeight;
    }
  }, [autoScroll, lines, keyword]);

  const handleScroll = () => {
    if (!viewport.current) return;
    const { scrollTop, scrollHeight, clientHeight } = viewport.current;
    const isScrolledUp = scrollTop < lastScrollTop.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight <= BOTTOM_THRESHOLD;
    lastScrollTop.current = scrollTop;
    if (isScrolledUp && !isAtBottom) setAutoScroll(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatLines(visibleLines));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleDownload = () => {
    const url = URL.createObjectURL(new Blob([formatLines(visibleLines)], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.log`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const isEnded = status === "stopped" || status === "failed";
  const message = lines.length > 0 ? t("noMatches") : status === "connecting" ? t("loading") : emptyMessage;

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LogStreamStatusBadge status={status} label={statusLabel} />
        <div className="flex flex-wrap gap-2">
          <Button
            size="xs"
            variant="outline"
            aria-pressed={autoScroll}
            onClick={() => setAutoScroll(current => !current)}
            icon={<FontAwesomeIcon icon={autoScroll ? faPause : faPlay} className="size-3 text-slate-400" />}
          >
            {autoScroll ? t("pauseScroll") : t("resumeScroll")}
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={visibleLines.length === 0}
            onClick={handleCopy}
            icon={<FontAwesomeIcon icon={copied ? faCheck : faCopy} className="size-3 text-slate-400" />}
          >
            {copied ? t("copied") : t("copy")}
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={visibleLines.length === 0}
            onClick={handleDownload}
            icon={<FontAwesomeIcon icon={faDownload} className="size-3 text-slate-400" />}
          >
            {t("download")}
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={lines.length === 0}
            onClick={clear}
            icon={<FontAwesomeIcon icon={faEraser} className="size-3 text-slate-400" />}
          >
            {t("clear")}
          </Button>
          {isEnded && (
            <Button
              size="xs"
              variant="secondary"
              onClick={reconnect}
              icon={<FontAwesomeIcon icon={faArrowsRotate} className="size-3 text-slate-400" />}
            >
              {t("reconnect")}
            </Button>
          )}
        </div>
      </div>
      <Input
        type="search"
        size="sm"
        value={filter}
        onChange={event => setFilter(event.target.value)}
        placeholder={t("filter")}
        aria-label={t("filter")}
      />
      {status === "failed" && <p className="text-sm text-rose-400">{errorMessage}</p>}
      {status === "stopped" && stoppedMessage && <p className="text-sm text-slate-400">{stoppedMessage}</p>}
      <div
        ref={viewport}
        role="log"
        aria-live="off"
        onScroll={handleScroll}
        className="h-[60dvh] overflow-y-auto rounded-xl border border-slate-800/80 bg-slate-950 py-3 font-mono text-xs leading-relaxed"
      >
        {visibleLines.length > 0
          ? visibleLines.map(line => <ContainerLogLine key={line.number} line={line} />)
          : <p className="py-16 text-center font-sans text-sm text-slate-500">{message}</p>}
      </div>
    </Card>
  );
};

export default LogViewer;
