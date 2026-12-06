import { describe, expect, it } from "vitest";
import { generatePassword, getImagePreset, presetImages } from "./image-presets";
import { type SharedVariableSource, getTemplateReferences, resolveTemplate } from "./shared-variables";

describe("getImagePreset", () => {
  it.each([
    ["postgres", "postgres"],
    ["postgres:16", "postgres"],
    ["postgres:alpine", "postgres"],
    ["library/postgres:16", "postgres"],
    ["docker.io/library/mysql:8", "mysql"],
    ["mariadb@sha256:abc", "mariadb"],
    [" Redis ", "redis"],
    ["mongo:7", "mongo"],
    ["devlikeapro/waha", "devlikeapro/waha"],
    ["docker.io/devlikeapro/waha:latest", "devlikeapro/waha"],
  ])("matches %s", (image, expected) => {
    expect(getImagePreset(image)?.image).toBe(expected);
  });

  it.each([
    "",
    "bitnami/postgresql",
    "bitnami/postgres",
    "postgresql",
    "ghcr.io/library/postgres",
    "nginx",
    "waha",
    "devlikeapro/waha-plus",
    "ghcr.io/devlikeapro/waha",
  ])("does not match %s", image => {
    expect(getImagePreset(image)).toBeNull();
  });

  it.each(presetImages)("only refers to its own variables in %s", image => {
    const preset = getImagePreset(image)!;
    const keys = preset.variables.map(({ key }) => key);
    const source: SharedVariableSource = {
      host: "db",
      variables: preset.variables.map(({ key, value }) => ({
        key,
        value: value ?? "secret",
        scope: "runtime",
        isSecret: false,
      })),
    };
    for (const { template } of preset.sharedVariables) {
      for (const { name } of getTemplateReferences(template)) expect(keys).toContain(name);
      expect(resolveTemplate(template, source).unset).toEqual([]);
    }
  });

  it.each([
    ["postgres", undefined, "/var/lib/postgresql"],
    ["postgres:latest", undefined, "/var/lib/postgresql"],
    ["postgres:alpine", undefined, "/var/lib/postgresql"],
    ["postgres:18", undefined, "/var/lib/postgresql"],
    ["postgres:18.1-alpine", undefined, "/var/lib/postgresql"],
    ["postgres:16", undefined, "/var/lib/postgresql/data"],
    ["postgres:17.2", undefined, "/var/lib/postgresql/data"],
    ["postgres:17-alpine", undefined, "/var/lib/postgresql/data"],
    ["postgres:16.4-bookworm", undefined, "/var/lib/postgresql/data"],
    ["postgres", "16", "/var/lib/postgresql/data"],
    ["postgres", "18-alpine", "/var/lib/postgresql"],
    ["postgres", "latest", "/var/lib/postgresql"],
    ["mysql", undefined, "/var/lib/mysql"],
    ["mariadb", undefined, "/var/lib/mysql"],
    ["mongo", undefined, "/data/db"],
    ["redis", undefined, "/data"],
    ["devlikeapro/waha", undefined, "/app/.sessions"],
  ])("suggests data volume for %s (tag: %s)", (image, tag, containerPath) => {
    const preset = getImagePreset(image, tag)!;
    expect(preset.volumes).toHaveLength(1);
    expect(preset.volumes?.[0].containerPath).toBe(containerPath);
  });
});

describe("generatePassword", () => {
  it("generates letters and digits", () => {
    expect(generatePassword()).toMatch(/^[A-Za-z0-9]{32}$/);
    expect(generatePassword(8)).toHaveLength(8);
  });

  it("generates a new one every time", () => {
    expect(generatePassword()).not.toBe(generatePassword());
  });
});
