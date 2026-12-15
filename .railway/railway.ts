import { defineRailway, image, project, redis, service, volume } from "railway/iac";

export default defineRailway(() => {
  const Redis = redis("Redis", { region: "us-east4-eqdc4a" });
  Redis.deploy = { ipv6EgressEnabled: true, limitOverride: { containers: { cpu: 1, memoryBytes: 1000000000 } }, multiRegionConfig: { "us-east4-eqdc4a": { numReplicas: 1 } }, startCommand: "/bin/sh -c \"rm -rf $RAILWAY_VOLUME_MOUNT_PATH/lost+found/ && exec docker-entrypoint.sh redis-server --requirepass $REDIS_PASSWORD --save 60 1 --dir $RAILWAY_VOLUME_MOUNT_PATH\"" };
  Redis.networking = { privateNetworkEndpoint: "redis" };
  const redisVolumeCO6D = volume("redis-volume-CO6D", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "us-east4-eqdc4a", sizeMB: 5000 });
  const web = service("web", {
    source: image("keygen/api:v1.7.5@sha256:278c5db64340d23a0b5b594aa101afa76668e93c550b4dad395e2119b1914031"),
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "/Dockerfile" },
    healthcheck: "/v1/health",
    healthcheckTimeout: 300,
    preDeploy: [],
    replicas: { "us-east4-eqdc4a": 1 },
    deploy: { drainingSeconds: 30, ipv6EgressEnabled: true, limitOverride: { containers: { cpu: 1, memoryBytes: 1000000000 } }, overlapSeconds: 20, preDeployTimeoutSeconds: 1800 },
    domains: ["keygen.badgeify.app", "keygen.techflow.studio"],
  });
  const worker = service("worker", {
    source: image("keygen/api:v1.7.5@sha256:278c5db64340d23a0b5b594aa101afa76668e93c550b4dad395e2119b1914031"),
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "/Dockerfile" },
    start: "/app/scripts/entrypoint.sh worker",
    replicas: { "us-east4-eqdc4a": 1 },
    deploy: { drainingSeconds: 30, ipv6EgressEnabled: true, limitOverride: { containers: { cpu: 0.5, memoryBytes: 500000000 } } },
  });

  return project("keygen-api", {
    variables: { managed: false },
    resources: [web, Redis, worker, redisVolumeCO6D],
  });
});
