import type { ServiceEnvironmentVariable } from "~/core/environment-variables";
import { encryptSecret } from "~/core/secrets";
import type database from "~/database";
import { environmentVariables as environmentVariablesTable } from "~/database/schema/environment-variables";
import { ports as portsTable } from "~/database/schema/ports";
import { serviceLinks } from "~/database/schema/service-links";
import { services } from "~/database/schema/services";
import { sharedVariableNames, sharedVariables as sharedVariablesTable } from "~/database/schema/shared-variables";
import { volumes as volumesTable } from "~/database/schema/volumes";
import type { NewServiceDTO } from "~/models/service";
import { getSecretContext } from "./getSecretContext";

/** A link to an existing service, so the new one has it before it's started for the first time */
export type NewServiceLink = {
  serviceId: string,
  /** Whether the new service inherits the shared variables of the linked one */
  inherits: boolean,
  /** The new names of the shared variables of the linked service, the others keep their key */
  names: { sharedVariableId: string, name: string }[],
};

export type CreateServiceOptions = NewServiceDTO & {
  ports?: { external: number, internal: number }[],
  environmentVariables?: ServiceEnvironmentVariable[],
  volumes?: { name: string, containerPath: string }[],
  sharedVariables?: { key: string, template: string }[],
  links?: NewServiceLink[],
};

export default function createService(db: typeof database, options: CreateServiceOptions) {
  const { ports, environmentVariables, volumes, sharedVariables, links, ...serviceData } = options;
  const serviceId = crypto.randomUUID();

  return db.transaction(tx => {
    const service = tx.insert(services).values({
      id: serviceId,
      ...serviceData,
    }).returning().get();

    if (ports && ports.length > 0) {
      tx.insert(portsTable).values(ports.map(p => ({
        serviceId: service.id,
        external: p.external,
        internal: p.internal,
      }))).run();
    }

    if (environmentVariables && environmentVariables.length > 0) {
      tx.insert(environmentVariablesTable).values(environmentVariables.map(env => ({
        serviceId: service.id,
        key: env.key,
        value: env.isSecret ? encryptSecret(env.value, getSecretContext(service.id, env.key)) : env.value,
        scope: env.scope,
        isSecret: env.isSecret,
      }))).run();
    }

    if (volumes && volumes.length > 0) {
      tx.insert(volumesTable).values(volumes.map(vol => ({
        id: crypto.randomUUID(),
        serviceId: service.id,
        name: vol.name,
        containerPath: vol.containerPath,
      }))).run();
    }

    if (sharedVariables && sharedVariables.length > 0) {
      tx.insert(sharedVariablesTable).values(sharedVariables.map(variable => ({
        serviceId: service.id,
        key: variable.key,
        template: variable.template,
      }))).run();
    }

    for (const link of links ?? []) {
      const linkId = crypto.randomUUID();
      // The pair is stored in order, and the linked service doesn't inherit from the new one
      const isServiceA = service.id < link.serviceId;
      tx.insert(serviceLinks).values({
        id: linkId,
        serviceAId: isServiceA ? service.id : link.serviceId,
        serviceBId: isServiceA ? link.serviceId : service.id,
        serviceAInherits: isServiceA && link.inherits,
        serviceBInherits: !isServiceA && link.inherits,
      }).run();
      if (link.names.length > 0) {
        tx.insert(sharedVariableNames).values(link.names.map(({ sharedVariableId, name }) => ({
          linkId,
          sharedVariableId,
          name,
        }))).run();
      }
    }

    return service;
  });
}
