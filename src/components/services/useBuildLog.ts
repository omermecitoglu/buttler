import { useEffect, useRef, useState } from "react";
import type { LogLine } from "~/core/docker/logs";
import type { LogStreamStatus, NumberedLogLine } from "./useContainerLogs";

type BuildLogEvent = {
  lines: LogLine[],
  isNewBuild: boolean,
};

/** BuildKit is verbose, older lines are dropped from the browser, not from the file */
const MAX_LINES = 5000;

export default function useBuildLog(serviceId: string, isBuilding: boolean) {
  const [lines, setLines] = useState<NumberedLogLine[]>([]);
  const [status, setStatus] = useState<LogStreamStatus>("connecting");
  const [version, setVersion] = useState(0);
  const lastOffset = useRef<string | null>(null);
  const lastNumber = useRef(0);

  // A reconnection continues from the last line, and the server marks where a newer build begins
  useEffect(() => {
    const query = lastOffset.current ? `?offset=${encodeURIComponent(lastOffset.current)}` : "";
    const source = new EventSource(`/api/services/${encodeURIComponent(serviceId)}/builds/log/stream${query}`);

    source.onopen = () => setStatus("live");

    source.onmessage = (event: MessageEvent<string>) => {
      const { lines: batch, isNewBuild } = JSON.parse(event.data) as BuildLogEvent;
      if (isNewBuild) lastNumber.current = 0;
      const numbered = batch.map(line => ({ ...line, number: ++lastNumber.current }));
      lastOffset.current = event.lastEventId || lastOffset.current;
      setLines(current => (isNewBuild ? numbered : [...current, ...numbered]).slice(-MAX_LINES));
    };

    source.addEventListener("end", () => {
      source.close();
      setStatus("stopped");
    });

    source.addEventListener("failure", () => {
      source.close();
      setStatus("failed");
    });

    source.onerror = () => {
      setStatus(source.readyState === EventSource.CLOSED ? "failed" : "reconnecting");
    };

    return () => source.close();
  }, [serviceId, isBuilding, version]);

  return {
    lines,
    status,
    clear: () => setLines([]),
    reconnect: () => {
      setStatus("connecting");
      setVersion(current => current + 1);
    },
  };
}
