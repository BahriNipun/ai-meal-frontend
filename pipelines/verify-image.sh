#!/usr/bin/env bash
set -euo pipefail
image=${1:?expected image ID}
[[ "$image" =~ ^sha256:[a-f0-9]{64}$ ]]
here=$(cd "$(dirname "$0")" && pwd)
network="meal-web-$(cat /proc/sys/kernel/random/uuid)"
web="$network-web"
api="$network-api"
cleanup() {
  if (( $? != 0 )); then
    docker logs "$web" || true
    docker logs "$api" || true
  fi
  docker rm -f "$web" "$api" >/dev/null || true
  docker network rm "$network" >/dev/null || true
}
docker network create --internal "$network"
trap cleanup EXIT
docker run -d --name "$api" --network "$network" --network-alias api \
  -v "$here/smoke.py:/smoke.py:ro" python:3.11-alpine python /smoke.py serve
docker run -d --name "$web" --network "$network" --network-alias web \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,size=64m --cap-drop ALL \
  --security-opt no-new-privileges=true -e MEAL_API_UPSTREAM=api:8080 "$image"
[[ "$(docker inspect --format '{{.Image}}' "$web")" == "$image" ]]
[[ "$(docker exec "$web" id -u)" == 10001 ]]
docker exec "$api" python /smoke.py http://web:8080
