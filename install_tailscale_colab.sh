#!/usr/bin/env bash
set -euo pipefail

if command -v tailscale >/dev/null 2>&1 && command -v tailscaled >/dev/null 2>&1; then
  echo "Tailscale already installed: $(command -v tailscale)"
  tailscale version || true
  exit 0
fi

export DEBIAN_FRONTEND=noninteractive

if command -v sudo >/dev/null 2>&1; then
  SUDO="sudo"
else
  SUDO=""
fi

$SUDO apt-get update
$SUDO apt-get install -y --no-install-recommends ca-certificates curl
curl -fsSL https://tailscale.com/install.sh | sh

echo "Tailscale installed: $(command -v tailscale)"
tailscale version || true
