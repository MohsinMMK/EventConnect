# EventConnect Rollback Strategy

> **Critical**: This document outlines procedures for safely rolling back deployments when issues are detected.

---

## Table of Contents

1. [Rollback Triggers](#rollback-triggers)
2. [Rollback Procedures](#rollback-procedures)
3. [Database Rollbacks](#database-rollbacks)
4. [Feature Flags](#feature-flags)
5. [Deployment Strategies](#deployment-strategies)
6. [Emergency Contacts](#emergency-contacts)

---

## Rollback Triggers

### Automatic Triggers

| Metric | Threshold | Action |
|--------|-----------|--------|
| Error Rate | > 5% for 2 minutes | Auto-rollback candidate |
| P95 Latency | > 2000ms for 5 minutes | Auto-rollback candidate |
| 5xx Rate | > 1% for 1 minute | Immediate rollback |
| Failed Payments | > 10% increase | Immediate rollback |

### Manual Triggers

- Critical bug discovered in production
- Data integrity issues
- Security vulnerability
- Feature not working as expected

### Decision Matrix

| Severity | Detection Time | Rollback Decision |
|----------|---------------|-------------------|
| Critical (P0) | < 15 min | Immediate rollback |
| High (P1) | < 30 min | Rollback if fix > 1 hour |
| Medium (P2) | < 2 hours | Fix forward preferred |
| Low (P3) | > 2 hours | Fix forward |

---

## Rollback Procedures

### Quick Rollback (Vercel)

```bash
# 1. List recent deployments
vercel list

# 2. Promote previous deployment
vercel promote <deployment-id>

# 3. Verify rollback
# - Check health endpoint
# - Monitor error rates in Sentry
# - Verify key user flows
```

### Full Rollback Procedure

```bash
# STEP 1: Assess the situation
# - Confirm issue is deployment-related
# - Check error logs in Sentry
# - Identify scope of impact

# STEP 2: Notify team
# - Post in #incidents channel
# - Update status page if customer-facing
# - Page on-call if P0/P1

# STEP 3: Execute rollback
# Get the previous production deployment
git log --oneline -10

# Tag the rollback point
git tag rollback-$(date +%Y%m%d-%H%M%S)

# Deploy previous version
vercel --prod

# STEP 4: Verify rollback
# Run health checks
curl https://api.eventconnect.app/api/health

# Check error rates
curl -H "X-Metrics-API-Key: $METRICS_API_KEY" \
  https://api.eventconnect.app/api/metrics

# STEP 5: Monitor
# Watch for 15-30 minutes
# Confirm error rates return to baseline

# STEP 6: Post-incident
# Document in incident log
# Schedule post-mortem if P0/P1
```

### Vercel Dashboard Rollback

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Select EventConnect project
3. Navigate to "Deployments" tab
4. Find the last known good deployment
5. Click "..." menu → "Promote to Production"
6. Confirm the promotion
7. Monitor the deployment

---

## Database Rollbacks

### Important: Database rollbacks are DESTRUCTIVE

> ⚠️ **Warning**: Rolling back database migrations can result in data loss. Always backup before proceeding.

### Pre-Rollback Checklist

- [ ] Database backup created
- [ ] Impact assessment completed
- [ ] Team notified
- [ ] Maintenance window scheduled (if needed)

### Database Backup

```bash
# Create backup using Supabase CLI
supabase db dump -f backup-$(date +%Y%m%d-%H%M%S).sql

# Or using pg_dump
gpg_dump $DATABASE_URL > backup-$(date +%Y%m%d-%H%M%S).sql
```

### Rollback Migrations

```bash
# Using Supabase CLI
# View migration status
supabase migration list

# Revert last migration
supabase migration repair --status reverted 001_migration_name

# Or manually apply down migration
psql $DATABASE_URL < supabase/migrations/001_migration_name_down.sql
```

### Common Database Rollback Scenarios

#### Schema Change Rollback

```sql
-- Example: Rollback column addition
ALTER TABLE bookings DROP COLUMN IF EXISTS new_field;

-- Example: Rollback table creation
DROP TABLE IF EXISTS new_table CASCADE;
```

#### Data Migration Rollback

```sql
-- Example: Restore from backup table
BEGIN;
  -- Restore data
  INSERT INTO original_table SELECT * FROM backup_table;
  
  -- Verify row counts match
  SELECT count(*) FROM original_table;
  SELECT count(*) FROM backup_table;
  
  -- Drop backup if verified
  DROP TABLE backup_table;
COMMIT;
```

---

## Feature Flags

### Using PostHog Feature Flags

Feature flags allow gradual rollouts and instant rollbacks without redeployment.

```typescript
// Check if feature is enabled
if (isFeatureEnabled("new-checkout-flow")) {
  return <NewCheckoutFlow />;
}
return <OldCheckoutFlow />;
```

### Feature Flag Rollback

1. Go to [PostHog Dashboard](https://app.posthog.com)
2. Navigate to "Feature Flags"
3. Find the flag to disable
4. Set rollout to 0% or disable entirely
5. Changes take effect immediately

### Emergency Feature Disable

```bash
# Using PostHog API
curl -X PATCH \
  "https://app.posthog.com/api/projects/$PROJECT_ID/feature_flags/$FLAG_KEY" \
  -H "Authorization: Bearer $POSTHOG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "active": false
  }'
```

### Recommended Feature Flags

| Flag | Purpose | Default |
|------|---------|---------|
| `new-payment-flow` | New Stripe integration | false |
| `enhanced-search` | Improved vendor search | false |
| `realtime-messages` | Supabase realtime for messages | true |
| `beta-features` | Beta user features | false |
| `maintenance-mode` | Site maintenance mode | false |

---

## Deployment Strategies

### Blue-Green Deployment

Vercel provides automatic blue-green deployments:

1. New deployment (green) is built
2. Health checks run against green
3. If healthy, traffic switches to green
4. Old deployment (blue) is kept for instant rollback

### Canary Deployment

For risky changes, use staged rollout:

```javascript
// Example: Route 5% of traffic to new version
// (handled by Vercel percentage-based routing)
```

Vercel steps:
1. Deploy to preview
2. Promote to production with 5% traffic
3. Monitor for 30 minutes
4. Increase to 25%, 50%, 100%

### Staged Rollout Schedule

| Phase | Traffic % | Duration | Criteria to Advance |
|-------|-----------|----------|---------------------|
| 1 | 5% | 30 min | Error rate < 0.1% |
| 2 | 25% | 1 hour | No new error types |
| 3 | 50% | 2 hours | P95 latency < 500ms |
| 4 | 100% | - | Monitor for 24 hours |

### Rollback at Each Stage

If issues detected during staged rollout:

```bash
# Immediately reduce traffic to 0%
vercel --prod --meta trafficPercent=0

# Or rollback to previous version
vercel promote <previous-deployment-id>
```

---

## Emergency Contacts

### Immediate Response Team

| Role | Primary | Secondary | Escalation |
|------|---------|-----------|------------|
| On-Call Engineer | PagerDuty | Tech Lead | Engineering Manager |
| Database Admin | DBA Team | Tech Lead | CTO |
| Security | Security Lead | CTO | CEO |

### External Vendors

| Service | Emergency Contact | Response SLA |
|---------|-------------------|--------------|
| Vercel | support@vercel.com | 1 hour (Enterprise) |
| Supabase | support@supabase.io | 2 hours |
| Stripe | Emergency: +1-888-963-8442 | 4 hours |

---

## Rollback Decision Tree

```
                    Issue Detected
                          │
            ┌─────────────┼─────────────┐
            ↓             ↓             ↓
        Critical       High           Medium/Low
            │             │             │
            ↓             ↓             ↓
    ┌───────────────┐   │         Fix Forward
    │ Immediate     │   ↓
    │ Rollback      │ Rollback if
    └───────────────┘ fix > 1 hour
                          │
                          ↓
                   ┌──────────────┐
                   │ Execute      │
                   │ Rollback     │
                   └──────────────┘
                          │
            ┌─────────────┼─────────────┐
            ↓             ↓             ↓
       Vercel       Database      Feature Flag
       Deploy       Rollback      Disable
```

---

## Post-Rollback Checklist

- [ ] Service health verified (`/api/health` returns 200)
- [ ] Error rates normalized (check Sentry)
- [ ] Key user flows tested (booking, payment, search)
- [ ] Team notified of rollback completion
- [ ] Incident documented
- [ ] Post-mortem scheduled (if P0/P1)
- [ ] Fix developed and tested
- [ ] New deployment planned

---

## Appendix: Rollback Scripts

### Automated Health Check

```bash
#!/bin/bash
# health-check.sh

URL="https://api.eventconnect.app/api/health"
TIMEOUT=10

response=$(curl -s -o /dev/null -w "%{http_code}" --max-time $TIMEOUT $URL)

if [ "$response" -eq 200 ]; then
  echo "✓ Health check passed"
  exit 0
else
  echo "✗ Health check failed (HTTP $response)"
  exit 1
fi
```

### Quick Rollback Script

```bash
#!/bin/bash
# rollback.sh

echo "Starting rollback..."

# Get previous deployment
PREV_DEPLOYMENT=$(vercel list --meta production 2>/dev/null | head -2 | tail -1 | awk '{print $1}')

if [ -z "$PREV_DEPLOYMENT" ]; then
  echo "Error: Could not find previous deployment"
  exit 1
fi

echo "Rolling back to: $PREV_DEPLOYMENT"

# Execute rollback
vercel promote "$PREV_DEPLOYMENT"

echo "Rollback complete. Monitoring..."

# Wait and check health
sleep 30
./health-check.sh
```

---

*Last updated: 2026-02-18*
*Version: 1.0*
