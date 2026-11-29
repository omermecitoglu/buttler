import os from "node:os";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ensureServiceNetwork, removeServiceNetworks } from "./internet";

type FakeNetwork = { Id: string, Name: string, Internal?: boolean, Labels?: Record<string, string> };

const mocks = vi.hoisted(() => ({
  listNetworks: vi.fn(),
  createNetwork: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("~/core/docker", () => ({
  docker: {
    listNetworks: mocks.listNetworks,
    createNetwork: mocks.createNetwork,
    getNetwork: (id: string) => ({
      remove: () => mocks.remove(id) as unknown,
    }),
  },
}));

const dockerError = (statusCode: number) => Object.assign(new Error(`status ${statusCode}`), { statusCode });

let networks: FakeNetwork[] = [];

beforeEach(() => {
  vi.resetAllMocks();
  networks = [];
  vi.spyOn(os, "networkInterfaces").mockReturnValue({});
  mocks.listNetworks.mockImplementation((options?: { filters: { label: string[] } }) => {
    return Promise.resolve(networks.filter(network => (options?.filters.label ?? []).every(label => {
      const [key, value] = label.split("=");
      return network.Labels?.[key] === value;
    })));
  });
  mocks.createNetwork.mockImplementation((options: FakeNetwork) => {
    const network = { ...options, Id: `id-${options.Name}` };
    networks.push(network);
    return Promise.resolve({ id: network.Id });
  });
});

describe("ensureServiceNetwork", () => {
  it("creates a network that reaches the outside for a service with internet access", async () => {
    await expect(ensureServiceNetwork("a", true, false)).resolves.toBe("buttler-internet-a");
    expect(mocks.createNetwork).toHaveBeenCalledWith(expect.objectContaining({
      Name: "buttler-internet-a",
      Driver: "bridge",
      Internal: false,
      Labels: expect.objectContaining({ "buttler.network": "internet", "buttler.service-id": "a" }),
    }));
  });

  it("creates an internal network for a service without internet access", async () => {
    await expect(ensureServiceNetwork("a", false, false)).resolves.toBe("buttler-isolated-a");
    expect(mocks.createNetwork).toHaveBeenCalledWith(expect.objectContaining({
      Name: "buttler-isolated-a",
      Driver: "bridge",
      Internal: true,
      Labels: expect.objectContaining({ "buttler.network": "isolated", "buttler.service-id": "a" }),
    }));
  });

  it("creates a network without masquerading for a service without internet access that publishes ports", async () => {
    await expect(ensureServiceNetwork("a", false, true)).resolves.toBe("buttler-published-a");
    expect(mocks.createNetwork).toHaveBeenCalledWith(expect.objectContaining({
      Name: "buttler-published-a",
      Driver: "bridge",
      Internal: false,
      Options: { "com.docker.network.bridge.enable_ip_masquerade": "false" },
      Labels: expect.objectContaining({ "buttler.network": "published", "buttler.service-id": "a" }),
    }));
  });

  it("gives a service with internet access the internet network, also with ports", async () => {
    await expect(ensureServiceNetwork("a", true, true)).resolves.toBe("buttler-internet-a");
  });

  it("reuses the network of the service", async () => {
    await Promise.all([ensureServiceNetwork("a", false, false), ensureServiceNetwork("a", false, false)]);
    expect(mocks.createNetwork).toHaveBeenCalledTimes(1);
  });

  it("never uses a network that isn't labelled by Buttler", async () => {
    networks.push({ Id: "foreign", Name: "buttler-internet-a" });
    await ensureServiceNetwork("a", true, false);
    expect(mocks.createNetwork).toHaveBeenCalledTimes(1);
  });
});

describe("removeServiceNetworks", () => {
  it("removes all networks of the service", async () => {
    await ensureServiceNetwork("a", true, false);
    await ensureServiceNetwork("a", false, false);
    await ensureServiceNetwork("a", false, true);
    await removeServiceNetworks("a");
    expect(mocks.remove.mock.calls).toEqual([
      ["id-buttler-internet-a"],
      ["id-buttler-isolated-a"],
      ["id-buttler-published-a"],
    ]);
  });

  it.each([
    [true, false, ["id-buttler-isolated-a", "id-buttler-published-a"]],
    [false, false, ["id-buttler-internet-a", "id-buttler-published-a"]],
    [false, true, ["id-buttler-internet-a", "id-buttler-isolated-a"]],
  ])("keeps the network that matches the internet access (%s) and ports (%s)", async (internetAccess, publishesPorts, ids) => {
    await ensureServiceNetwork("a", true, false);
    await ensureServiceNetwork("a", false, false);
    await ensureServiceNetwork("a", false, true);
    await removeServiceNetworks("a", { internetAccess, publishesPorts });
    expect(mocks.remove.mock.calls).toEqual(ids.map(id => [id]));
  });

  it("keeps a network that is still in use", async () => {
    await ensureServiceNetwork("a", true, false);
    mocks.remove.mockRejectedValue(dockerError(403));
    await expect(removeServiceNetworks("a")).resolves.toBeUndefined();
  });

  it("does nothing without a network", async () => {
    await removeServiceNetworks("a");
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
