# Branch Protection Rules

## Main Branch Protection

Configure the following branch protection rules for `main`:

### Required Status Checks

- [x] CI / Lint (required)
- [x] CI / Type Check (required)
- [x] CI / Unit Tests (required)
- [x] CI / Build (required)
- [ ] CI / E2E Tests (optional - may be flaky)

### Pull Request Requirements

- [x] Require pull request reviews before merging
  - Required approving reviews: 1
  - Dismiss stale PR approvals when new commits are pushed
  - Require review from CODEOWNERS

- [x] Require status checks to pass before merging
  - Require branches to be up to date before merging

- [x] Require conversation resolution before merging

### Push Restrictions

- [x] Restrict pushes that create files larger than 100MB
- [x] Restrict push to main branch (only via PR)

### Administrative

- [x] Do not allow bypassing the above settings

## Develop Branch Protection

Configure the following for `develop`:

### Required Status Checks

- [x] CI / Lint (required)
- [x] CI / Type Check (required)

### Pull Request Requirements

- [x] Require pull request reviews before merging
  - Required approving reviews: 1

## Setting Up in GitHub

1. Go to Settings > Branches
2. Click "Add rule" or edit existing rules
3. Configure as specified above
4. Save changes

## Verification

Test the protection by attempting to:
1. Push directly to main (should fail)
2. Create a PR with failing tests (should block merge)
3. Create a PR without review (should block merge)
