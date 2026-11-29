import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUTTLER_SERVICE_LABEL } from "./labels";
import {
  ServiceDeletingError,
  createServiceRuntimeState,
  deployServiceContainer,
  extractContainerIpAddresses,
  extractContainerPorts,
  findServiceContainer,
  formatContainerUptime,
  getServicePullProgress,
  getServiceRuntimeState,
  getServicesRuntimeStates,
  isServiceBuilding,
  isServiceDeleting,
  isServiceDeploying,
  isServicePulling,
  markServiceBuilding,
  markServiceDeleting,
  markServicePulling,
  matchContainerForService,
  parseContainerRuntimeStatus,
  pullAndDeployService,
  restartServiceContainer,
  startServiceContainer,
  stopServiceContainer,
} from "./status";
import type Docker from "dockerode";

const mockContainer = {
  id: "new-container",
  start: vi.fn(),
  stop: vi.fn(),
  restart: vi.fn(),
  remove: vi.fn(),
  rename: vi.fn(),
};

const mockImage = {
  inspect: vi.fn(),
};

const mockDocker = {
  listContainers: vi.fn(),
  getContainer: vi.fn((_id: string) => mockContainer),
  createContainer: vi.fn().mockResolvedValue(mockContainer),
  createVolume: vi.fn().mockResolvedValue({}),
  getImage: vi.fn((_name: string) => mockImage),
};

const mockPullImage = vi.fn();
const mockProvisionTunnel = vi.fn<() => Promise<boolean>>();
const mockProvisionReverseProxy = vi.fn();
const mockStartGitHubService = vi.fn();
const mockGetBuildingServiceIds = vi.fn();
const mockEnsureServiceNetwork = vi.fn();
const mockRemoveServiceNetworks = vi.fn();
const mockConnectLinkNetworks = vi.fn();
const mockHasInternetAccess = vi.fn();

vi.mock("~/core/docker", () => ({
  docker: {
    listContainers: (...args: unknown[]) => mockDocker.listContainers(...args),
    getContainer: (...args: unknown[]) => mockDocker.getContainer(...args as [string]),
    createContainer: (...args: unknown[]) => mockDocker.createContainer(...args),
    createVolume: (...args: unknown[]) => mockDocker.createVolume(...args),
    getImage: (...args: unknown[]) => mockDocker.getImage(...args as [string]),
  },
  pullImage: (...args: unknown[]) => mockPullImage(...args),
}));

vi.mock("./links", () => ({
  connectLinkNetworks: (...args: unknown[]) => mockConnectLinkNetworks(...args),
}));

vi.mock("./internet", () => ({
  ensureServiceNetwork: (...args: unknown[]) => mockEnsureServiceNetwork(...args),
  removeServiceNetworks: (...args: unknown[]) => mockRemoveServiceNetworks(...args),
}));

vi.mock("~/database", () => ({ default: {} }));
vi.mock("~/operations/hasInternetAccess", () => ({
  default: (...args: unknown[]) => mockHasInternetAccess(...args),
}));

vi.mock("./builds", () => ({
  getBuildingServiceIds: () => mockGetBuildingServiceIds(),
}));

vi.mock("~/core/build", () => ({
  startGitHubService: (...args: unknown[]) => mockStartGitHubService(...args),
}));

vi.mock("~/core/cloudflare/tunnel", () => ({
  provisionTunnel: () => mockProvisionTunnel(),
}));

vi.mock("~/core/nginx", () => ({
  provisionReverseProxy: (...args: unknown[]) => mockProvisionReverseProxy(...args),
}));

describe("Docker status aggregator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnsureServiceNetwork.mockImplementation((id: string, internetAccess: boolean, publishesPorts: boolean) => {
      const kind = internetAccess ? "internet" : publishesPorts ? "published" : "isolated";
      return Promise.resolve(`buttler-${kind}-${id}`);
    });
    mockHasInternetAccess.mockResolvedValue(true);
    markServiceBuilding("srv-building", false);
    markServiceBuilding("srv-b", false);
    markServicePulling("srv-pulling", false);
    markServicePulling("srv-p", false);
  });

  describe("Cloudflare tunnel", () => {
    const service = { id: "srv-tunnel", name: "Cloudflare Tunnel", type: "system" };

    it("is started with its own settings", async () => {
      mockProvisionTunnel.mockResolvedValue(true);
      await startServiceContainer(service);
      expect(mockProvisionTunnel).toHaveBeenCalledTimes(1);
    });

    it("can't be started without a tunnel", async () => {
      mockProvisionTunnel.mockResolvedValue(false);
      await expect(startServiceContainer(service)).rejects.toThrow("no Cloudflare tunnel");
    });
  });

  describe("Building tracker", () => {
    it("tracks building status accurately", () => {
      expect(isServiceBuilding("srv-1")).toBe(false);
      markServiceBuilding("srv-1", true);
      expect(isServiceBuilding("srv-1")).toBe(true);
      markServiceBuilding("srv-1", false);
      expect(isServiceBuilding("srv-1")).toBe(false);
    });
  });

  describe("Pulling tracker", () => {
    it("tracks pulling status accurately", () => {
      expect(isServicePulling("srv-1")).toBe(false);
      markServicePulling("srv-1", true);
      expect(isServicePulling("srv-1")).toBe(true);
      markServicePulling("srv-1", false);
      expect(isServicePulling("srv-1")).toBe(false);
    });
  });

  describe("Deleting tracker", () => {
    const service = { id: "srv-del", type: "dockerhub", repository: "nginx", branch: "latest" };

    beforeEach(() => {
      markServiceDeleting("srv-del", true);
      return () => markServiceDeleting("srv-del", false);
    });

    it("tracks deleting status accurately", () => {
      expect(isServiceDeleting("srv-del")).toBe(true);
      markServiceDeleting("srv-del", false);
      expect(isServiceDeleting("srv-del")).toBe(false);
    });

    it.each([
      ["started", () => startServiceContainer(service)],
      ["restarted", () => restartServiceContainer(service)],
      ["pulled", () => pullAndDeployService(service)],
      ["deployed", () => deployServiceContainer(service, "nginx:latest")],
    ])("refuses to be %s", async (_, run) => {
      await expect(run()).rejects.toThrow(ServiceDeletingError);
      expect(mockDocker.createContainer).not.toHaveBeenCalled();
      expect(mockContainer.stop).not.toHaveBeenCalled();
    });
  });

  describe("Deploying tracker", () => {
    it("tracks every deploy of a service until the last one ends", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockDocker.createContainer.mockResolvedValue(mockContainer);
      let release = () => undefined as void;
      mockConnectLinkNetworks
        .mockResolvedValueOnce(undefined)
        .mockReturnValueOnce(new Promise<void>(resolve => {
          release = resolve;
        }));
      const service = { id: "srv-dep", type: "dockerhub", repository: "nginx", branch: "latest" };
      const first = deployServiceContainer(service, "nginx:latest");
      const second = deployServiceContainer(service, "nginx:latest");
      expect(isServiceDeploying("srv-dep")).toBe(true);
      await first;
      expect(isServiceDeploying("srv-dep")).toBe(true);
      release();
      await second;
      expect(isServiceDeploying("srv-dep")).toBe(false);
    });
  });

  describe("parseContainerRuntimeStatus", () => {
    it("returns stopped when container is undefined", () => {
      expect(parseContainerRuntimeStatus(undefined)).toBe("stopped");
    });

    it("returns running for running state", () => {
      expect(parseContainerRuntimeStatus({ State: "running" } as Docker.ContainerInfo)).toBe("running");
    });

    it("returns restarting for restarting state", () => {
      expect(parseContainerRuntimeStatus({ State: "restarting" } as Docker.ContainerInfo)).toBe("restarting");
    });

    it("returns stopped for created or paused state", () => {
      expect(parseContainerRuntimeStatus({ State: "created" } as Docker.ContainerInfo)).toBe("stopped");
      expect(parseContainerRuntimeStatus({ State: "paused" } as Docker.ContainerInfo)).toBe("stopped");
    });

    it("returns stopped for exited state, whatever the exit code", () => {
      expect(parseContainerRuntimeStatus({
        State: "exited",
        Status: "Exited (0) 5 minutes ago",
      } as Docker.ContainerInfo)).toBe("stopped");
      expect(parseContainerRuntimeStatus({
        State: "exited",
        Status: "Exited (143) 2 minutes ago",
      } as Docker.ContainerInfo)).toBe("stopped");
    });

    it("returns exited for dead state", () => {
      expect(parseContainerRuntimeStatus({
        State: "dead",
        Status: "Dead",
      } as Docker.ContainerInfo)).toBe("exited");
    });
  });

  describe("formatContainerUptime", () => {
    it("extracts clean uptime string", () => {
      expect(formatContainerUptime("Up 2 hours (healthy)")).toBe("Up 2 hours");
      expect(formatContainerUptime("Up 45 minutes")).toBe("Up 45 minutes");
      expect(formatContainerUptime("Exited (0) 10 minutes ago")).toBeNull();
      expect(formatContainerUptime(undefined)).toBeNull();
    });
  });

  describe("extractContainerPorts & IP addresses", () => {
    it("extracts port bindings", () => {
      expect(extractContainerPorts(undefined)).toEqual([]);
      const ports = extractContainerPorts({
        Ports: [
          { IP: "0.0.0.0", PrivatePort: 80, PublicPort: 8080, Type: "tcp" },
          { PrivatePort: 443, Type: "tcp" },
        ],
      } as Docker.ContainerInfo);
      expect(ports).toEqual([
        { external: 8080, internal: 80, type: "tcp", hostIp: "0.0.0.0" },
        { external: undefined, internal: 443, type: "tcp", hostIp: undefined },
      ]);
    });

    it("extracts IP addresses from network settings", () => {
      expect(extractContainerIpAddresses(undefined)).toEqual([]);
      const ips = extractContainerIpAddresses({
        NetworkSettings: {
          Networks: {
            bridge: { IPAddress: "172.17.0.2" },
            custom: { IPAddress: "172.18.0.3" },
          },
        },
      } as unknown as Docker.ContainerInfo);
      expect(ips).toEqual(["172.17.0.2", "172.18.0.3"]);
    });
  });

  describe("matchContainerForService", () => {
    const containers = [
      {
        Id: "c-1",
        Names: ["/my-app"],
        Labels: { [BUTTLER_SERVICE_LABEL]: "srv-1" },
      },
      {
        Id: "c-nginx",
        Names: ["/buttler-nginx"],
        Labels: {},
      },
      {
        Id: "c-2",
        Names: ["/named-app"],
        Labels: {},
      },
      {
        Id: "c-3",
        Names: ["/buttler-service-srv-3"],
        Labels: {},
      },
    ] as unknown as Docker.ContainerInfo[];

    it("matches by label", () => {
      const matched = matchContainerForService({ id: "srv-1", name: "Different Name" }, containers);
      expect(matched?.Id).toBe("c-1");
    });

    it("matches reverse proxy by system type and name", () => {
      const matched = matchContainerForService({
        id: "srv-proxy",
        type: "system",
        name: "Reverse Proxy Server",
      }, containers);
      expect(matched?.Id).toBe("c-nginx");
    });

    it("matches by the service ID name", () => {
      const matched = matchContainerForService({ id: "srv-3", name: "Unlabeled" }, containers);
      expect(matched?.Id).toBe("c-3");
    });

    it("does not match a container that only has the name of the service", () => {
      const matched = matchContainerForService({ id: "srv-unlabeled", name: "named-app" }, containers);
      expect(matched).toBeUndefined();
    });

    it("prefers the container with the name of the service while it's replaced", () => {
      const replacing = [
        { Id: "c-new", Names: ["/buttler-service-srv-1-next"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-1" } },
        { Id: "c-old", Names: ["/buttler-service-srv-1"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-1" } },
      ] as unknown as Docker.ContainerInfo[];
      expect(matchContainerForService({ id: "srv-1" }, replacing)?.Id).toBe("c-old");
    });

    it("returns undefined if no match", () => {
      const matched = matchContainerForService({ id: "srv-unknown", name: "non-existent" }, containers);
      expect(matched).toBeUndefined();
    });
  });

  describe("createServiceRuntimeState", () => {
    it("creates state for pulling service", () => {
      markServicePulling("srv-p", true);
      const state = createServiceRuntimeState("srv-p", { Id: "c-p", Names: ["/pull"] } as Docker.ContainerInfo);
      expect(state.status).toBe("pulling");
      expect(state.containerId).toBe("c-p");
      expect(state.containerName).toBe("pull");
    });

    it("creates state for building service", () => {
      markServiceBuilding("srv-b", true);
      const state = createServiceRuntimeState("srv-b", { Id: "c-b", Names: ["/build"] } as Docker.ContainerInfo);
      expect(state.status).toBe("building");
      expect(state.containerId).toBe("c-b");
      expect(state.containerName).toBe("build");
    });

    it("creates default state when container is null", () => {
      const state = createServiceRuntimeState("srv-none");
      expect(state.status).toBe("stopped");
      expect(state.containerId).toBeNull();
      expect(state.containerName).toBeNull();
      expect(state.ports).toEqual([]);
    });

    it("creates state from live container info", () => {
      const state = createServiceRuntimeState("srv-live", {
        Id: "c-live",
        ImageID: "sha256:live",
        Names: ["/live-service"],
        State: "running",
        Status: "Up 3 hours",
        Ports: [{ PrivatePort: 3000, PublicPort: 80, Type: "tcp", IP: "0.0.0.0" }],
        NetworkSettings: { Networks: { bridge: { IPAddress: "172.17.0.5" } } },
      } as unknown as Docker.ContainerInfo);

      expect(state.status).toBe("running");
      expect(state.containerId).toBe("c-live");
      expect(state.containerName).toBe("live-service");
      expect(state.imageId).toBe("sha256:live");
      expect(state.uptime).toBe("Up 3 hours");
      expect(state.ports).toEqual([{ external: 80, internal: 3000, type: "tcp", hostIp: "0.0.0.0" }]);
      expect(state.ipAddresses).toEqual(["172.17.0.5"]);
    });
  });

  describe("getServicesRuntimeStates & getServiceRuntimeState", () => {
    it("aggregates multiple services states correctly", async () => {
      mockDocker.listContainers.mockResolvedValue([
        {
          Id: "c-1",
          Names: ["/service-one"],
          State: "running",
          Status: "Up 10 minutes",
          Labels: { [BUTTLER_SERVICE_LABEL]: "srv-1" },
        },
      ]);

      const result = await getServicesRuntimeStates([
        { id: "srv-1", name: "Service One" },
        { id: "srv-2", name: "Service Two" },
      ]);

      expect(result["srv-1"].status).toBe("running");
      expect(result["srv-1"].containerId).toBe("c-1");
      expect(result["srv-2"].status).toBe("stopped");
      expect(result["srv-2"].containerId).toBeNull();
    });

    it("reports the builds that are running in Docker", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockGetBuildingServiceIds.mockResolvedValue(new Set(["srv-1"]));

      const result = await getServicesRuntimeStates([
        { id: "srv-1", type: "github" },
        { id: "srv-2", type: "github" },
      ]);

      expect(result["srv-1"].status).toBe("building");
      expect(result["srv-2"].status).toBe("stopped");
    });

    it("does not query builds when there are no GitHub services", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      await getServicesRuntimeStates([{ id: "srv-1", type: "dockerhub" }]);
      expect(mockGetBuildingServiceIds).not.toHaveBeenCalled();
    });

    it("handles Docker error gracefully and returns default states", async () => {
      mockDocker.listContainers.mockRejectedValue(new Error("Docker daemon unavailable"));

      const result = await getServicesRuntimeStates([
        { id: "srv-1", name: "Service One" },
      ]);

      expect(result["srv-1"].status).toBe("stopped");
      expect(result["srv-1"].containerId).toBeNull();
    });

    it("getServiceRuntimeState returns state for single service", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      const state = await getServiceRuntimeState({ id: "srv-single" });
      expect(state.status).toBe("stopped");
    });
  });

  describe("Lifecycle actions: findServiceContainer, start, stop, restart", () => {
    it("findServiceContainer returns container if found or null", async () => {
      mockDocker.listContainers.mockResolvedValue([
        { Id: "c-find", Names: ["/finder"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-f" } },
      ]);

      const found = await findServiceContainer({ id: "srv-f" });
      expect(found).toBe(mockContainer);
      expect(mockDocker.getContainer).toHaveBeenCalledWith("c-find");

      const notFound = await findServiceContainer({ id: "srv-other" });
      expect(notFound).toBeNull();
    });

    it("findServiceContainer returns null on docker error", async () => {
      mockDocker.listContainers.mockRejectedValue(new Error("fail"));
      const found = await findServiceContainer({ id: "srv-err" });
      expect(found).toBeNull();
    });

    it("startServiceContainer starts found container for custom non-dockerhub service", async () => {
      mockDocker.listContainers.mockResolvedValue([
        { Id: "c-start", Names: ["/buttler-service-srv-s"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-s" } },
      ]);
      await startServiceContainer({ id: "srv-s", type: "custom" });
      expect(mockContainer.start).toHaveBeenCalled();
    });

    it("startServiceContainer provisions reverse proxy if system service", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      await startServiceContainer({ id: "srv-proxy", type: "system", name: "Reverse Proxy Server" });
      expect(mockProvisionReverseProxy).toHaveBeenCalled();
    });

    it("startServiceContainer creates and starts container for dockerhub service", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockResolvedValue({});
      await startServiceContainer({
        id: "srv-dh",
        type: "dockerhub",
        repository: "redis",
        branch: "alpine",
        ports: [{ external: 6379, internal: 6379 }],
        environmentVariables: [{ key: "A", value: "B", scope: "runtime", isSecret: false }],
        volumes: [{ name: "vol1", containerPath: "/data" }],
      });
      expect(mockDocker.createVolume).toHaveBeenCalledWith({ Name: "vol1", Labels: { "buttler.volume": "true" } });
      expect(mockDocker.createContainer).toHaveBeenCalledWith(expect.objectContaining({
        name: "buttler-service-srv-dh",
        Image: "redis:alpine",
        Labels: expect.objectContaining({
          [BUTTLER_SERVICE_LABEL]: "srv-dh",
        }),
        Tty: false,
      }));
      expect(mockContainer.start).toHaveBeenCalled();
    });

    it("startServiceContainer creates the container on its internet network instead of the default bridge", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockResolvedValue({});
      await startServiceContainer({ id: "srv-dh", type: "dockerhub", repository: "redis", branch: "alpine" });
      expect(mockDocker.createContainer).toHaveBeenCalledWith(expect.objectContaining({
        HostConfig: expect.objectContaining({ NetworkMode: "buttler-internet-srv-dh" }),
        NetworkingConfig: { EndpointsConfig: { "buttler-internet-srv-dh": {} } },
      }));
      expect(mockEnsureServiceNetwork).toHaveBeenCalledWith("srv-dh", true, false);
    });

    it("startServiceContainer mounts the host's /dev and allows only the device nodes of the chosen kinds", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockResolvedValue({});
      await startServiceContainer({
        id: "srv-dh",
        type: "dockerhub",
        repository: "cashier",
        branch: "latest",
        volumes: [{ name: "vol1", containerPath: "/data" }],
        devices: [{ kind: "usb-printer" }],
      });
      expect(mockDocker.createContainer).toHaveBeenCalledWith(expect.objectContaining({
        HostConfig: expect.objectContaining({
          Binds: ["vol1:/data", "/dev:/host/dev:rslave"],
          DeviceCgroupRules: Array.from({ length: 16 }, (_, minor) => `c 180:${minor} rwm`),
        }),
      }));
    });

    it("startServiceContainer gives a container without devices no access to the host's /dev", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockResolvedValue({});
      await startServiceContainer({ id: "srv-dh", type: "dockerhub", repository: "redis", branch: "alpine" });
      expect(mockDocker.createContainer).toHaveBeenCalledWith(expect.objectContaining({
        HostConfig: expect.objectContaining({ Binds: [], DeviceCgroupRules: [] }),
      }));
    });

    it("startServiceContainer keeps a container without internet access on its isolated network", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockResolvedValue({});
      mockHasInternetAccess.mockResolvedValue(false);
      await startServiceContainer({ id: "srv-dh", type: "dockerhub", repository: "redis", branch: "alpine" });
      expect(mockEnsureServiceNetwork).toHaveBeenCalledWith("srv-dh", false, false);
      expect(mockDocker.createContainer).toHaveBeenCalledWith(expect.objectContaining({
        HostConfig: expect.objectContaining({ NetworkMode: "buttler-isolated-srv-dh" }),
        NetworkingConfig: { EndpointsConfig: { "buttler-isolated-srv-dh": {} } },
      }));
      expect(mockContainer.start).toHaveBeenCalled();
    });

    it("startServiceContainer puts a container without internet access but with ports on its published network", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockResolvedValue({});
      mockHasInternetAccess.mockResolvedValue(false);
      await startServiceContainer({
        id: "srv-dh",
        type: "dockerhub",
        repository: "redis",
        branch: "alpine",
        ports: [{ internal: 6379, external: 6379 }],
      });
      expect(mockEnsureServiceNetwork).toHaveBeenCalledWith("srv-dh", false, true);
      expect(mockDocker.createContainer).toHaveBeenCalledWith(expect.objectContaining({
        HostConfig: expect.objectContaining({ NetworkMode: "buttler-published-srv-dh" }),
      }));
      expect(mockRemoveServiceNetworks).toHaveBeenCalledWith("srv-dh", { internetAccess: false, publishesPorts: true });
    });

    it("startServiceContainer connects the new container to its links before it's started", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockResolvedValue({});
      await startServiceContainer({ id: "srv-dh", type: "dockerhub", repository: "redis", branch: "alpine" });
      expect(mockConnectLinkNetworks).toHaveBeenCalledWith("srv-dh");
      const [, connection] = mockConnectLinkNetworks.mock.invocationCallOrder;
      const [creation] = mockDocker.createContainer.mock.invocationCallOrder;
      const [start] = mockContainer.start.mock.invocationCallOrder;
      expect(connection).toBeGreaterThan(creation);
      expect(connection).toBeLessThan(start);
    });

    it("startServiceContainer keeps the old container if a link network can't be created", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockResolvedValue({});
      mockConnectLinkNetworks.mockRejectedValueOnce(new Error("no subnet"));
      await expect(startServiceContainer({ id: "srv-dh", type: "dockerhub", repository: "redis", branch: "alpine" }))
        .rejects.toThrow("no subnet");
      expect(mockDocker.createContainer).not.toHaveBeenCalled();
    });

    it("startServiceContainer keeps the old container if the service network can't be created", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockResolvedValue({});
      mockEnsureServiceNetwork.mockRejectedValueOnce(new Error("no subnet"));
      await expect(startServiceContainer({ id: "srv-dh", type: "dockerhub", repository: "redis", branch: "alpine" }))
        .rejects.toThrow("no subnet");
      expect(mockContainer.remove).not.toHaveBeenCalled();
      expect(mockDocker.createContainer).not.toHaveBeenCalled();
    });

    it("startServiceContainer pulls image if not present locally", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockImage.inspect.mockRejectedValueOnce({ statusCode: 404 });
      mockPullImage.mockResolvedValue({});
      await startServiceContainer({
        id: "srv-pull",
        type: "dockerhub",
        repository: "postgres",
        branch: "15",
      });
      expect(mockPullImage).toHaveBeenCalledWith("postgres:15", expect.any(Function));
      expect(mockContainer.start).toHaveBeenCalled();
    });

    it("pullAndDeployService keeps the service marked until its container is replaced", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      mockPullImage.mockResolvedValue({});
      mockDocker.createContainer.mockImplementationOnce(() => {
        expect(isServicePulling("srv-p")).toBe(true);
        return Promise.resolve(mockContainer);
      });
      await pullAndDeployService({ id: "srv-p", type: "dockerhub", repository: "redis", branch: "alpine" });
      expect(mockPullImage).toHaveBeenCalledWith("redis:alpine", expect.any(Function));
      expect(mockDocker.createContainer).toHaveBeenCalledWith(expect.objectContaining({ Image: "redis:alpine" }));
      expect(isServicePulling("srv-p")).toBe(false);
    });

    it("pullAndDeployService keeps the progress of the pull until it is done", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      const progress = { download: { current: 5, total: 10 }, extract: { current: 0, total: 10 } };
      mockPullImage.mockImplementationOnce((_image: string, onProgress: (value: typeof progress) => void) => {
        onProgress(progress);
        expect(getServicePullProgress("srv-p")).toEqual(progress);
        return Promise.resolve({});
      });
      await pullAndDeployService({ id: "srv-p", type: "dockerhub", repository: "redis" });
      expect(getServicePullProgress("srv-p")).toBeNull();
    });

    it("pullAndDeployService keeps the container if the image cannot be pulled", async () => {
      mockPullImage.mockRejectedValueOnce(new Error("no network"));
      await expect(pullAndDeployService({ id: "srv-p", type: "dockerhub", repository: "redis" }))
        .rejects.toThrow("no network");
      expect(mockContainer.stop).not.toHaveBeenCalled();
      expect(mockContainer.remove).not.toHaveBeenCalled();
      expect(isServicePulling("srv-p")).toBe(false);
    });

    it("pullAndDeployService throws if there is no image", async () => {
      await expect(pullAndDeployService({ id: "srv-p", type: "dockerhub" })).rejects.toThrow("No Docker Hub image");
      expect(isServicePulling("srv-p")).toBe(false);
    });

    it("startServiceContainer throws if no image specified for dockerhub service", async () => {
      await expect(startServiceContainer({ id: "srv-empty", type: "dockerhub", repository: "" }))
        .rejects.toThrow("No Docker Hub image specified for service srv-empty");
    });

    it("startServiceContainer delegates github services to the build pipeline", async () => {
      const service = { id: "srv-gh", type: "github" };
      await startServiceContainer(service);
      expect(mockStartGitHubService).toHaveBeenCalledWith(service);
      expect(mockDocker.createContainer).not.toHaveBeenCalled();
    });

    it("startServiceContainer throws if non-dockerhub container not found", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      await expect(startServiceContainer({ id: "srv-none", type: "custom" }))
        .rejects.toThrow("No container found for service srv-none");
    });

    it("stopServiceContainer stops the found container and removes it", async () => {
      mockDocker.listContainers.mockResolvedValue([
        { Id: "c-stop", Names: ["/buttler-service-srv-stop"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-stop" } },
      ]);
      await stopServiceContainer({ id: "srv-stop" });
      expect(mockContainer.stop).toHaveBeenCalledWith({ t: 10 });
      expect(mockContainer.remove).toHaveBeenCalledWith({ force: true });
      const [stop] = mockContainer.stop.mock.invocationCallOrder;
      const [remove] = mockContainer.remove.mock.invocationCallOrder;
      expect(stop).toBeLessThan(remove);
    });

    it("stopServiceContainer removes a container that is already stopped", async () => {
      mockDocker.listContainers.mockResolvedValue([
        { Id: "c-stop", Names: ["/buttler-service-srv-stop"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-stop" } },
      ]);
      mockContainer.stop.mockRejectedValueOnce(Object.assign(new Error("not modified"), { statusCode: 304 }));
      await stopServiceContainer({ id: "srv-stop" });
      expect(mockContainer.remove).toHaveBeenCalledWith({ force: true });
    });

    it("stopServiceContainer throws if container cannot be stopped", async () => {
      mockDocker.listContainers.mockResolvedValue([
        { Id: "c-stop", Names: ["/buttler-service-srv-stop"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-stop" } },
      ]);
      mockContainer.stop.mockRejectedValueOnce(Object.assign(new Error("boom"), { statusCode: 500 }));
      await expect(stopServiceContainer({ id: "srv-stop" })).rejects.toThrow("boom");
    });

    it("stopServiceContainer is a no-op if container not found", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      await expect(stopServiceContainer({ id: "srv-none" })).resolves.not.toThrow();
    });

    it("restartServiceContainer provisions reverse proxy if system service", async () => {
      mockDocker.listContainers.mockResolvedValue([]);
      await restartServiceContainer({ id: "srv-proxy", type: "system", name: "Reverse Proxy Server" });
      expect(mockProvisionReverseProxy).toHaveBeenCalled();
    });

    it("restartServiceContainer replaces a Docker Hub container, which runs until the new one has started", async () => {
      mockDocker.listContainers.mockResolvedValue([
        { Id: "c-restart", Names: ["/buttler-service-srv-r"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-r" } },
      ]);
      mockImage.inspect.mockResolvedValue({});
      await restartServiceContainer({
        id: "srv-r",
        type: "dockerhub",
        repository: "redis",
      });
      expect(mockDocker.createContainer).toHaveBeenCalled();
      const [start] = mockContainer.start.mock.invocationCallOrder;
      const [stop] = mockContainer.stop.mock.invocationCallOrder;
      expect(start).toBeLessThan(stop);
      expect(mockContainer.remove).toHaveBeenCalled();
    });

    it("restartServiceContainer stops a container that its start doesn't replace", async () => {
      mockDocker.listContainers.mockResolvedValue([
        { Id: "c-restart", Names: ["/buttler-service-srv-r"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-r" } },
      ]);
      await restartServiceContainer({ id: "srv-r", type: "custom" });
      const [stop] = mockContainer.stop.mock.invocationCallOrder;
      const [start] = mockContainer.start.mock.invocationCallOrder;
      expect(stop).toBeLessThan(start);
    });
  });

  describe("Replacing a container", () => {
    const oldContainer = {
      id: "old-container",
      start: vi.fn(),
      stop: vi.fn(),
      remove: vi.fn(),
    };
    const leftover = { remove: vi.fn() };
    const service = { id: "srv-x", type: "dockerhub", repository: "redis" };
    const withPorts = { ...service, ports: [{ external: 8080, internal: 80 }] };
    const withVolumes = { ...service, volumes: [{ name: "data", containerPath: "/data" }] };

    function oldInfo(state = "running", name = "/buttler-service-srv-x") {
      return { Id: "c-old", Names: [name], State: state, Labels: { [BUTTLER_SERVICE_LABEL]: "srv-x" } };
    }

    function order(mock: { mock: { invocationCallOrder: number[] } }) {
      return mock.mock.invocationCallOrder[0];
    }

    beforeEach(() => {
      mockDocker.getContainer.mockImplementation((id: string) => {
        if (id === "c-old") return oldContainer as unknown as typeof mockContainer;
        if (id === "c-leftover") return leftover as unknown as typeof mockContainer;
        return mockContainer;
      });
      mockDocker.listContainers.mockResolvedValue([oldInfo()]);
    });

    afterEach(() => {
      mockDocker.getContainer.mockImplementation(() => mockContainer);
    });

    it("starts the new container before the old one is removed, under a temporary name", async () => {
      await deployServiceContainer(service, "redis:latest");
      expect(mockDocker.createContainer).toHaveBeenCalledWith(expect.objectContaining({
        name: "buttler-service-srv-x-next",
      }));
      expect(order(mockContainer.start)).toBeLessThan(order(oldContainer.stop));
      expect(order(oldContainer.stop)).toBeLessThan(order(oldContainer.remove));
      expect(order(oldContainer.remove)).toBeLessThan(order(mockContainer.rename));
      expect(mockContainer.rename).toHaveBeenCalledWith({ name: "buttler-service-srv-x" });
    });

    it.each([
      ["published ports", withPorts],
      ["volumes", withVolumes],
    ])("stops the old container before the new one is started, if the service has %s", async (_, target) => {
      await deployServiceContainer(target, "redis:latest");
      expect(order(oldContainer.stop)).toBeLessThan(order(mockContainer.start));
      expect(oldContainer.remove).toHaveBeenCalled();
    });

    it("keeps the old container running if the new one can't be started", async () => {
      mockContainer.start.mockRejectedValueOnce(new Error("no such file"));
      await expect(deployServiceContainer(service, "redis:latest")).rejects.toThrow("no such file");
      expect(mockContainer.remove).toHaveBeenCalledWith({ force: true });
      expect(oldContainer.stop).not.toHaveBeenCalled();
      expect(oldContainer.remove).not.toHaveBeenCalled();
      expect(mockContainer.rename).not.toHaveBeenCalled();
    });

    it("starts the old container again if the new one can't be started", async () => {
      mockContainer.start.mockRejectedValueOnce(new Error("port is already allocated"));
      await expect(deployServiceContainer(withPorts, "redis:latest")).rejects.toThrow("port is already allocated");
      expect(mockContainer.remove).toHaveBeenCalledWith({ force: true });
      expect(oldContainer.start).toHaveBeenCalled();
      expect(oldContainer.remove).not.toHaveBeenCalled();
    });

    it("doesn't start an old container that was stopped", async () => {
      mockDocker.listContainers.mockResolvedValue([oldInfo("exited")]);
      mockContainer.start.mockRejectedValueOnce(new Error("port is already allocated"));
      await expect(deployServiceContainer(withPorts, "redis:latest")).rejects.toThrow();
      expect(oldContainer.start).not.toHaveBeenCalled();
    });

    it("removes a replacement that an earlier deploy left behind", async () => {
      mockDocker.listContainers.mockResolvedValue([
        { Id: "c-leftover", Names: ["/buttler-service-srv-x-next"], Labels: { [BUTTLER_SERVICE_LABEL]: "srv-x" } },
        oldInfo(),
      ]);
      await deployServiceContainer(service, "redis:latest");
      expect(leftover.remove).toHaveBeenCalledWith({ force: true });
      expect(order(leftover.remove)).toBeLessThan(order(mockDocker.createContainer));
    });

    it("gives the new container the name of the service if the old one doesn't have it", async () => {
      mockDocker.listContainers.mockResolvedValue([oldInfo("running", "/buttler-service-srv-x-next")]);
      await deployServiceContainer(service, "redis:latest");
      expect(mockDocker.createContainer).toHaveBeenCalledWith(expect.objectContaining({
        name: "buttler-service-srv-x",
      }));
      expect(oldContainer.remove).toHaveBeenCalled();
      expect(mockContainer.rename).not.toHaveBeenCalled();
    });

    it.each([true, false])("removes the other network after the old container (internet access: %s)", async internetAccess => {
      mockHasInternetAccess.mockResolvedValue(internetAccess);
      await deployServiceContainer(service, "redis:latest");
      expect(mockRemoveServiceNetworks.mock.calls).toEqual([["srv-x", { internetAccess, publishesPorts: false }]]);
      expect(order(oldContainer.remove)).toBeLessThan(order(mockRemoveServiceNetworks));
    });
  });
});
