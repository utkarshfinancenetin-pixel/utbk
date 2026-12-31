#!/usr/bin/env bash
set -euo pipefail

CONTAINER="${POSTGRES_CONTAINER:-utkarsh-postgres}"
PG_USER="${POSTGRES_USER:-utkarsh}"
SRC_DB="${POSTGRES_DB:-utkarsh_finance}"
DRILL_DB="${RESTORE_DRILL_DB:-utkarsh_restore_drill}"
DUMP_PATH="/tmp/utkarsh_backup_drill.dump"

echo "[1/4] Dumping ${SRC_DB} inside ${CONTAINER}..."
docker exec "$CONTAINER" pg_dump -U "$PG_USER" -d "$SRC_DB" -Fc -f "$DUMP_PATH"

echo "[2/4] Creating fresh drill database ${DRILL_DB}..."
docker exec "$CONTAINER" dropdb -U "$PG_USER" --if-exists "$DRILL_DB"
docker exec "$CONTAINER" createdb -U "$PG_USER" "$DRILL_DB"

echo "[3/4] Restoring backup into ${DRILL_DB}..."
docker exec "$CONTAINER" pg_restore -U "$PG_USER" -d "$DRILL_DB" "$DUMP_PATH"

echo "[4/4] Reconciling canonical row counts..."
SRC_COUNTS=$(docker exec "$CONTAINER" psql -U "$PG_USER" -d "$SRC_DB" -t -A -c "SELECT (SELECT COUNT(*) FROM users) || ':' || (SELECT COUNT(*) FROM leads) || ':' || (SELECT COUNT(*) FROM applications) || ':' || (SELECT COUNT(*) FROM support_tickets);")
DRILL_COUNTS=$(docker exec "$CONTAINER" psql -U "$PG_USER" -d "$DRILL_DB" -t -A -c "SELECT (SELECT COUNT(*) FROM users) || ':' || (SELECT COUNT(*) FROM leads) || ':' || (SELECT COUNT(*) FROM applications) || ':' || (SELECT COUNT(*) FROM support_tickets);")

echo "Source counts (users:leads:apps:tickets):   $SRC_COUNTS"
echo "Restored counts (users:leads:apps:tickets): $DRILL_COUNTS"

docker exec "$CONTAINER" rm -f "$DUMP_PATH"
docker exec "$CONTAINER" dropdb -U "$PG_USER" --if-exists "$DRILL_DB"

if [ "$SRC_COUNTS" != "$DRILL_COUNTS" ]; then
  echo "ERROR: Row count mismatch after restore!"
  exit 1
fi

echo "SUCCESS: PostgreSQL backup & restore drill verified with zero count drift."
