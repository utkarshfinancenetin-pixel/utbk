#!/usr/bin/env bash
# Zero-downtime-friendly deploy script for Utkarsh Finance (test | prod)
# Usage: ./deploy.sh <test|prod> <image-tag>
set -euo pipefail

ENV_NAME="${1:?Usage: deploy.sh <test|prod> <image-tag>}"
IMAGE_TAG="${2:?Usage: deploy.sh <test|prod> <image-tag>}"

if [[ "$ENV_NAME" != "test" && "$ENV_NAME" != "prod" ]]; then
  echo "Invalid environment: $ENV_NAME (must be test or prod)"
  exit 1
fi

BASE_DIR="/opt/utkarsh/${ENV_NAME}"
ENV_FILE="${BASE_DIR}/.env"
COMPOSE_FILE="/opt/utkarsh/repo/infra/compose/docker-compose.prod.yml"
PROJECT_NAME="utkarsh-${ENV_NAME}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing env file: $ENV_FILE"
  exit 1
fi

echo "==> Deploying ${PROJECT_NAME} with tag ${IMAGE_TAG}"
docker network inspect utkarsh-edge >/dev/null 2>&1 || docker network create utkarsh-edge

export IMAGE_TAG
export ENV_FILE_PATH="$ENV_FILE"

docker compose -p "$PROJECT_NAME" --env-file "$ENV_FILE" -f "$COMPOSE_FILE" pull
docker compose -p "$PROJECT_NAME" --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --remove-orphans

echo "==> Waiting for API health..."
for i in $(seq 1 30); do
  if docker exec "${PROJECT_NAME}-api-1" wget -q -O /dev/null http://127.0.0.1:4000/api/v1/health/ready 2>/dev/null; then
    echo "==> API healthy!"
    break
  fi
  if [[ "$i" -eq 30 ]]; then
    echo "API failed readiness check!"
    docker logs --tail 60 "${PROJECT_NAME}-api-1"
    exit 1
  fi
  sleep 2
done

echo "==> Pruning dangling images..."
docker image prune -f >/dev/null || true
echo "==> Deploy complete: ${PROJECT_NAME} (${IMAGE_TAG})"
