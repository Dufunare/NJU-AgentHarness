#!/usr/bin/env sh
set -eu

image="nju-agent-harness-demo:local"
container="nju-agent-harness-demo-smoke"
port="${PORT:-3000}"
max_attempts=30

cleanup() {
  docker rm -f "$container" >/dev/null 2>&1 || true
}

trap cleanup EXIT INT TERM

docker build -t "$image" .
docker run --rm -d --name "$container" -e PORT="$port" -p "$port:$port" "$image"

health_status=""
attempt=1
while [ "$attempt" -le "$max_attempts" ]; do
  health_status="$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' "http://127.0.0.1:$port/healthz" || true)"
  if [ "$health_status" = "200" ]; then
    break
  fi
  attempt=$((attempt + 1))
  sleep 1
done

if [ "$health_status" != "200" ]; then
  printf 'Health check did not return HTTP 200 after %s attempts. Last status: %s\n' "$max_attempts" "$health_status" >&2
  exit 1
fi

curl --fail --silent --show-error \
  -H 'content-type: application/json' \
  -d '{"scenarioId":"guardrail-block"}' \
  "http://127.0.0.1:$port/api/run-demo" >/dev/null
