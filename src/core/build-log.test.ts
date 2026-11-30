import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BUILD_START_TEXT,
  type BuildLogBatch,
  MAX_INITIAL_BYTES,
  findLastBuildStart,
  getBuildLogPath,
  openBuildLog,
  parseBuildLogLine,
  readBuildLog,
} from "./build-log";

vi.mock("server-only", () => ({}));

const start = (time: string) => `[2026-11-30T${time}.000Z] ${BUILD_START_TEXT}\n`;

async function collect(generator: AsyncGenerator<BuildLogBatch>) {
  const batches: BuildLogBatch[] = [];
  for await (const batch of generator) batches.push(batch);
  return batches;
}

const texts = (batches: BuildLogBatch[]) => batches.flatMap(batch => batch.lines.map(line => line.text));

describe("build log", () => {
  let home: string;

  beforeEach(async () => {
    home = await fs.mkdtemp(path.join(os.tmpdir(), "buttler-build-log-"));
    vi.stubEnv("BUTTLER_HOME", home);
    await fs.mkdir(path.dirname(getBuildLogPath("srv")), { recursive: true });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await fs.rm(home, { recursive: true, force: true });
  });

  const writeLog = (content: string) => fs.writeFile(getBuildLogPath("srv"), content);

  it("should begin every build with a start line", async () => {
    const log = openBuildLog("srv");
    log.line("Cloning");
    await log.close();
    const content = await fs.readFile(getBuildLogPath("srv"), "utf-8");
    expect(content).toMatch(new RegExp(`^\\[\\d{4}-.+Z\\] ${BUILD_START_TEXT}\\n\\[.+Z\\] Cloning\\n$`));
  });

  it("should parse the timestamps and the failures", () => {
    expect(parseBuildLogLine("[2026-11-30T10:00:00.000Z] Failed: boom")).toEqual({
      stream: "stderr",
      timestamp: "2026-11-30T10:00:00.000Z",
      text: "Failed: boom",
    });
    expect(parseBuildLogLine("#5 [2/3] RUN npm ci\r#5 done\u001b[0m")).toEqual({
      stream: "stdout",
      timestamp: null,
      text: "#5 done",
    });
  });

  it("should find the beginning of the last build, also across chunks", async () => {
    const filler = "#1 output\n".repeat(20_000);
    const content = `${start("10:00:00")}${filler}${start("11:00:00")}${filler}`;
    await writeLog(content);
    const handle = await fs.open(getBuildLogPath("srv"), "r");
    try {
      expect(await findLastBuildStart(handle, content.length)).toBe(content.lastIndexOf("[2026-11-30T11"));
    } finally {
      await handle.close();
    }
  });

  it("should ignore the build output that looks like a start line", async () => {
    await writeLog(`${start("10:00:00")}#1 [x] ${BUILD_START_TEXT}\n`);
    const handle = await fs.open(getBuildLogPath("srv"), "r");
    try {
      expect(await findLastBuildStart(handle, 1000)).toBe(0);
    } finally {
      await handle.close();
    }
  });

  it("should read the last build until it's not being built", async () => {
    await writeLog(`${start("10:00:00")}old\n${start("11:00:00")}new\nunfinished`);
    const batches = await collect(readBuildLog("srv", { isBuilding: () => false, signal: new AbortController().signal }));
    expect(texts(batches)).toEqual([BUILD_START_TEXT, "new", "unfinished"]);
    expect(batches[0].isNewBuild).toBe(false);
  });

  it("should end without lines when there is no log", async () => {
    await fs.rm(getBuildLogPath("srv"), { force: true });
    const batches = await collect(readBuildLog("srv", { isBuilding: () => false, signal: new AbortController().signal }));
    expect(batches).toEqual([]);
  });

  it("should only send the end of a large build", async () => {
    const line = "#1 output\n";
    await writeLog(start("10:00:00") + line.repeat((MAX_INITIAL_BYTES / line.length) + 10));
    const batches = await collect(readBuildLog("srv", { isBuilding: () => false, signal: new AbortController().signal }));
    const lines = texts(batches);
    expect(lines.length).toBeLessThanOrEqual(MAX_INITIAL_BYTES / line.length);
    expect(new Set(lines)).toEqual(new Set(["#1 output"]));
  });

  it("should continue from an offset and mark the new builds", async () => {
    const first = `${start("10:00:00")}first\n`;
    await writeLog(`${first}${start("11:00:00")}second\n`);
    const batches = await collect(readBuildLog("srv", {
      offset: first.length,
      isBuilding: () => false,
      signal: new AbortController().signal,
    }));
    expect(batches).toHaveLength(1);
    expect(batches[0]).toMatchObject({ isNewBuild: true, offset: (first.length * 2) + 1 });
    expect(texts(batches)).toEqual([BUILD_START_TEXT, "second"]);
  });

  it("should follow the log while it's being built", async () => {
    await writeLog(`${start("10:00:00")}one\n`);
    let isBuilding = true;
    const controller = new AbortController();
    const generator = readBuildLog("srv", { isBuilding: () => isBuilding, signal: controller.signal });
    expect(texts([(await generator.next()).value as BuildLogBatch])).toEqual([BUILD_START_TEXT, "one"]);
    await fs.appendFile(getBuildLogPath("srv"), "two\n");
    isBuilding = false;
    const next = await generator.next();
    expect(texts([next.value as BuildLogBatch])).toEqual(["two"]);
    expect((await generator.next()).done).toBe(true);
  });

  it("should split the batches at the beginning of a new build", async () => {
    await writeLog(`${start("10:00:00")}one\n`);
    let isBuilding = true;
    const generator = readBuildLog("srv", { isBuilding: () => isBuilding, signal: new AbortController().signal });
    await generator.next();
    await fs.appendFile(getBuildLogPath("srv"), `two\n${start("11:00:00")}three\n`);
    isBuilding = false;
    const batches = await collect(generator);
    expect(batches.map(batch => batch.isNewBuild)).toEqual([false, true]);
    expect(texts(batches)).toEqual(["two", BUILD_START_TEXT, "three"]);
  });

  it("should stop when the signal is aborted", async () => {
    await writeLog(start("10:00:00"));
    const controller = new AbortController();
    const generator = readBuildLog("srv", { isBuilding: () => true, signal: controller.signal });
    await generator.next();
    const next = generator.next();
    controller.abort();
    expect((await next).done).toBe(true);
  });
});
