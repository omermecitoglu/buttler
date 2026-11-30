import "server-only";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { type LogLine, toVisibleText } from "~/core/docker/logs";
import { getFilePath } from "~/core/storage";

/** The first line of every build, the log of the last build begins at its last occurrence */
export const BUILD_START_TEXT = "Build started";
const FAILURE_PREFIX = "Failed: ";

const LINE_PATTERN = /^\[(\d{4}-\d{2}-\d{2}T[\d:.]+Z)\] (.*)$/;
const START_LINE_PATTERN = new RegExp(`^\\[\\d{4}-\\d{2}-\\d{2}T[\\d:.]+Z\\] ${BUILD_START_TEXT}$`);
const START_NEEDLE = Buffer.from(`] ${BUILD_START_TEXT}\n`);
const NEWLINE = 0x0a;

const SEARCH_CHUNK_SIZE = 64 * 1024;
/** Longer than a start line, so that a line cut by a chunk is found in the next one */
const SEARCH_OVERLAP = 128;
/** Only the end of a larger build is sent at first, the browser keeps fewer lines anyway */
export const MAX_INITIAL_BYTES = 1024 * 1024;
const READ_CHUNK_SIZE = 64 * 1024;
const POLL_INTERVAL = 500;

export function getBuildLogPath(serviceId: string) {
  return getFilePath("logs/builds", `${serviceId}.log`);
}

export function openBuildLog(serviceId: string) {
  const logPath = getBuildLogPath(serviceId);
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  const stream = fs.createWriteStream(logPath, { flags: "a", mode: 0o600 });
  stream.on("error", error => {
    // eslint-disable-next-line no-console
    console.error(`Failed to write the build log of service ${serviceId}:`, error);
  });
  const line = (text: string) => void stream.write(`[${new Date().toISOString()}] ${text}\n`);
  line(BUILD_START_TEXT);
  return {
    write: (text: string) => void stream.write(text),
    line,
    /** Resolves when everything is written, so a reader that sees the build ended doesn't miss its end */
    close: () => new Promise<void>(resolve => {
      stream.end(() => resolve());
    }),
  };
}

async function getFileSize(handle: fs.promises.FileHandle) {
  return (await handle.stat()).size;
}

async function readRange(handle: fs.promises.FileHandle, start: number, end: number) {
  const buffer = Buffer.alloc(end - start);
  const { bytesRead } = await handle.read(buffer, 0, buffer.length, start);
  return buffer.subarray(0, bytesRead);
}

/** Returns the byte offset where the last build begins, searching from the end of the file */
export async function findLastBuildStart(handle: fs.promises.FileHandle, size: number): Promise<number> {
  for (let end = size; end > 0; end -= SEARCH_CHUNK_SIZE) {
    const start = Math.max(0, end - SEARCH_CHUNK_SIZE);
    const chunk = await readRange(handle, start, Math.min(size, end + SEARCH_OVERLAP));
    let index = chunk.lastIndexOf(START_NEEDLE);
    while (index >= 0) {
      const lineStart = chunk.lastIndexOf(NEWLINE, index) + 1;
      const line = chunk.subarray(lineStart, index + START_NEEDLE.length - 1).toString("utf-8");
      // When the beginning of the line is in the previous chunk, it's found there
      if ((lineStart > 0 || start === 0) && START_LINE_PATTERN.test(line)) return start + lineStart;
      // A negative offset would search from the end
      index = index > 0 ? chunk.lastIndexOf(START_NEEDLE, index - 1) : -1;
    }
  }
  return 0;
}

/** Skips the bytes until the beginning of the next line */
async function findNextLineStart(handle: fs.promises.FileHandle, offset: number, size: number) {
  for (let start = offset; start < size; start += READ_CHUNK_SIZE) {
    const chunk = await readRange(handle, start, Math.min(size, start + READ_CHUNK_SIZE));
    const index = chunk.indexOf(NEWLINE);
    if (index >= 0) return start + index + 1;
  }
  return size;
}

export function parseBuildLogLine(rawLine: string): LogLine {
  const match = LINE_PATTERN.exec(rawLine);
  const text = toVisibleText(match ? match[2] : rawLine);
  return {
    stream: text.startsWith(FAILURE_PREFIX) ? "stderr" : "stdout",
    timestamp: match ? match[1] : null,
    text,
  };
}

export type BuildLogBatch = {
  lines: LogLine[],
  /** The byte offset after the last line, a reader continues from there */
  offset: number,
  /** The first line begins a newer build, the lines before it belong to another one */
  isNewBuild: boolean,
};

export type ReadBuildLogOptions = {
  /** The byte offset to continue from, otherwise it begins with the last build */
  offset?: number | null,
  isBuilding: () => boolean,
  signal: AbortSignal,
};

async function openFile(filePath: string) {
  try {
    return await fs.promises.open(filePath, "r");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function getStartOffset(handle: fs.promises.FileHandle, offset: number | null | undefined) {
  const size = await getFileSize(handle);
  // A larger offset belongs to a deleted log
  if (offset !== null && offset !== undefined && offset <= size) return offset;
  const buildStart = await findLastBuildStart(handle, size);
  if (size - buildStart <= MAX_INITIAL_BYTES) return buildStart;
  return findNextLineStart(handle, size - MAX_INITIAL_BYTES, size);
}

/**
 * Follows the build log of a service until it's not being built anymore or the signal is aborted.
 * Batches are never empty, and a batch only begins a new build with its first line.
 */
export async function * readBuildLog(
  serviceId: string,
  { offset: initialOffset, isBuilding, signal }: ReadBuildLogOptions,
): AsyncGenerator<BuildLogBatch, void> {
  const filePath = getBuildLogPath(serviceId);
  let handle: fs.promises.FileHandle | null = null;
  let offset: number | null = null;
  let pending = Buffer.alloc(0);
  /** A continued log already has lines in the browser */
  let hasLines = initialOffset !== null && initialOffset !== undefined;

  function * split(rawLines: string[], endOffset: number): Generator<BuildLogBatch> {
    let lines: LogLine[] = [];
    let isNewBuild = false;
    for (const rawLine of rawLines) {
      if (START_LINE_PATTERN.test(rawLine) && hasLines) {
        if (lines.length > 0) yield { lines, offset: endOffset, isNewBuild };
        lines = [];
        isNewBuild = true;
      }
      hasLines = true;
      lines.push(parseBuildLogLine(rawLine));
    }
    if (lines.length > 0) yield { lines, offset: endOffset, isNewBuild };
  }

  try {
    while (!signal.aborted) {
      // Checked before reading, so that everything of a finished build is read
      const isDone = !isBuilding();
      handle ??= await openFile(filePath);
      if (handle) {
        offset ??= await getStartOffset(handle, initialOffset);
        const size = await getFileSize(handle);
        while (offset < size) {
          const chunk = await readRange(handle, offset, Math.min(size, offset + READ_CHUNK_SIZE));
          if (chunk.length === 0) break;
          offset += chunk.length;
          const buffer = Buffer.concat([pending, chunk]);
          const end = buffer.lastIndexOf(NEWLINE);
          if (end < 0) {
            pending = buffer;
            continue;
          }
          pending = buffer.subarray(end + 1);
          // A partial line is not included in the offset, a reconnection reads it again
          yield * split(buffer.subarray(0, end).toString("utf-8").split("\n"), offset - pending.length);
        }
      }
      if (isDone) break;
      await sleep(POLL_INTERVAL, undefined, { signal }).catch(() => undefined);
    }
    if (signal.aborted) return;
    if (pending.length > 0 && offset !== null) yield * split([pending.toString("utf-8")], offset);
  } finally {
    await handle?.close();
  }
}
