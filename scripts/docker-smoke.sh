#!/usr/bin/env sh
set -eu

image="nju-agent-harness-demo:local"
container="nju-agent-harness-demo-smoke"
port="${PORT:-3000}"

cleanup() {
  docker rm -f "$container" >/dev/null 2>&1 || true
}

trap cleanup EXIT INT TERM

docker build -t "$image" .
docker run --rm -d --name "$container" -e PORT="$port" -p "$port:$port" "$image"

until curl --fail --silent --show-error "http://127.0.0.1:$port/healthz" >/dev/null; do
  sleep 1
done

curl --fail --silent --show-error \
  -H 'content-type: application/json' \
  -d '{"scenarioId":"guardrail-block"}' \
  "http://127.0.0.1:$port/api/run-demo" >/dev/null
