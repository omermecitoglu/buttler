import { requireUser } from "~/core/auth";
import { readBuildLog } from "~/core/build-log";
import { isServiceBuilding } from "~/core/docker/status";
import { getSingleService } from "~/data/services";
import type { NextRequest } from "next/server";

/** Reverse proxies close the connections that are silent for a while (60 seconds for nginx) */
const KEEP_ALIVE_INTERVAL = 20_000;

function parseOffset(value: string | null) {
  if (!value || !(/^\d+$/).test(value)) return null;
  const offset = Number(value);
  return Number.isSafeInteger(offset) ? offset : null;
}

export async function GET(request: NextRequest, { params }: RouteContext<"/api/services/[id]/builds/log/stream">) {
  // The proxy doesn't cover the API routes
  await requireUser();

  const { id } = await params;
  const service = await getSingleService(id);
  if (service?.type !== "github") return Response.json({ error: "Service not found" }, { status: 404 });

  const cancellation = new AbortController();
  const signal = AbortSignal.any([request.signal, cancellation.signal]);
  const batches = readBuildLog(id, {
    // The header is sent by browsers while reconnecting
    offset: parseOffset(request.headers.get("last-event-id") ?? request.nextUrl.searchParams.get("offset")),
    isBuilding: () => isServiceBuilding(id),
    signal,
  });

  const encoder = new TextEncoder();
  let keepAlive: NodeJS.Timeout | undefined;

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      // Sends the headers even if there are no lines yet
      controller.enqueue(encoder.encode(": connected\n\n"));
      keepAlive = setInterval(() => {
        controller.enqueue(encoder.encode(": keep-alive\n\n"));
      }, KEEP_ALIVE_INTERVAL);
    },
    async pull(controller) {
      let finalEvent: string;
      try {
        const { done, value: batch } = await batches.next();
        if (cancellation.signal.aborted) return;
        if (!done) {
          const data = JSON.stringify({ lines: batch.lines, isNewBuild: batch.isNewBuild });
          controller.enqueue(encoder.encode(`id: ${batch.offset}\ndata: ${data}\n\n`));
          return;
        }
        finalEvent = "event: end\ndata: {}\n\n";
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to read the build log:", error);
        finalEvent = "event: failure\ndata: {}\n\n";
      }
      clearInterval(keepAlive);
      if (cancellation.signal.aborted) return;
      controller.enqueue(encoder.encode(finalEvent));
      controller.close();
    },
    cancel() {
      clearInterval(keepAlive);
      cancellation.abort();
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      // Prevents nginx from buffering the stream
      "X-Accel-Buffering": "no",
    },
  });
}
