import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { describe, expect, it } from "vitest";
import { relations } from "~/database/relations";
import createService, { type CreateServiceOptions } from "./createService";
import getInheritedVariables from "./getInheritedVariables";
import getServiceLinks from "./getServiceLinks";
import getSharedVariables from "./getSharedVariables";

const client = new DatabaseSync(":memory:");
const db = drizzle({ client, relations });
migrate(db, { migrationsFolder: "drizzle" });

function create(name: string, options: Partial<CreateServiceOptions> = {}) {
  return createService(db, {
    name,
    type: "dockerhub",
    repository: "postgres",
    branch: "latest",
    internetAccess: false,
    ...options,
  }).id;
}

describe("createService", () => {
  it("should link the new service, so it inherits the renamed variables from the start", async () => {
    const databaseId = create("Database", { sharedVariables: [{ key: "DB_HOST", template: "{host}" }] });
    const cacheId = create("Cache", { sharedVariables: [{ key: "CACHE_HOST", template: "{host}" }] });
    const [variable] = await getSharedVariables(db, databaseId);

    const apiId = create("API", {
      links: [
        { serviceId: databaseId, inherits: true, names: [{ sharedVariableId: variable.id, name: "PGHOST" }] },
        { serviceId: cacheId, inherits: false, names: [] },
      ],
    });

    const links = await getServiceLinks(db, apiId);
    expect(links).toHaveLength(2);
    // The linked services don't inherit from the new one
    expect(links.every(link => (link.serviceAId === apiId ? !link.serviceBInherits : !link.serviceAInherits))).toBe(true);
    const inherited = await getInheritedVariables(db, apiId);
    expect(inherited.map(({ name, sourceServiceId }) => ({ name, sourceServiceId }))).toEqual([
      { name: "PGHOST", sourceServiceId: databaseId },
    ]);
  });

  it("should not create the service if a link can't be created", () => {
    expect(() => create("Orphan", { links: [{ serviceId: "missing", inherits: false, names: [] }] })).toThrow();
    expect(client.prepare("SELECT count(*) AS count FROM services WHERE name = 'Orphan'").get()).toEqual({ count: 0 });
  });
});
