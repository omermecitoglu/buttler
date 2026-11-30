import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type BuildLogBatch, readBuildLog } from "~/core/build-log";
import { getSingleService } from "~/data/services";
import { GET } from "./route";
import type { NextRequest } from "next/server";

vi.mock("~/core/auth", () => ({ requireUser: vi.fn() }));
vi.mock("~/data/services", () => ({ getSingleService: vi.fn() }));
vi.mock("~/core/docker/status", () => ({ isServiceBuilding: vi.fn() }));
vi.mock("~/core/build-log", () => ({ readBuildLog: vi.fn() }));

const batch: BuildLogBatch = {
  lines: [{ stream: "stdout", timestamp: "2026-11-30T10:00:00.000Z", text: "Build started" }],
  offset: 42,
  isNewBuild: true,
};

function request(query = "", headers: Record<string, string> = {}) {
  const url = new URL(`http://localhost/api/services/service-id/builds/log/stream${query}`);
  return Object.assign(new Request(url, { headers }), { nextUrl: url }) as unknown as NextRequest;
}

type Service = Awaited<ReturnType<typeof getSingleService>>;

const context = { params: Promise.resolve({ id: "service-id" }) };

describe("GET /api/services/[id]/builds/log/stream", () => {
  beforeEach(() => {
    vi.mocked(getSingleService).mockResolvedValue({ id: "service-id", type: "github" } as Service);
    vi.mocked(readBuildLog).mockImplementation(async function * () {
      yield await Promise.resolve(batch);
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("should return 404 when the service doesn't exist or isn't built", async () => {
    vi.mocked(getSingleService).mockResolvedValue(null);
    expect((await GET(request(), context)).status).toBe(404);
    vi.mocked(getSingleService).mockResolvedValue({ id: "service-id", type: "dockerhub" } as Service);
    expect((await GET(request(), context)).status).toBe(404);
  });

  it("should stream the lines and the end of the build", async () => {
    const response = await GET(request(), context);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(response.headers.get("x-accel-buffering")).toBe("no");
    const content = await response.text();
    expect(content).toContain(`id: 42\ndata: ${JSON.stringify({ lines: batch.lines, isNewBuild: true })}\n\n`);
    expect(content).toContain("event: end\ndata: {}\n\n");
  });

  it("should report failures", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    // eslint-disable-next-line require-yield
    vi.mocked(readBuildLog).mockImplementation(async function * () {
      await Promise.reject(new Error("EACCES"));
    });
    const response = await GET(request(), context);
    await expect(response.text()).resolves.toContain("event: failure\n");
  });

  it("should continue from the last event of the browser and ignore invalid offsets", async () => {
    await GET(request("?offset=10", { "last-event-id": "20" }), context);
    expect(vi.mocked(readBuildLog).mock.lastCall?.[1]).toMatchObject({ offset: 20 });
    await GET(request("?offset=10"), context);
    expect(vi.mocked(readBuildLog).mock.lastCall?.[1]).toMatchObject({ offset: 10 });
    await GET(request("?offset=-1"), context);
    expect(vi.mocked(readBuildLog).mock.lastCall?.[1]).toMatchObject({ offset: null });
  });

  it("should stop reading when the browser disconnects", async () => {
    const response = await GET(request(), context);
    await response.body?.cancel();
    expect(vi.mocked(readBuildLog).mock.lastCall?.[1].signal.aborted).toBe(true);
  });
});
