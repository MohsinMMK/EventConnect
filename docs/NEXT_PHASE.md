# Phase 7: Quality Engineering, Security, and Reliability

> **Implementation Target:** February 2026  
> **Dependencies:** Phases 1-6 ✅ Complete  
> **Estimated Effort:** 1-2 weeks  

---

## Overview

Establish production-grade verification and safeguards before launch. This phase introduces comprehensive testing infrastructure, security hardening, and CI/CD pipeline to ensure the platform is reliable, secure, and maintainable.

**Key Challenge:** Achieve >70% test coverage on critical paths while maintaining development velocity.

---

## Current State

### ✅ Already Implemented
- Basic Vitest configuration (`vitest.config.ts`)
- Playwright E2E configuration (`playwright.config.ts`)
- Some unit tests in `src/services/*.test.ts`
- Basic rate limiting (`src/lib/security/rate-limiter.ts`)
- Input sanitization (`src/lib/security/input-sanitizer.ts`)
- GitHub Actions CI scaffold (`.github/workflows/ci.yml`)

### ❌ Missing for Phase 7 Complete
- **QUAL-01**: Integration tests covering booking submission, payment, refund flows
- **QUAL-02**: Rate limiting on booking submission and auth endpoints
- **QUAL-03**: Input sanitization verification on all user-submitted text
- **QUAL-04**: CI pipeline running lint, typecheck, tests, build on every push

---

## 1. Testing Infrastructure Completion

### 1.1 Integration Test Suite

**File:** `src/tests/integration/booking-lifecycle.test.ts`

```typescript
import { describe, it, expect } from "vitest";
import { submitBookingRequest } from "@/app/(customer)/actions/submit-request";
import { respondToRequest } from "@/app/(vendor)/actions/respond-to-request";
import { processPayment } from "@/app/(customer)/actions/process-payment";
import { cancelBooking } from "@/app/(customer)/actions/cancel-booking";

describe("Booking Lifecycle Integration", () => {
  it("should complete full booking flow: request → accept → pay", async () => {
    // 1. Customer submits booking request
    // 2. Vendor accepts
    // 3. Customer pays
    // 4. Verify booking status is PAID
  });

  it("should handle cancellation with refund tiers", async () => {
    // 1. Create paid booking
    // 2. Cancel within 24h → 100% refund
    // 3. Verify refund record created
    // 4. Verify penalty calculated correctly
  });

  it("should prevent double-booking same vendor+event", async () => {
    // 1. Submit first request
    // 2. Submit second request for same event+vendor
    // 3. Verify second request rejected with clear message
  });
});
```

### 1.2 E2E Critical Path Tests

**Files to Create:**
- `e2e/critical-paths/booking-flow.spec.ts` - Complete booking journey
- `e2e/critical-paths/payment-flow.spec.ts` - Payment success/failure
- `e2e/critical-paths/auth-flow.spec.ts` - Sign up, login, role protection
- `e2e/critical-paths/admin-flow.spec.ts` - Admin operations with audit

### 1.3 Test Utilities

**File:** `src/tests/factories.ts`

```typescript
// Factory functions for creating test data
export function createTestUser(overrides?: Partial<User>) { }
export function createTestVendor(overrides?: Partial<VendorProfile>) { }
export function createTestBooking(overrides?: Partial<Booking>) { }
export function createTestEvent(overrides?: Partial<Event>) { }
```

---

## 2. Security Hardening

### 2.1 Rate Limiting Enhancement

**Current:** Basic rate limiting exists  
**Needed:** Apply to all critical endpoints

**File:** `src/lib/security/rate-limiter.ts` (enhance)

```typescript
// Add specific rate limit configurations
export const rateLimits = {
  bookingSubmission: { points: 5, duration: 60 },    // 5 per minute
  authAttempts: { points: 5, duration: 900 },        // 5 per 15 min
  paymentProcessing: { points: 10, duration: 60 },   // 10 per minute
  cancellations: { points: 3, duration: 300 },       // 3 per 5 min
  generalAPI: { points: 30, duration: 60 },          // 30 per minute
};
```

**Apply to:**
- `src/app/(customer)/actions/submit-request.ts`
- `src/app/(auth)/actions.ts` (signIn, signUp)
- `src/app/(customer)/actions/process-payment.ts`
- `src/app/(customer)/actions/cancel-booking.ts`

### 2.2 Input Validation

**Verify all server actions use:**
- Zod schema validation
- ID format validation (UUID)
- SQL injection pattern checking
- XSS prevention

**Audit checklist:**
- [ ] All user inputs validated before DB operations
- [ ] File uploads (KYC) validated for type/size
- [ ] No raw SQL concatenation
- [ ] All errors logged without exposing internals

### 2.3 Security Headers

**File:** `next.config.ts` (enhance)

```typescript
async headers() {
  return [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-XSS-Protection', value: '1; mode=block' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Content-Security-Policy', value: "default-src 'self'..." },
      ],
    },
  ];
}
```

---

## 3. CI/CD Pipeline

### 3.1 GitHub Actions Workflow

**File:** `.github/workflows/ci.yml` (enhance)

```yaml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  quality-gates:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Bun
        uses: oven-sh/setup-bun@v1
        
      - name: Install dependencies
        run: bun install
        
      - name: Lint
        run: bun run lint
        
      - name: Type Check
        run: bun run typecheck
        
      - name: Unit Tests
        run: bun run test:unit
        
      - name: Integration Tests
        run: bun run test:integration
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
          
      - name: Build
        run: bun run build
        
      - name: Security Audit
        run: bun run security:audit
```

### 3.2 Branch Protection

**Configure in GitHub:**
- Require PR reviews (1 approval)
- Require status checks (CI must pass)
- No direct pushes to main
- Up-to-date branch requirement

---

## 4. Monitoring & Alerting

### 4.1 Error Tracking Verification

**Verify Sentry integration:**
- [ ] Client errors captured
- [ ] Server errors captured
- [ ] Source maps uploaded
- [ ] Alerts configured for critical errors

### 4.2 Performance Monitoring

**Verify:**
- [ ] Web Vitals tracking enabled
- [ ] API response times logged
- [ ] Database query performance tracked

---

## 5. Documentation

### 5.1 Security Checklist

**File:** `docs/SECURITY_CHECKLIST.md` (update)

Verify and document:
- Authentication & authorization
- Input validation
- Rate limiting coverage
- Data protection
- Payment security
- Infrastructure security

### 5.2 Testing Guide

**File:** `docs/TESTING.md` (create)

- Running tests locally
- Writing new tests
- Test data factories
- E2E test best practices

### 5.3 Deployment Runbook

**File:** `docs/RUNBOOKS.md` (update)

- Pre-deployment checks
- Deployment procedure
- Post-deployment verification
- Rollback steps

---

## Implementation Checklist

### Testing
- [ ] Integration test: Booking submission flow
- [ ] Integration test: Payment flow
- [ ] Integration test: Cancellation with refunds
- [ ] Integration test: Admin audit trail
- [ ] E2E test: Customer journey (browse → book → pay)
- [ ] E2E test: Vendor journey (accept → receive payment)
- [ ] E2E test: Admin journey (suspend vendor, resolve dispute)
- [ ] Unit test coverage >70% for services

### Security
- [ ] Rate limiting applied to all critical endpoints
- [ ] All inputs validated with Zod
- [ ] Security headers configured
- [ ] Dependency audit passes
- [ ] No secrets in codebase

### CI/CD
- [ ] GitHub Actions workflow runs on PR
- [ ] Lint, typecheck, test, build all pass
- [ ] Branch protection rules enabled
- [ ] Security audit in CI pipeline

### Monitoring
- [ ] Sentry error tracking verified
- [ ] Health check endpoint responding
- [ ] Alerting rules configured

---

## Success Criteria (QUAL-01 to QUAL-04)

| Criteria | Verification |
|----------|--------------|
| **QUAL-01** Integration tests cover critical flows | Run `bun test:integration` - all pass |
| **QUAL-02** Rate limiting active | Test with rapid requests - should be throttled |
| **QUAL-03** Input sanitization verified | Security audit passes, no XSS/SQL injection possible |
| **QUAL-04** CI blocks regressions | Push to PR - all checks must pass |

---

## Exit Criteria

Phase 7 is complete when:

1. ✅ CI pipeline blocks PRs with failing tests
2. ✅ All critical paths have integration test coverage
3. ✅ Security audit passes with no high/critical vulnerabilities
4. ✅ Rate limiting prevents abuse on all sensitive endpoints
5. ✅ Documentation updated for testing and security practices

---

## Dependencies

- Phase 1-6 (core features) must be complete
- Supabase project for test database
- GitHub repository with Actions enabled
- Sentry project configured

---

## Files to Create/Modify

### New Files
```
src/tests/integration/booking-lifecycle.test.ts
src/tests/integration/payment-flow.test.ts
src/tests/integration/cancel-booking.test.ts
src/tests/integration/admin-operations.test.ts
src/tests/factories.ts
src/tests/setup-integration.ts
docs/TESTING.md
```

### Modified Files
```
src/app/(customer)/actions/submit-request.ts (add rate limiting)
src/app/(auth)/actions.ts (add rate limiting)
src/app/(customer)/actions/process-payment.ts (add rate limiting)
.github/workflows/ci.yml (enhance with all checks)
next.config.ts (security headers)
docs/SECURITY_CHECKLIST.md (update)
docs/RUNBOOKS.md (update)
```

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Tests flaky in CI | Use test database, proper setup/teardown |
| Rate limiting blocks legitimate users | Monitor and tune thresholds |
| Security audit finds many issues | Prioritize by severity, create remediation plan |
| CI takes too long | Parallel jobs, cache dependencies |

---

*Phase 7 Plan - Ready for Implementation*
