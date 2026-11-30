#!/usr/bin/env bash
# Réinitialise la base locale de développement (NE JAMAIS lancer en production).
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL requis}"
case "$DATABASE_URL" in *localhost*|*127.0.0.1*) ;; *) echo "Refusé : base non locale." >&2; exit 1;; esac
psql "$DATABASE_URL" -q -c "drop schema public cascade; drop schema if exists drizzle cascade; create schema public;"
npx tsx scripts/migrate.ts
npx tsx scripts/seed.ts
