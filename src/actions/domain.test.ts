import { beforeEach, describe, expect, it, vi } from "vitest";
import { failure, idle, success } from "~/utils/formResults";
import { addDomainAction, removeDomainAction, syncDomainsAction, takeOverDomainAction } from "./domain";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getAccess: vi.fn(),
  getService: vi.fn(),
  createDomain: vi.fn(),
  deleteDomain: vi.fn(),
  syncReverseProxyLinks: vi.fn(),
  syncReverseProxyConfig: vi.fn(),
  updateTag: vi.fn(),
  refresh: vi.fn(),
  findDomainZone: vi.fn(),
  syncDomains: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh, updateTag: mocks.updateTag }));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("next/navigation", () => ({
  unauthorized: () => {
    throw new Error("401");
  },
  forbidden: () => {
    throw new Error("403");
  },
}));
vi.mock("~/database", () => ({ default: {} }));
vi.mock("~/core/session", () => ({ getSession: mocks.getSession }));
vi.mock("~/core/access", () => ({ getAccess: mocks.getAccess }));
vi.mock("~/core/settings", () => ({}));
vi.mock("~/core/cloudflare/domains", () => ({ findDomainZone: mocks.findDomainZone, syncDomains: mocks.syncDomains }));
vi.mock("~/core/docker/links", () => ({ syncReverseProxyLinks: mocks.syncReverseProxyLinks }));
vi.mock("~/core/nginx", () => ({ syncReverseProxyConfig: mocks.syncReverseProxyConfig }));
vi.mock("~/operations/getService", () => ({ default: mocks.getService }));
vi.mock("~/operations/createDomain", () => ({ default: mocks.createDomain }));
vi.mock("~/operations/deleteDomain", () => ({ default: mocks.deleteDomain }));

function add(subdomain: string, port = "3000") {
  const formData = new FormData();
  formData.set("subdomain", subdomain);
  formData.set("zoneId", "z");
  formData.set("port", port);
  return addDomainAction("srv", idle, formData);
}

const domain = { hostname: "app.example.com", serviceId: "srv", port: 3000, createdAt: "2026-11-25 10:00:00" };

describe("domain actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue({ userId: 1 });
    mocks.getAccess.mockResolvedValue("admin");
    mocks.getService.mockResolvedValue({ id: "srv", type: "github" });
    mocks.findDomainZone.mockResolvedValue({ id: "z", name: "example.com" });
    mocks.createDomain.mockReturnValue(true);
    mocks.deleteDomain.mockResolvedValue(domain);
  });

  it("should add a domain in lowercase", async () => {
    expect(await add(" App ")).toEqual(success());
    expect(mocks.createDomain).toHaveBeenCalledWith({}, { hostname: "app.example.com", serviceId: "srv", port: 3000 });
    expect(mocks.updateTag).toHaveBeenCalledWith("getSingleService(srv)");
  });

  it("should link the service to nginx after a domain is added", async () => {
    await add("app");
    expect(mocks.syncReverseProxyLinks).toHaveBeenCalledWith("srv");
    expect(mocks.syncReverseProxyLinks).toHaveBeenCalledAfter(mocks.createDomain);
  });

  it("should not keep the domain if the service can't be connected", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.syncReverseProxyLinks.mockRejectedValue(new Error("no docker"));
    expect(await add("app")).toEqual(failure("connect_failed"));
    expect(mocks.deleteDomain).toHaveBeenCalledWith({}, "srv", "app.example.com");
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });

  it("should reload Nginx after a domain is added", async () => {
    await add("app");
    expect(mocks.syncReverseProxyConfig).toHaveBeenCalledTimes(1);
    expect(mocks.syncReverseProxyConfig).toHaveBeenCalledAfter(mocks.createDomain);
  });

  it("should not keep the domain if Nginx can't be reloaded", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.syncReverseProxyConfig.mockRejectedValue(new Error("broken"));
    expect(await add("app")).toEqual(failure("reload_failed"));
    expect(mocks.deleteDomain).toHaveBeenCalledWith({}, "srv", "app.example.com");
    // Once for the new domain, once without it
    expect(mocks.syncReverseProxyLinks).toHaveBeenCalledTimes(2);
    expect(mocks.syncReverseProxyConfig).toHaveBeenCalledTimes(2);
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });

  it("should add the zone itself as a domain", async () => {
    expect(await add("")).toEqual(success());
    expect(mocks.createDomain).toHaveBeenCalledWith({}, { hostname: "example.com", serviceId: "srv", port: 3000 });
  });

  it("should reject the zones that can't be used", async () => {
    mocks.findDomainZone.mockResolvedValue(undefined);
    expect(await add("app")).toEqual(failure("zone_unavailable"));
    expect(mocks.createDomain).not.toHaveBeenCalled();
  });

  it("should make the domain public after Nginx serves it", async () => {
    await add("app");
    expect(mocks.syncDomains).toHaveBeenCalledTimes(1);
    expect(mocks.syncDomains).toHaveBeenCalledAfter(mocks.syncReverseProxyConfig);
  });

  it("should not leave a reverted domain in Cloudflare", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.syncReverseProxyConfig.mockRejectedValue(new Error("broken"));
    await add("app");
    expect(mocks.syncDomains).toHaveBeenCalledTimes(1);
    expect(mocks.syncDomains).toHaveBeenCalledAfter(mocks.deleteDomain);
  });

  it("should stop the domain from being public before Nginx stops serving it", async () => {
    await removeDomainAction("srv", "app.example.com", idle, new FormData());
    expect(mocks.syncDomains).toHaveBeenCalledAfter(mocks.deleteDomain);
    expect(mocks.syncDomains).toHaveBeenCalledBefore(mocks.syncReverseProxyConfig);
  });

  it("should make the domain public again if it can't be removed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.syncReverseProxyConfig.mockRejectedValue(new Error("broken"));
    await removeDomainAction("srv", "app.example.com", idle, new FormData());
    expect(mocks.syncDomains).toHaveBeenCalledTimes(2);
  });

  it("should try the failed domains again", async () => {
    expect(await syncDomainsAction(idle, new FormData())).toEqual(success());
    expect(mocks.syncDomains).toHaveBeenCalledWith({ verify: true });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("should only take over the records that were shown", async () => {
    expect(await takeOverDomainAction("app.example.com", "A 203.0.113.1", idle, new FormData())).toEqual(success());
    expect(mocks.syncDomains).toHaveBeenCalledWith({
      takeover: { hostname: "app.example.com", records: "A 203.0.113.1" },
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("should reject invalid hostnames", async () => {
    expect(await add("*")).toEqual(failure("invalid_hostname"));
    expect(mocks.createDomain).not.toHaveBeenCalled();
  });

  it.each(["", "0", "65536", "80.5", "http"])("should reject the port \"%s\"", async port => {
    expect(await add("app", port)).toEqual({ status: "failure", fieldErrors: { port: [{ code: "invalid_port" }] } });
    expect(mocks.createDomain).not.toHaveBeenCalled();
  });

  it("should reject hostnames that are already taken", async () => {
    mocks.createDomain.mockReturnValue(false);
    expect(await add("app")).toEqual(failure("hostname_taken"));
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });

  it.each([null, { id: "srv", type: "system" }])("should not add domains to unknown and system services", async service => {
    mocks.getService.mockResolvedValue(service);
    expect(await add("app")).toEqual(failure("add_failed"));
    expect(mocks.createDomain).not.toHaveBeenCalled();
  });

  it("should remove a domain", async () => {
    expect(await removeDomainAction("srv", "app.example.com", idle, new FormData())).toEqual(success());
    expect(mocks.deleteDomain).toHaveBeenCalledWith({}, "srv", "app.example.com");
    expect(mocks.updateTag).toHaveBeenCalledWith("getSingleService(srv)");
  });

  it("should sync the link to nginx after a domain is removed", async () => {
    await removeDomainAction("srv", "app.example.com", idle, new FormData());
    expect(mocks.syncReverseProxyLinks).toHaveBeenCalledWith("srv");
    expect(mocks.syncReverseProxyLinks).toHaveBeenCalledAfter(mocks.deleteDomain);
  });

  it("should remove the domain even if the service can't be disconnected", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.syncReverseProxyLinks.mockRejectedValue(new Error("no docker"));
    expect(await removeDomainAction("srv", "app.example.com", idle, new FormData())).toEqual(success());
    expect(mocks.updateTag).toHaveBeenCalledWith("getSingleService(srv)");
  });

  it("should reload Nginx before the service is disconnected", async () => {
    await removeDomainAction("srv", "app.example.com", idle, new FormData());
    expect(mocks.syncReverseProxyConfig).toHaveBeenCalledAfter(mocks.deleteDomain);
    expect(mocks.syncReverseProxyConfig).toHaveBeenCalledBefore(mocks.syncReverseProxyLinks);
  });

  it("should keep the domain if Nginx can't be reloaded without it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.syncReverseProxyConfig.mockRejectedValue(new Error("broken"));
    expect(await removeDomainAction("srv", "app.example.com", idle, new FormData())).toEqual(failure("reload_failed"));
    expect(mocks.createDomain).toHaveBeenCalledWith({}, domain);
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });

  it("should report the domains that can't be removed", async () => {
    mocks.deleteDomain.mockResolvedValue(undefined);
    expect(await removeDomainAction("srv", "app.example.com", idle, new FormData())).toEqual(failure("remove_failed"));
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });

  it("should reject the users who are not the admin", async () => {
    mocks.getAccess.mockResolvedValue("member");
    await expect(add("app")).rejects.toThrow("403");
    await expect(removeDomainAction("srv", "app.example.com", idle, new FormData())).rejects.toThrow("403");
    await expect(syncDomainsAction(idle, new FormData())).rejects.toThrow("403");
    await expect(takeOverDomainAction("app.example.com", "", idle, new FormData())).rejects.toThrow("403");
    expect(mocks.syncDomains).not.toHaveBeenCalled();
    expect(mocks.createDomain).not.toHaveBeenCalled();
    expect(mocks.deleteDomain).not.toHaveBeenCalled();
  });
});
