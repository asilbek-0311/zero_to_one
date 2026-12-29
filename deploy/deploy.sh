#!/usr/bin/env bash
# Start an image that is already loaded on the server: deploy.sh <tag>.
# If it does not become healthy, the previous one is started again.
set -euo pipefail
cd "$(dirname "$0")"

tag="${1:?usage: deploy.sh <tag>}"
[[ "$tag" =~ ^[0-9a-f]{40}$ ]] || { echo "Not a commit id: $tag" >&2; exit 1; }
previous="$(cat current-tag 2>/dev/null || true)"

start() { IMAGE_TAG="$1" docker compose up -d --wait --wait-timeout 120 --remove-orphans; }

if ! start "$tag"; then
  IMAGE_TAG="$tag" docker compose logs --tail 50 joyband-app >&2 || true
  [ -z "$previous" ] || start "$previous"
  echo "Deploy failed; running: ${previous:-nothing}" >&2
  exit 1
fi
echo "$tag" > current-tag

# Keep this image and the one before it, for a quick rollback.
docker image ls joyband-app --format '{{.Tag}}' | while read -r old; do
  [ "$old" = "$tag" ] || [ "$old" = "$previous" ] || docker image rm "joyband-app:$old" || true
done
echo "Deployed $tag"
