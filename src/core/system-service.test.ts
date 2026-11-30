import { afterEach, describe, expect, it, vi } from "vitest";
import { createUnitFile, getUnitPath } from "./system-service";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getUnitPath", () => {
  it("should be in the user directory of systemd", () => {
    vi.stubEnv("XDG_CONFIG_HOME", "/home/user/.config");
    expect(getUnitPath()).toBe("/home/user/.config/systemd/user/buttler.service");
  });
});

describe("createUnitFile", () => {
  const options = {
    nodePath: "/home/user/.nvm/versions/node/v24.0.0/bin/node",
    cliPath: "/home/user/my apps/buttler/bin/cli.js",
    pidPath: "/home/user/.buttler/PID",
    envPath: "/usr/local/bin:/usr/bin",
  };

  it("should track the server that \"buttler start\" starts", () => {
    const unit = createUnitFile(options);
    expect(unit).toContain("Type=forking\n");
    expect(unit).toContain("PIDFile=/home/user/.buttler/PID\n");
    const node = "\"/home/user/.nvm/versions/node/v24.0.0/bin/node\"";
    expect(unit).toContain(`ExecStart=${node} "/home/user/my apps/buttler/bin/cli.js" start\n`);
    expect(unit).toContain("WantedBy=default.target\n");
  });

  it("should find the node that installed it", () => {
    const unit = createUnitFile(options);
    expect(unit).toContain("Environment=\"PATH=/home/user/.nvm/versions/node/v24.0.0/bin:/usr/local/bin:/usr/bin\"\n");
    expect(unit).not.toContain("BUTTLER_HOME");
  });

  it("should keep a custom home directory", () => {
    const unit = createUnitFile({ ...options, buttlerHome: "/srv/buttler" });
    expect(unit).toContain("Environment=\"BUTTLER_HOME=/srv/buttler\"\n");
  });

  it("should escape quotes", () => {
    const unit = createUnitFile({ ...options, cliPath: "/a \"b\"/cli.js" });
    expect(unit).toContain(" \"/a \\\"b\\\"/cli.js\" start\n");
  });

  it("should escape specifiers", () => {
    const unit = createUnitFile({ ...options, cliPath: "/100%/cli.js", pidPath: "/100%/PID" });
    expect(unit).toContain(" \"/100%%/cli.js\" start\n");
    expect(unit).toContain("PIDFile=/100%%/PID\n");
  });
});
