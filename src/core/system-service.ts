import { homedir } from "node:os";
import path from "node:path";

// Used by the CLI, which installs Buttler as a systemd user service

export const SERVICE_NAME = "buttler";

/** "buttler start" waits up to 5 minutes for the server, the images may be pulled during the first start */
const START_TIMEOUT_SECONDS = 6 * 60;

export function getUnitPath() {
  const configDir = process.env.XDG_CONFIG_HOME || path.resolve(homedir(), ".config");
  return path.resolve(configDir, "systemd", "user", `${SERVICE_NAME}.service`);
}

/** systemd replaces specifiers like "%h" */
function escapeSpecifiers(value: string) {
  return value.replace(/%/g, "%%");
}

/** systemd splits the command line at spaces, unless the argument is quoted */
function quote(value: string) {
  return `"${escapeSpecifiers(value).replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}"`;
}

type UnitOptions = {
  nodePath: string,
  cliPath: string,
  pidPath: string,
  /** The PATH of a user service doesn't have the directories of the shell, e.g. the one of nvm */
  envPath: string,
  buttlerHome?: string,
};

export function createUnitFile({ nodePath, cliPath, pidPath, envPath, buttlerHome }: UnitOptions) {
  const environment = [
    `PATH=${[path.dirname(nodePath), envPath].join(path.delimiter)}`,
    ...(buttlerHome ? [`BUTTLER_HOME=${buttlerHome}`] : []),
  ];
  return [
    "[Unit]",
    "Description=Buttler",
    "",
    "[Service]",
    // "buttler start" exits after the detached server is ready, it writes the PID of the server
    "Type=forking",
    `PIDFile=${escapeSpecifiers(pidPath)}`,
    `ExecStart=${quote(nodePath)} ${quote(cliPath)} start`,
    ...environment.map(variable => `Environment=${quote(variable)}`),
    `TimeoutStartSec=${START_TIMEOUT_SECONDS}`,
    // Docker may not be ready at boot. "buttler stop" sends SIGTERM, which systemd doesn't count as a failure
    "Restart=on-failure",
    "RestartSec=10",
    "",
    "[Install]",
    "WantedBy=default.target",
    "",
  ].join("\n");
}
