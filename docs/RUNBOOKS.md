# EventConnect Runbooks

> **Quick Reference**: This document contains operational procedures for common incidents and routine maintenance tasks.

---

## Table of Contents

1. [Incident Response Overview](#incident-response-overview)
2. [System Health Checks](#system-health-checks)
3. [Common Issues](#common-issues)
4. [Escalation Procedures](#escalation-procedures)
5. [Contact Information](#contact-information)

---

## Incident Response Overview

### Severity Levels

| Level | Description | Response Time | Examples |
|-------|-------------|---------------|----------|
| P0 - Critical | Complete service outage | 15 minutes | Payment system down, database unavailable |
| P1 - High | Major functionality impaired | 30 minutes | Booking corruption, vendor suspension failures |
| P2 - Medium | Partial functionality affected | 2 hours | UI errors, slow response times |
| P3 - Low | Minor issues | 24 hours | Analytics failures, non-critical bugs |

### Incident Response Flow

```
1. DETECT → Alert fires or issue reported
2. ACKNOWLEDGE → On-call engineer acknowledges within SLA
3. ASSESS → Determine severity and impact
4. MITIGATE → Apply immediate fix or workaround
5. RESOLVE → Confirm service is restored
6. POST-MORTEM → Document within 24 hours (P0/P1)
```

---

## System Health Checks

### Quick Health Check

```bash
# Check API health
curl https://api.eventconnect.app/api/health

# Check metrics
curl -H "X-Metrics-API-Key: $METRICS_API_KEY" \
  https://api.eventconnect.app/api/metrics
```

### Database Health Check

```sql
-- Check active connections
SELECT count(*) as active_connections 
FROM pg_stat_activity 
WHERE state = 'active';

-- Check for long-running queries
SELECT pid, now() - query_start as duration, query 
FROM pg_stat_activity 
WHERE state != 'idle' 
  AND now() - query_start > interval '5 minutes';

-- Check table sizes
SELECT schemaname, tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) 
FROM pg_tables 
WHERE schemaname = 'public' 
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### Supabase Health

1. Check Supabase Dashboard: https://app.supabase.io
2. Review Edge Function logs
3. Check database metrics

### Stripe Health

1. Check Stripe Status: https://status.stripe.com
2. Check Stripe Dashboard for failed payments
3. Review webhook delivery logs

---

## Common Issues

### 1. Payment Processing Failures

**Symptoms:**
- Payment intents failing to create
- Charges not completing
- Webhook errors in Stripe dashboard

**Immediate Actions:**

```bash
# Check Stripe webhook status
curl https://api.stripe.com/v1/webhook_endpoints \
  -u "$STRIPE_SECRET_KEY:"

# Check recent failed payments
curl "https://api.stripe.com/v1/charges?status=failed" \
  -u "$STRIPE_SECRET_KEY:"
```

**Common Causes:**
- Webhook endpoint misconfigured
- Stripe API key expired/invalid
- Insufficient funds on customer's card
- 3D Secure authentication failure

**Resolution Steps:**

1. **Verify webhook configuration:**
   - Check endpoint URL is correct
   - Ensure webhook secret is configured
   - Verify all required events are subscribed

2. **Check API keys:**
   ```bash
   # Test API connectivity
   curl https://api.stripe.com/v1/account \
     -u "$STRIPE_SECRET_KEY:"
   ```

3. **Review payment logs:**
   ```sql
   -- Check recent payment attempts
   SELECT * FROM payments 
   WHERE status = 'failed' 
   AND created_at > now() - interval '1 hour'
   ORDER BY created_at DESC;
   ```

4. **If widespread failure:**
   - Enable maintenance mode
   - Notify customers via status page
   - Contact Stripe support if needed

---

### 2. Database Connectivity Issues

**Symptoms:**
- API returning 500/503 errors
- Connection timeout errors in logs
- Supabase dashboard showing high latency

**Immediate Actions:**

```bash
# Test database connectivity
psql $DATABASE_URL -c "SELECT 1;"

# Check connection pool status
# (via Supabase dashboard or SQL)
```

**Common Causes:**
- Connection pool exhausted
- Database under heavy load
- Network connectivity issues
- Supabase maintenance window

**Resolution Steps:**

1. **Check connection count:**
   ```sql
   SELECT count(*) from pg_stat_activity;
   ```

2. **Kill long-running idle connections:**
   ```sql
   SELECT pg_terminate_backend(pid) 
   FROM pg_stat_activity 
   WHERE state = 'idle' 
   AND state_change < now() - interval '1 hour';
   ```

3. **If database is slow:**
   - Check for missing indexes
   - Review slow query logs
   - Consider read replicas for analytics

4. **If Supabase is down:**
   - Check https://status.supabase.com
   - Enable maintenance mode
   - Contact Supabase support

---

### 3. High Error Rate

**Symptoms:**
- Error rate > 1% in Sentry
- Multiple alert notifications
- Users reporting issues

**Immediate Actions:**

1. **Check Sentry for error patterns:**
   - https://sentry.io/organizations/eventconnect/issues/

2. **Identify affected routes:**
   ```bash
   # Check error distribution by endpoint
   curl -H "X-Metrics-API-Key: $METRICS_API_KEY" \
     https://api.eventconnect.app/api/metrics | jq '.metrics'
   ```

**Common Causes:**
- Recent deployment issue
- Database schema mismatch
- External API failure
- Memory/CPU exhaustion

**Resolution Steps:**

1. **Check recent deployments:**
   ```bash
   # Review Vercel deployments
   vercel --version
   vercel list
   ```

2. **If deployment caused issue:**
   - Follow rollback procedure (see ROLLBACK.md)
   - Monitor error rate after rollback

3. **If database issue:**
   - Check for pending migrations
   - Verify schema consistency

4. **If resource exhaustion:**
   - Scale up Vercel functions
   - Check for memory leaks
   - Review database query efficiency

---

### 4. Vendor Suspension Issues

**Symptoms:**
- Vendors unable to respond to requests
- Suspended vendors still appearing in search
- Penalty calculations incorrect

**Resolution Steps:**

1. **Check vendor status:**
   ```sql
   SELECT id, name, is_suspended, suspended_at, suspension_reason
   FROM vendors
   WHERE id = 'vendor-id-here';
   ```

2. **Verify suspension rules:**
   - Check reliability score calculation
   - Review penalty ledger entries
   - Verify suspension automation is running

3. **Manual suspension (if needed):**
   ```sql
   UPDATE vendors 
   SET is_suspended = true, 
       suspended_at = now(),
       suspension_reason = 'manual_review'
   WHERE id = 'vendor-id-here';
   ```

---

### 5. Booking State Corruption

**Symptoms:**
- Bookings in invalid state
- State machine transitions failing
- Payment/booking status mismatch

**Resolution Steps:**

1. **Identify affected bookings:**
   ```sql
   -- Find bookings with inconsistent state
   SELECT b.id, b.status, p.status as payment_status
   FROM bookings b
   LEFT JOIN payments p ON p.booking_id = b.id
   WHERE (b.status = 'PAID' AND p.status != 'succeeded')
      OR (b.status = 'PENDING' AND p.status = 'succeeded');
   ```

2. **Manual state correction (ADMIN ONLY):**
   ```sql
   -- Example: Mark booking as completed
   UPDATE bookings
   SET status = 'COMPLETED',
       updated_at = now()
   WHERE id = 'booking-id-here';
   ```

3. **Create ledger entry for audit:**
   ```sql
   INSERT INTO booking_state_changes (booking_id, from_status, to_status, reason, changed_by)
   VALUES ('booking-id', 'PAID', 'COMPLETED', 'manual_correction', 'admin-id');
   ```

---

### 6. Message Delivery Issues

**Symptoms:**
- Messages not appearing in real-time
- Notifications not sending
- Message history incomplete

**Resolution Steps:**

1. **Check Supabase Realtime status**
2. **Verify notification queue:**
   ```sql
   SELECT * FROM notifications 
   WHERE status = 'pending' 
   AND created_at < now() - interval '5 minutes';
   ```

3. **Clear stuck notifications:**
   ```sql
   UPDATE notifications 
   SET status = 'failed', 
       error = 'manual_retry_needed'
   WHERE status = 'pending' 
   AND created_at < now() - interval '1 hour';
   ```

---

## Escalation Procedures

### Escalation Chain

```
Level 1: On-call Engineer (First Response)
    ↓ (if unresolved in 30 min for P1, 1 hour for P2)
Level 2: Tech Lead / Senior Engineer
    ↓ (if unresolved in 1 hour for P1, 2 hours for P2)
Level 3: Engineering Manager
    ↓ (if P0 or major incident)
Level 4: CTO / Executive Team
```

### Communication Channels

| Severity | Internal | External | Update Frequency |
|----------|----------|----------|------------------|
| P0 | #incidents-critical | Status page + Twitter | 15 minutes |
| P1 | #incidents-high | Status page | 30 minutes |
| P2 | #incidents-medium | - | 2 hours |
| P3 | #incidents-low | - | As needed |

### War Room Setup

For P0/P1 incidents:

1. Create incident channel: `#incident-YYYY-MM-DD-brief-description`
2. Start Zoom bridge (link in incident response runbook)
3. Assign roles:
   - Incident Commander: Coordinates response
   - Scribe: Documents timeline
   - Communication Lead: External updates

---

## Contact Information

### Emergency Contacts

| Role | Name | Phone | Slack |
|------|------|-------|-------|
| On-Call Engineer | PagerDuty | - | #on-call |
| Tech Lead | TBD | TBD | @techlead |
| Engineering Manager | TBD | TBD | @engmanager |
| CTO | TBD | TBD | @cto |

### Vendor Support

| Service | Support Channel | Status Page |
|---------|-----------------|-------------|
| Vercel | support@vercel.com | https://www.vercel-status.com |
| Supabase | support@supabase.io | https://status.supabase.com |
| Stripe | https://support.stripe.com | https://status.stripe.com |
| Sentry | support@sentry.io | https://status.sentry.io |
| PostHog | support@posthog.com | https://status.posthog.com |

### Internal Resources

- **Monitoring Dashboard**: https://vercel.com/dashboard
- **Error Tracking**: https://sentry.io/organizations/eventconnect
- **Analytics**: https://app.posthog.com
- **Database**: https://app.supabase.io
- **Status Page**: https://status.eventconnect.app

---

## Appendix: Useful Commands

```bash
# View recent logs
vercel logs eventconnect.app --since=1h

# Check environment variables
vercel env ls

# Database backup (Supabase)
supabase db dump -f backup.sql

# Force redeploy
vercel --force
```

---

*Last updated: 2026-02-18*
*Version: 1.0*
