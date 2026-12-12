#!/bin/bash
# Boot script of the stedio-qdrant VM (PM-872; scripts/gcp/stedio-gcp qdrant). Container-Optimized OS: no package
# manager, Docker built in. The VM has no public address and no internet route: the image comes from our own registry
# and the API key from Secret Manager, both over Private Google Access. Runs at every boot; safe to run again.
set -euo pipefail
META=http://metadata.google.internal/computeMetadata/v1
attr() { curl -sf -H 'Metadata-Flavor: Google' "$META/instance/attributes/$1"; }
IMAGE="$(attr qdrant-image)"
SECRET="$(attr qdrant-secret)"
PROJECT="$(curl -sf -H 'Metadata-Flavor: Google' "$META/project/project-id")"
DATA=/mnt/disks/qdrant

# The data disk: formatted once (ext4), mounted at every boot. Snapshots of it are the backups.
DEV=/dev/disk/by-id/google-qdrant-data
blkid "$DEV" >/dev/null 2>&1 || mkfs.ext4 -m 0 -E lazy_itable_init=0,lazy_journal_init=0,discard "$DEV"
mkdir -p "$DATA"
mountpoint -q "$DATA" || mount -o discard,defaults "$DEV" "$DATA"
mkdir -p "$DATA/storage" "$DATA/snapshots"

# The API key: read with the VM's own identity (accessor on this one secret only), kept in memory, never on disk or in
# a log. Docker gets it through its environment.
TOKEN="$(curl -sf -H 'Metadata-Flavor: Google' "$META/instance/service-accounts/default/token" | sed -E 's/.*"access_token":"([^"]+)".*/\1/')"
KEY="$(curl -sf -H "Authorization: Bearer $TOKEN" \
  "https://secretmanager.googleapis.com/v1/projects/$PROJECT/secrets/$SECRET/versions/latest:access" |
  tr -d '\n ' | sed -E 's/.*"data":"([^"]+)".*/\1/' | base64 -d)"
[ -n "$KEY" ] || { echo "qdrant boot: no API key, not starting"; exit 1; }

export HOME=/var/lib/qdrant-boot
mkdir -p "$HOME"
docker-credential-gcr configure-docker --registries "${IMAGE%%/*}" >/dev/null
docker pull "$IMAGE" >/dev/null
docker rm -f qdrant >/dev/null 2>&1 || true
# The key must not be readable via `docker inspect` by anything but root; the VM has no other users or workloads.
QDRANT__SERVICE__API_KEY="$KEY" docker run -d --name qdrant --restart always \
  -p 6333:6333 \
  -v "$DATA/storage:/qdrant/storage" -v "$DATA/snapshots:/qdrant/snapshots" \
  -e QDRANT__SERVICE__API_KEY \
  -e QDRANT__TELEMETRY_DISABLED=true \
  -e QDRANT__LOG_LEVEL=WARN \
  --log-driver gcplogs \
  "$IMAGE" >/dev/null
unset KEY TOKEN
echo "qdrant boot: started"
