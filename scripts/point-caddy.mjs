import { execFileSync } from "node:child_process";

const host = process.env.UPWORK_PUBLIC_HOST || "upwork.jobapplicationtracking.tech";
const dial = process.env.UPWORK_UPSTREAM || "127.0.0.1:3010";
const base = process.env.CADDY_ADMIN || "http://127.0.0.1:2019";

function curl(args) {
  return execFileSync("curl", ["-fsS", ...args], { encoding: "utf8" });
}

const routes = JSON.parse(curl([`${base}/config/apps/http/servers/srv0/routes`]));
const index = routes.findIndex((route) =>
  (route.match || []).some((match) => (match.host || []).includes(host)),
);
if (index < 0) {
  console.error(`Caddy has no site for ${host}`);
  process.exit(1);
}

const dials = [];
function collect(node) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collect(item);
    return;
  }
  if (node.handler === "reverse_proxy" && Array.isArray(node.upstreams)) {
    for (const upstream of node.upstreams) dials.push(upstream.dial);
  }
  for (const value of Object.values(node)) collect(value);
}
collect(routes[index]);
if (dials.length === 1 && dials[0] === dial) process.exit(0);

function retarget(node) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) retarget(item);
    return;
  }
  if (node.handler === "reverse_proxy" && Array.isArray(node.upstreams)) {
    for (const upstream of node.upstreams) upstream.dial = dial;
  }
  for (const value of Object.values(node)) retarget(value);
}
retarget(routes[index]);

curl([
  "-X",
  "PUT",
  "-H",
  "Content-Type: application/json",
  "--data",
  JSON.stringify(routes[index]),
  `${base}/config/apps/http/servers/srv0/routes/${index}`,
]);
console.log(`Pointed ${host} at ${dial}`);
