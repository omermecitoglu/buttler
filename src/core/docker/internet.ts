import { docker } from "~/core/docker";
import { createQueue } from "~/core/queue";
import { FORBIDDEN, NOT_FOUND, ignoreStatus } from "./errors";
import { BUTTLER_NETWORK_LABEL, BUTTLER_SERVICE_LABEL } from "./labels";
import { createButtlerNetwork } from "./networks";

const INTERNET_NETWORK = "internet";
const ISOLATED_NETWORK = "isolated";
const PUBLISHED_NETWORK = "published";

const SERVICE_NETWORK_KINDS = [INTERNET_NETWORK, ISOLATED_NETWORK, PUBLISHED_NETWORK] as const;

type ServiceNetworkKind = typeof SERVICE_NETWORK_KINDS[number];

/** Two deploys of the same service must not create two networks */
const enqueue = createQueue("internet-queue");

/** Docker doesn't publish the ports of a container that is only on internal networks */
function getServiceNetworkKind(internetAccess: boolean, publishesPorts: boolean): ServiceNetworkKind {
  if (internetAccess) return INTERNET_NETWORK;
  return publishesPorts ? PUBLISHED_NETWORK : ISOLATED_NETWORK;
}

function getNetworkOptions(kind: ServiceNetworkKind): Record<string, string> {
  // Without masquerading, the packets leave the host with an address of the network, so nothing outside can answer them
  return kind === PUBLISHED_NETWORK ? { "com.docker.network.bridge.enable_ip_masquerade": "false" } : {};
}

/** Only returns the networks that are created by Buttler */
function listServiceNetworks(serviceId: string, kind: ServiceNetworkKind) {
  return docker.listNetworks({
    filters: {
      label: [
        `${BUTTLER_NETWORK_LABEL}=${kind}`,
        `${BUTTLER_SERVICE_LABEL}=${serviceId}`,
      ],
    },
  });
}

/**
 * Returns the network that only the service is on, it's created if it's missing.
 * It reaches the outside only if the service has internet access.
 */
export function ensureServiceNetwork(serviceId: string, internetAccess: boolean, publishesPorts: boolean): Promise<string> {
  return enqueue(async () => {
    const kind = getServiceNetworkKind(internetAccess, publishesPorts);
    const network = (await listServiceNetworks(serviceId, kind)).at(0);
    if (network) return network.Name;
    const name = `buttler-${kind}-${serviceId}`;
    await createButtlerNetwork({
      Name: name,
      Driver: "bridge",
      Internal: kind === ISOLATED_NETWORK,
      Options: getNetworkOptions(kind),
      Labels: {
        "com.docker.compose.project": "buttler",
        [BUTTLER_NETWORK_LABEL]: kind,
        [BUTTLER_SERVICE_LABEL]: serviceId,
      },
    });
    return name;
  });
}

/** Removes the networks of the service, except the one that matches the given internet access and ports */
export function removeServiceNetworks(
  serviceId: string,
  kept?: { internetAccess: boolean, publishesPorts: boolean },
): Promise<void> {
  return enqueue(async () => {
    const keptKind = kept ? getServiceNetworkKind(kept.internetAccess, kept.publishesPorts) : null;
    for (const kind of SERVICE_NETWORK_KINDS.filter(k => k !== keptKind)) {
      for (const networkInfo of await listServiceNetworks(serviceId, kind)) {
        // Networks that are still used by a container are kept
        await ignoreStatus(docker.getNetwork(networkInfo.Id).remove(), NOT_FOUND, FORBIDDEN);
      }
    }
  });
}
