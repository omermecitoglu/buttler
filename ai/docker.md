# Docker Builds

Docker is the single source of truth for builds, nothing about them is stored in SQLite.

- Buttler labels the images it builds with `buttler.service-id`, `buttler.branch`, `buttler.commit` and `buttler.built-at` (`src/core/docker/labels.ts`).
- `getServiceBuilds(serviceId)` (`src/core/docker/builds.ts`) returns the builds of a service, the newest first:
  - `ready` builds are the labelled images.
  - `building` and `failed` builds come from the build history of BuildKit (`src/core/docker/build-history.ts`), which records the requested labels as `label:*` frontend attributes.
- BuildKit removes old records on its own, so failed builds are only listed for a limited time.
- Steps outside of the image build (cloning, deploying) are unknown to BuildKit. While they run, the service is marked as building in memory (`markServiceBuilding`), and their errors are only in the build log.
- The history is read through the `/grpc` endpoint of Docker. The endpoint is deprecated in favour of native gRPC over the Docker socket, which older Docker versions don't support.
- When the history is not available, only the `ready` builds are listed.

## Rollbacks and Old Images

- The "Deploy" button of a ready build deploys it again without building (`deployBuildAction`, `deployBuild` in `src/core/build.ts`). The image must be a build of the service, and the service must not be busy.
- A start or restart of a GitHub service (and so every recreation) deploys the build that its container runs, so a rollback is kept. Only when there is none it's the latest build. "Rebuild" builds the latest commit.
- After a build is deployed, `pruneServiceImages` (`src/core/docker/builds.ts`) keeps the newest `IMAGES_TO_KEEP` (5) images of the service, and never removes an image that a container uses. A failed cleanup is only logged, the next build does it.
- Images are removed by their tags, so an image that has others is only untagged, and by their ID if they have none (a newer build of the same commit took them). Docker refuses to remove an image that a container uses, also a stopped one, so nothing is forced.

## Build Triggers

- GitHub App webhooks are received at `/webhooks/github` (`src/app/webhooks/github/route.ts`). A push builds every service with the same repository and branch, after the response is sent.
- The "Rebuild" button of a GitHub service builds the latest commit of its branch (`triggerBuild`). It's ignored while the service is already being built.
- Builds of a service never overlap: pushes during a build share a single queued build, which clones the latest commit.

## Redeploys

- The "Redeploy" button of a Docker Hub service pulls its image and replaces the container (`redeployService`). The old container keeps running until the image is ready, and the service is marked as pulling until it's replaced.
- Builds and pulls go on after the response is sent, so the actions return what they led to (`ServiceActionOutcome`) instead of waiting. A failed pull is only written to the server log.
- The progress of a pull is kept in memory (`getServicePullProgress`) and streamed by `/api/services/[id]/pull/stream`. It's shown as two bars, the download and the extraction, on the service page and in the service list. Docker only knows the size of a layer once its download starts, so the totals grow and the bars can move back early on.
- A deploy always starts the new container, so "Rebuild" and "Redeploy" also start a stopped service.
- "Stop" stops the container and removes it (`stopServiceContainer`), also for the system services, so a stopped service has no container and its last logs aren't kept. Its start creates a new one, so it can't hold on to an image, a volume or an old network (#223). A container that crashes isn't stopped but restarted by Docker (`unless-stopped`), so it keeps its logs.

## Replacing Containers

- A deploy never removes the old container before the new one has started (`replaceServiceContainer` in `src/core/docker/status.ts`). Deploys, redeploys, starts, restarts and recreations all go through it.
- Container names are unique, so the new container is created as `buttler-service-<id>-next` and renamed when the old one is removed. While both exist, `matchContainerForService` prefers the one with the name of the service.
- A service without published ports or volumes switches without downtime: the new container starts while the old one runs, then the old one is stopped and removed.
- Two containers can't publish the same host port and shouldn't write to the same volume, so a service with either stops the old container right before the new one starts.
- If the new container can't be created, connected or started, it's removed and the service stays on the old container, which is started again if it was running.
- "Started" means Docker started it. A container that crashes afterwards is the fault of the app, Buttler doesn't roll it back.
- Once the new container runs, a failure to remove the old one or to rename the new one is only logged. The next deploy removes every other container of the service before it starts.
- A restart of a Docker Hub or GitHub service doesn't stop the container first, its start replaces it anyway.

## Exposed Ports

- The ports a service's image exposes (`EXPOSE`, including those of a base image) are read from Docker when a page renders, never stored (`getExposedPortsOfService` in `src/data/services.ts`). Only TCP ports are kept.
- The image is the latest build of a GitHub service, or the pulled image of a Docker Hub service. A missing image exposes nothing.
- The first exposed port is the default container port of a new domain, before the first port mapping. The port mappings editor offers the exposed ports that are not mapped yet.
- Port mappings are only applied when the container is created again. The port mappings editor offers to recreate it right away (`updateServiceAction` with `recreate`), otherwise they are applied by the next restart, start or deploy.

## Recreating Containers

- Docker can't change the ports, mounts, environment, networks or devices of an existing container, so a change of them only applies when it's created again. Every form with such a change offers to recreate the container right away: ports, storage mounts, environment variables, internet access, host devices, shared variables, link inheritance, removing a link and deleting a service.
- The checkbox is only offered while the container is running and not built or pulled (`getContainerState` in `src/utils/containerState.ts`). A stopped service gets the changes when it's started, and a build or a pull replaces the container anyway.
- All of them use `RecreateSubmit` (`src/components/services/RecreateSubmit.tsx`): the checkboxes are right before the submit button, with the help text that tells when the changes apply (`Recreate` in the dictionary). A new form with such a change must use it too.

## Deletion

- Only the admin can delete a service (`deleteServiceAction`), from the "Settings" tab of its page. System services can't be deleted, and neither can services that are being built or pulled, because they would be deployed again.
- The container, its own and link networks, the built images, the chosen volumes and the domains in the Nginx config are removed before the database row, so a deletion that fails can be tried again (`src/core/docker/removal.ts`).
- Containers are matched by the label or the `buttler-service-<id>` name only. `matchContainerForService` also matches by the service name, which may find an unrelated container.
- Volumes are kept, except the ones that are chosen in the dialog. The ones that other services or containers use are always kept. Stopped services have no container, so the `volumes` table is checked too (`getSharedVolumes`).
- Only the volumes that Buttler created can be chosen, and `removeVolumes` checks the label too.
- Docker Hub images are never removed, other containers may use them.

## Service Networks

- Services are isolated: a service container is never on the default `bridge` network, and never on a network with another service.
- Whether a service has internet access is the `internet_access` column of `services`. The create form requires a choice, existing services got internet access with the migration.
- Every service has its own network (`ensureServiceNetwork` in `src/core/docker/internet.ts`). With internet access it's a bridge network named `buttler-internet-<service id>` and labelled `buttler.network=internet`. Without it, it's an internal bridge network named `buttler-isolated-<service id>` and labelled `buttler.network=isolated`.
- Docker doesn't publish the ports of a container that is only on internal networks (link networks are internal too). So a service without internet access that publishes ports gets a bridge network that isn't internal, named `buttler-published-<service id>` and labelled `buttler.network=published`, with `com.docker.network.bridge.enable_ip_masquerade=false`. Its packets leave the host with the address of the network, so nothing outside answers them, but unlike an internal network, the container can reach the host.
- A deploy creates the container on that network (`NetworkMode`), because a container that is created without a network joins the default `bridge` network. The container stays on it: Docker can't start a container whose `NetworkMode` network is gone, also not after a stop or a restart of Docker (#223).
- `NetworkMode: "none"` is not used, a container with it can never join a network later (links).
- A change of internet access, or of whether the service publishes ports, is only applied when the container is created again. The settings form offers to recreate it right away (`updateInternetAccessAction`), otherwise it's applied by the next restart, start or deploy. The network of the other kind is removed after the old container (`removeServiceNetworks`).
- Older versions took a container without internet access off its internet network and removed it. Docker can't start these containers again, so they stay stopped after a restart of Docker until they are started or deployed in Buttler, which creates a new container.
- Containers that were created before keep the default `bridge` network until they are recreated.

## Host Devices

- A service can open the devices of the host of the kinds in its `devices` rows (`src/core/devices.ts`), only USB printers (`usb-printer`) so far. It's off by default, and every user can change it on the "Settings" tab of a service (`updateDevicesAction`).
- Docker's `Devices` (compose `devices:`) is not used: it copies the device when the container starts, so the container can't start while the device is unplugged, and doesn't see a device that is plugged in later.
- Instead, the `/dev` of the host is bind-mounted at `/host/dev` (`HOST_DEV_PATH`) with `rslave` propagation, so it doesn't replace the container's own `/dev` and the nodes of devices that are plugged in later show up in it. It always exists, so the start never fails.
- Device cgroup rules (`DeviceCgroupRules`) only allow the device numbers of each kind, the container can't open any other device of the host. USB printers (`usblp`) are the minors 0-15 of major 180 (`c 180:0 rwm` … `c 180:15 rwm`), `180:*` would also allow other USB devices such as `hiddev`. A rule can't have a range, so there is one per minor. Only using a device fails while it's unplugged.
- Symlinks that udev rules create on the host (`/dev/thermal-printer -> usb/lp0`) are relative, so they work under `/host/dev` too. The app is configured with the path under `/host/dev`.
- The `/dev` bind doesn't count as a volume for a deploy, a service with devices and nothing else still switches without downtime.
- A change of the devices is only applied when the container is created again. The settings form offers to recreate it right away, otherwise it's applied by the next restart, start or deploy.

## Service Links

- A link is the only way two services can reach each other. It's two-sided, Docker can't enforce a direction, and there is at most one link per pair (`service_links`, see `ai/database.md`).
- Every link has its own internal network (`src/core/docker/links.ts`), named `buttler-link-<link id>` and labelled `buttler.network=link` and `buttler.link-id`. Only the two containers are on it (and a replacement while one is deployed), and they reach each other by `buttler-service-<service id>`. It's the container name and also an alias on every link network, so the replacement is reached by it before it's renamed.
- Adding or removing a link connects or disconnects the containers right away (`syncLinkNetwork`). A link whose network can't be set up isn't kept, and a link whose network can't be removed is restored, because the services could still reach each other.
- A deploy connects the container to the networks of all its links (`connectLinkNetworks`), before the new container is created and again before it's started. While both are on the network, the alias resolves to both of them. A stopped service has no container, it's connected when it's started.
- A deletion removes the link networks before the database row, the links are deleted with it.
- `syncLinkNetworks` runs at startup, it connects every link again and removes the networks of the links that are gone.
- Only the containers of services are disconnected, a network that is used by an unrelated container is kept.
- Every user can add and remove links, on the "Links" tab of a service. System services can't be linked there, Nginx is linked by Buttler.
- Inherited variables (`ai/database.md`) are runtime-only. They are resolved when the service is loaded for a deploy (`getDeployableService`), and the container gets them before its own variables, which win.
- A change of shared variables, of inheritance or of a rename is only applied when the container is created again. The forms offer to recreate the affected running containers (`recreateRunningServices`), stopped services get it when they are started.
- Shared variables can be built from the variables of their service (`{env.NAME}`), so a change of those variables, a removed link and a deleted service also change what other services inherit. Their forms offer to recreate the running services that inherit (`getInheritingServiceIds`).
- The inheritance of all links of a service is saved together (`updateLinksInheritanceAction`), so its container is recreated at most once.

## Nginx Links

- Nginx reaches a service over a link, which it has while the service has at least one domain. The link is created with the first domain and removed with the last one.
- `syncReverseProxyLinks` (`src/core/docker/links.ts`) makes the links of Nginx match the domains in SQLite (`syncReverseProxyLinks` in `src/operations`), and syncs their networks. It runs after a domain is added or removed, for that service, and in `provisionReverseProxy` for all of them, at startup too. This connects a new Nginx container and removes leftovers.
- The links of Nginx are shown on the "Links" tab of a service, but they can't be removed there and the variables of Nginx can't be inherited (`removeLinkAction` and `updateLinkInheritanceAction` refuse links with a system service).
- A domain isn't added if its link can't be set up. A failed cleanup of a removed domain is only logged, and done by the next sync.
- A deploy needs nothing else, the container is connected to all of its links anyway.
- Older versions connected Nginx through ingress networks (`buttler-ingress-<service id>`, labelled `buttler.network=ingress`). `provisionReverseProxy` removes them after the config uses the links (`src/core/docker/ingress.ts`), a network that is used by an unrelated container is kept.

## Network Subnets

- Docker's default pools run out at about 30 networks, so every network that Buttler creates gets an explicit `/29` subnet (2 containers, their replacements and the gateway) from `10.213.0.0/16`, which is outside of Docker's default pools and of common LANs (`src/core/docker/networks.ts`).
- Always create networks with `createButtlerNetwork`. It picks the first subnet that no network of Docker or interface of the host overlaps, so the subnets of removed networks are reused. Nothing is stored in SQLite.
- Networks are created one after another, otherwise two of them could pick the same subnet.
- Networks that were created before (the tunnel network without a subnet) keep working until they are replaced.

## Nginx Config

- `generateProxyConfig` (`src/core/nginx-conf.ts`) generates `default.conf` from the domains in SQLite, with one server per hostname. The default server has the health check (`/healthz`), and answers unknown hostnames with a 404.
- `syncReverseProxyConfig` (`src/core/nginx.ts`) writes it, tests it with `nginx -t` and reloads Nginx. If that fails, the previous config is restored and the error is thrown. It runs after a domain is added or removed, and in `provisionReverseProxy`, at startup too.
- Nginx reads the config when it starts, so while it isn't running the config is only written, without a test or a reload. A domain change never starts Nginx.
- A domain change is undone if Nginx can't be reloaded. A domain that can't be removed is still served, so it stays in SQLite.
- `deleteFromReverseProxy` removes the domains of a service from the config right before its row is deleted. They are served again if the service is kept. The tunnel and the DNS records are cleaned up before, see `ai/cloudflare.md`.
- Changes run one after another, and read the domains when it's their turn.
- The upstream is the name of the service container (`buttler-service-<service id>`), which stays the same when the container is replaced, because the replacement has it as an alias on the link. It's in a variable and resolved by Docker (`127.0.0.11`), so a service that isn't running leads to a 502 instead of a config that can't be loaded. The answers are only cached for 5 seconds, because a new container can have a new IP.
- The dashboard is served at the domain that the admin sets on the settings page. Buttler runs on the host, so Nginx reaches it at `host.docker.internal`, on the port in `PORT`. The firewall of the host must let the Docker network reach that port, and Buttler must not only listen on the loopback interface.
- `host.docker.internal` is in the hosts file of the container (`ExtraHosts`). The embedded DNS of Docker isn't expected to know it, so it's not in a variable. `provisionReverseProxy` replaces the containers of older versions, which don't have it.
- Nginx publishes no ports, the Cloudflare tunnel is the only way to reach the domains from outside. The containers of older versions, which publish them, are replaced.
- The port of Buttler stays open on the host, for the installation and for the instances without a domain.
- GitHub only knows the address that was used for the installation. The settings page shows the URLs that have to be changed in the GitHub App.
- HTTPS ends at Cloudflare, so `X-Forwarded-Proto` is always `https`.

## Volumes

- Buttler labels the volumes it creates with `buttler.volume`, when a deploy creates them. Creating a volume that already exists doesn't change it, so volumes from outside never get the label.
- Volumes that Buttler created before the label look like they are from outside: they keep working and can still be attached by typing their name, but they are not listed and are never deleted with their service.
- A storage mount either types the name of a new volume, or picks one of the labelled volumes (`getVolumeOptions` in `src/data/services.ts`, read live from Docker).
- Volume names are passed to Docker as they are, so two services with the same name share one volume. The form warns with the names of the other services that mount it (`getVolumeUsers`), sharing is still allowed. Stopped services have no container, so this comes from the `volumes` table.
- Volumes that nothing uses are not listed or removed anywhere else.

## Container Logs

Logs are read live from Docker and never stored.

- `readContainerLogs` (`src/core/docker/logs.ts`) follows the logs of a container until it stops or the signal is aborted.
- `/api/services/[id]/logs/stream` sends them as server-sent events. A message is a batch of lines, and its ID is the timestamp of the last line, so a reconnecting browser only receives the newer lines.
- The stream ends with an `end` event when the container stops, or a `failure` event when the logs can't be read.
- Docker only separates stdout and stderr for the containers without a TTY. The output of a container with a TTY is treated as stdout.
- Buttler creates its containers without a TTY. The ones that were created with a TTY keep it until they are recreated.

## Build Logs

A build writes its output (clone, commit, BuildKit progress, deploy) to `logs/builds/<service id>.log` in the Buttler home, with the build secrets redacted (`openBuildLog` in `src/core/build-log.ts`). Every build appends to the same file, and the file is deleted with the service.

- Every build begins with a `[<ISO time>] Build started` line. `findLastBuildStart` searches the file backwards for the last one, so the view begins with the last build, and a build output can't fake it because BuildKit prefixes its lines with `#<step>`.
- `readBuildLog` follows the file (polling) while the service is marked as building (`isServiceBuilding`), and ends once it's not and the file is read to its end. The log is closed before the mark is removed, so nothing is missed.
- Only the last `MAX_INITIAL_BYTES` (1 MiB) of a larger build are sent at first. The browser keeps the last 5000 lines (`useBuildLog`).
- `/api/services/[id]/builds/log/stream` sends the lines as server-sent events. The ID of a message is the byte offset after its last line, so a reconnecting browser continues from there. A batch with `isNewBuild` begins a newer build, and the browser replaces its lines with it.
- The stream ends with an `end` event when the service isn't being built, or a `failure` event when the file can't be read. A missing file ends it without lines.
- The log is shown on the "Builds" tab (`BuildLog`), under the builds, because a build that fails before BuildKit (e.g. while cloning) is only in the log. It reconnects when the building state of the service changes.
