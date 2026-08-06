#!/bin/sh
# =============================================================================
# agent-cron — in-container scheduler for the personal finance agent.
# =============================================================================
# Minute-tick loop (busybox-compatible). Every step logs and never kills
# the loop. Schedule:
#   every  5 min → seed-price-alerts.mjs
#   every 10 min → seed-urgent-news.mjs (LLM triage of fresh stories)
#   every 30 min → warm the finance news accumulator (digest API on the
#                  worldmonitor container), then seed-digest-notifications.mjs
#                  (hourly is enforced by isDue()), then seed-market-quotes.mjs
#   daily 08:0x local (AGENT_TZ) → seed-portfolio.mjs  (P&L morning message)
#   daily 22:3x local (AGENT_TZ) → seed-radar-opportunities.mjs
#
# Env:
#   WM_INTERNAL_URL   base URL of the worldmonitor container
#                     (default http://worldmonitor:8080)
#   DIGEST_VARIANT    variant to warm (default finance)
#   DIGEST_LANG       accumulator language (default en — prose language is
#                     controlled separately by BRIEF_OUTPUT_LANGUAGE)
#   AGENT_TZ          local timezone for the daily jobs (default Europe/Rome)
# =============================================================================

WM_URL="${WM_INTERNAL_URL:-http://worldmonitor:8080}"
VARIANT="${DIGEST_VARIANT:-finance}"
LANG_CODE="${DIGEST_LANG:-en}"
AGENT_TZ="${AGENT_TZ:-Europe/Rome}"

echo "[cron-loop] Starting (warm target: ${WM_URL}, variant: ${VARIANT})"

run_step() {
  name="$1"; shift
  echo "[cron-loop] ${name} start $(date -u +%FT%TZ)"
  "$@" || echo "[cron-loop] ${name} FAILED (exit $?)"
  echo "[cron-loop] ${name} done  $(date -u +%FT%TZ)"
}

while true; do
  MIN=$(date -u +%M)
  MOD5=$((10#$MIN % 5))
  MOD10=$((10#$MIN % 10))
  MOD30=$((10#$MIN % 30))
  # Local wall-clock in the agent's timezone (DST-safe via TZ database).
  LOCAL_HM=$(TZ="$AGENT_TZ" date +%H%M)

  if [ "$MOD5" -eq 0 ]; then
    run_step "price-alerts" node scripts/seed-price-alerts.mjs
  fi

  if [ "$MOD10" -eq 0 ]; then
    run_step "urgent-news" node scripts/seed-urgent-news.mjs
  fi

  if [ "$MOD30" -eq 0 ]; then
    # Warm the server-side news accumulator so the digest has stories.
    run_step "digest-warm" sh -c \
      "wget -q -T 60 -O /dev/null '${WM_URL}/api/news/v1/list-feed-digest?variant=${VARIANT}&lang=${LANG_CODE}' || \
       wget -q -T 60 -O /dev/null '${WM_URL}/api/news/v1/list-feed-digest?variant=${VARIANT}'"
    run_step "digest" node scripts/seed-digest-notifications.mjs
    run_step "market-quotes" node scripts/seed-market-quotes.mjs
  fi

  # Daily jobs: fire inside a 5-minute window so a slow prior step can't
  # skip the tick entirely. The scripts are idempotent per day.
  case "$LOCAL_HM" in
    080[0-4])
      if [ "${LAST_PORTFOLIO_DAY:-}" != "$(TZ="$AGENT_TZ" date +%F)" ]; then
        LAST_PORTFOLIO_DAY=$(TZ="$AGENT_TZ" date +%F)
        run_step "portfolio" node scripts/seed-portfolio.mjs
      fi
      ;;
    223[0-4])
      if [ "${LAST_RADAR_DAY:-}" != "$(TZ="$AGENT_TZ" date +%F)" ]; then
        LAST_RADAR_DAY=$(TZ="$AGENT_TZ" date +%F)
        run_step "radar" node scripts/seed-radar-opportunities.mjs
      fi
      ;;
  esac

  sleep 60
done
