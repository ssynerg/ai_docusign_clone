# SynergySign – Git Branching & PR Workflow

**Version:** 1.0  
**Last Updated:** Nov 23, 2025  
**Applies To:** All SynergySign development team members

---

## Table of Contents

1. [Branch Structure](#branch-structure)
2. [Workflow Overview](#workflow-overview)
3. [Creating Feature Branches](#creating-feature-branches)
4. [Commit Guidelines](#commit-guidelines)
5. [Pull Request Process](#pull-request-process)
6. [Code Review Standards](#code-review-standards)
7. [Hotfix Process](#hotfix-process)
8. [Deployment Process](#deployment-process)
9. [Common Scenarios](#common-scenarios)
10. [Tools & Commands](#tools--commands)

---

## Branch Structure

### Primary Branches

| Branch | Purpose | Protection | Deploys To |
|--------|---------|------------|------------|
| `main` | Production-ready code | Protected | Production (live) |
| `dev` | Integration & QA staging | Protected | Staging |

### Working Branches

| Pattern | Purpose | Created From | Merges To | Example |
|---------|---------|--------------|-----------|---------|
| `feature/SSK-##-description` | New features or enhancements | `dev` | `dev` | `feature/SSK-94-secure-document-access` |
| `bugfix/SSK-##-description` | Bug fixes | `dev` | `dev` | `bugfix/SSK-101-email-template-rendering` |
| `hotfix/description` | Emergency production fixes | `main` | `main` + `dev` | `hotfix/payment-gateway-timeout` |

---

## Workflow Planned

```
┌─────────┐
│  main   │ ◄───────────────── Production
└────┬────┘
     │
     │ (stable releases)
     │
┌────▼────┐
│   dev   │ ◄───────────────── Staging / QA
└────┬────┘
     │
     │ (PRs from feature branches)
     │
┌────▼──────────┐
│ feature/SSK-# │ ◄─────────── Active development
└───────────────┘
```

---

## Creating Feature Branches

### Step 1: Sync with Latest Dev

```bash
# Switch to dev branch
git checkout dev

# Pull latest changes
git pull origin dev
```

### Step 2: Create Feature Branch

**Naming Convention:** `feature/SSK-##-short-description`

```bash
# Create and switch to new branch
git checkout -b feature/SSK-96-signing-workflow

# Verify branch created
git branch
```

**Examples:**
- good `feature/SSK-94-secure-document-access`
- good `feature/SSK-101-email-verification`
- good `bugfix/SSK-89-pdf-rendering-issue`
- bad `feature/new-feature` (missing ticket ID)
- bad `SSK-94` (missing type prefix)

---

## Commit Guidelines

### Commit Message Format

```
<type>(ticket-id): <short summary>

<optional detailed description>

<optional metadata>
```

### Commit Types

| Type | Use Case | Example |
|------|----------|---------|
| `feat` | New feature | `feat(SSK-94): add secure token validation endpoint` |
| `fix` | Bug fix | `fix(SSK-89): resolve PDF rendering on Safari` |
| `docs` | Documentation only | `docs(SSK-94): add testing guide` |
| `refactor` | Code restructure (no behavior change) | `refactor(SSK-78): simplify auth middleware` |
| `test` | Adding tests | `test(SSK-94): add race condition tests` |
| `chore` | Maintenance, dependencies | `chore: update Next.js to 14.2.5` |
| `perf` | Performance improvement | `perf(SSK-101): optimize PDF loading` |
| `style` | Formatting, whitespace | `style: fix ESLint warnings` |

### Commit Best Practices

**DO:**
```bash
# Commit often with clear messages
git commit -m "feat(SSK-94): implement token expiration validation"
git commit -m "fix(SSK-94): handle edge case for expired tokens"
git commit -m "test(SSK-94): add concurrent access test cases"
```

**DON'T:**
```bash
# Avoid vague messages
git commit -m "update code"
git commit -m "fix bug"
git commit -m "changes"
```

### Example Commit

```bash
git add app/api/signers/access/route.ts
git commit -m "feat(SSK-94): add secure token validation endpoint

- Implement 8-level security validation
- Add IP address and User Agent logging
- Enforce sequential signing order
- Return specific error codes for each failure scenario

Related: SSK-94"
```

---

## Pull Request Process

### Step 1: Push Branch to Remote

```bash
# First time push
git push -u origin feature/SSK-96-signing-workflow

# Subsequent pushes
git push
```

### Step 2: Create Pull Request

#### Using GitHub Web UI

1. Navigate to repository on GitHub
2. Click "Compare & pull request" button
3. **Base branch:** `dev`
4. **Compare branch:** `feature/SSK-96-signing-workflow`

#### Using GitHub CLI

```bash
gh pr create \
  --base dev \
  --title "SSK-96: Implement Signing Workflow" \
  --body "## Summary
Brief description of changes

## Changes
- Change 1
- Change 2

## Testing
- [x] Manual testing completed
- [x] Edge cases covered

## Related
Jira: SSK-96"
```

### Step 3: PR Template

**Title Format:** `SSK-##: Short descriptive title`

**PR Description Template:**

```markdown
## Summary
One-sentence summary of what this PR does.

## Related Ticket
**Jira:** [SSK-##](link-to-jira-ticket)

## Changes
-  Feature/fix 1
-  Feature/fix 2
-  Feature/fix 3

## Technical Details
- **Files changed:** X files
- **Lines added/removed:** +X / -Y
- **Breaking changes:** None / [Description]

## Testing
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] Manual testing completed
- [ ] Edge cases tested

### Test Cases
1. **Happy path:** Description
2. **Edge case:** Description
3. **Error handling:** Description

## Screenshots (if UI changes)
[Attach screenshots or GIFs]

## Database Changes
- [ ] No database changes
- [ ] Migration added: `migration_name.sql`
- [ ] Schema updated: `prisma/schema.prisma`

## Deployment Notes
Any special steps required for deployment?

## Checklist
- [ ] Code follows project conventions
- [ ] No console.log or debug code
- [ ] TypeScript strict mode passes
- [ ] ESLint passes with no warnings
- [ ] Tested in dev environment
- [ ] Documentation updated (if needed)
```

---

## Code Review Standards

### Reviewer Responsibilities

**Minimum:** 1 senior developer approval required ( Suggestion )

**Review Checklist:**

#### Code Quality
- [ ] Code follows TypeScript best practices
- [ ] Proper error handling implemented
- [ ] No hardcoded values (use env variables)
- [ ] Functions are single-responsibility
- [ ] Clear variable and function naming

#### Security
- [ ] Authentication/authorization checks present
- [ ] Input validation implemented
- [ ] No sensitive data exposed
- [ ] SQL injection prevention (using Prisma)
- [ ] XSS prevention (sanitized inputs)

#### Performance
- [ ] No N+1 database queries
- [ ] Efficient algorithms used
- [ ] Proper pagination for large datasets
- [ ] Optimistic updates where applicable

#### Testing
- [ ] Adequate test coverage
- [ ] Edge cases considered
- [ ] Error scenarios tested

#### Documentation
- [ ] Complex logic commented
- [ ] API endpoints documented
- [ ] Breaking changes noted

### Approval Process

1. **Developer** opens PR → assigns reviewer
2. **Reviewer** reviews code → requests changes OR approves
3. **Developer** addresses feedback → re-requests review
4. **Reviewer** approves → moves Jira ticket to QA
5. **QA** tests on `dev` → approves or reports bugs
6. **Lead** merges PR to `dev`

---

## Hotfix Process

**Use Case:** Critical production bugs that need immediate fix

### Step 1: Create Hotfix Branch from Main

```bash
# Switch to main
git checkout main

# Pull latest
git pull origin main

# Create hotfix branch
git checkout -b hotfix/payment-gateway-timeout
```

### Step 2: Fix and Test

```bash
# Make fix
# Test thoroughly

# Commit
git commit -m "hotfix: resolve payment gateway timeout issue

- Increase timeout from 5s to 30s
- Add retry logic with exponential backoff
- Improve error logging

Critical: Affects all payment processing"
```

### Step 3: Create PR to Main

```bash
# Push hotfix
git push -u origin hotfix/payment-gateway-timeout

# Create PR to main (not dev!)
gh pr create --base main --title "Hotfix: Payment Gateway Timeout"
```

### Step 4: After Main Merge, Sync to Dev

```bash
# Also merge hotfix to dev to keep branches in sync
git checkout dev
git pull origin dev
git merge hotfix/payment-gateway-timeout
git push origin dev

# Delete hotfix branch
git branch -D hotfix/payment-gateway-timeout
git push origin --delete hotfix/payment-gateway-timeout
```

**Important:** Always merge hotfixes to both `main` AND `dev`!

---

##  Deployment Process

### Staging Deployment (Automatic) ( Future Suggestion )

- **Trigger:** PR merged to `dev`
- **Environment:** Staging server
- **URL:** `https://staging.synergysign.com`
- **Purpose:** QA and integration testing

### Production Deployment (Manual - Authorized Personal)

#### Step 1: Prepare Release

```bash
# Ensure dev is fully tested and stable
git checkout main
git pull origin main
git merge dev

# Resolve conflicts if any
git push origin main
```

#### Step 2: Tag Release

```bash
# Create annotated tag
git tag -a v1.2.0 -m "Release v1.2.0: Secure document access and bug fixes

Features:
- SSK-94: Secure token validation
- SSK-96: Signing workflow improvements

Fixes:
- SSK-89: PDF rendering on Safari
- SSK-101: Email template issues"

# Push tag
git push origin v1.2.0
```

#### Step 3: Deploy

- CI/CD pipeline automatically deploys `main` branch to production
- Monitor deployment logs
- Verify production health checks

#### Step 4: Post-Deployment

- Update Jira tickets to "Deployed"
- Notify team in Slack/Chat
- Monitor error tracking (Sentry/similar) (Suggestion)

### Version Numbering on releases

**Format:** `vMAJOR.MINOR.PATCH`

- **MAJOR:** Breaking changes (v2.0.0)
- **MINOR:** New features, backward compatible (v1.2.0)
- **PATCH:** Bug fixes, backward compatible (v1.2.1)

---

## Common Scenarios

### Scenario 1: Keep Feature Branch Updated with Dev

```bash
# Your branch is behind dev
git checkout feature/SSK-96-signing-workflow
git pull origin dev

# Or rebase (cleaner history)
git fetch origin
git rebase origin/dev

# If conflicts, resolve and continue
git add .
git rebase --continue
```

### Scenario 2: Accidentally Committed to Wrong Branch

```bash
# If not pushed yet
git reset --soft HEAD~1  # Undo commit, keep changes
git stash                # Save changes
git checkout correct-branch
git stash pop            # Apply changes

# If already pushed
git checkout correct-branch
git cherry-pick <commit-hash>
```

### Scenario 3: Need to Undo Last Commit

```bash
# Keep changes, undo commit
git reset --soft HEAD~1

# Discard changes, undo commit
git reset --hard HEAD~1

# Already pushed? Create revert commit
git revert HEAD
git push
```

### Scenario 4: PR Has Merge Conflicts

```bash
# Update your branch with latest dev
git checkout feature/SSK-96-signing-workflow
git pull origin dev

# Resolve conflicts in editor
# Then add and commit
git add .
git commit -m "chore: resolve merge conflicts with dev"
git push
```

### Scenario 5: Need to Split Large PR

```bash
# Create new branches for each logical group
git checkout -b feature/SSK-96-signing-workflow-part1
git push -u origin feature/SSK-96-signing-workflow-part1

git checkout feature/SSK-96-signing-workflow
git checkout -b feature/SSK-96-signing-workflow-part2
# Remove part 1 changes, keep part 2
git push -u origin feature/SSK-96-signing-workflow-part2
```

---

## Tools & Commands

### Daily Commands

```bash
# Check status
git status

# View commit history
git log --oneline -10
git log --graph --oneline --all

# View changes
git diff
git diff --cached

# View branches
git branch -a
```

### Cleanup Commands

```bash
# Delete local merged branches
git branch --merged | grep -v "\*\|main\|dev" | xargs -n 1 git branch -d

# Prune deleted remote branches
git fetch --prune

# Clean up stale references
git remote prune origin
```

### Useful Aliases (Optional)

Add to `~/.gitconfig`:

```ini
[alias]
    co = checkout
    br = branch
    ci = commit
    st = status
    lg = log --graph --oneline --all --decorate
    unstage = reset HEAD --
    last = log -1 HEAD
    visual = log --graph --oneline --all
```

### GitHub CLI Commands

```bash
# View PRs
gh pr list

# View PR details
gh pr view <number>

# Checkout PR locally
gh pr checkout <number>

# Review PR
gh pr review <number> --approve
gh pr review <number> --request-changes

# Merge PR
gh pr merge <number> --squash
```

---

## Common Mistakes to Avoid

### DON'T:

1. **Commit directly to `main` or `dev`**
   - Always use feature branches and PRs

2. **Use `sudo` with git/npm commands**
   - Causes permission issues

3. **Push without pulling first**
   - Can cause conflicts and lost work

4. **Merge without PR review**
   - Bypasses code quality checks

5. **Create PRs with 1000+ lines**
   - Split into smaller, reviewable chunks

6. **Forget to link Jira ticket**
   - Breaks traceability

7. **Force push without `--force-with-lease`**
   - Can overwrite teammates' work

8. **Leave commented-out code**
   - Delete unused code, use git history if needed

### DO:

1. **Pull before starting work**
2. **Commit often with clear messages**
3. **Keep PRs small and focused**
4. **Link Jira tickets in PRs**
5. **Test locally before pushing**
6. **Request review from appropriate team member**
7. **Update PR when feedback given**
8. **Delete branch after merge**

---

## PR Size Guidelines

| Lines Changed | Status | Recommendation |
|---------------|--------|----------------|
| 1-100 | Ideal | Easy to review, quick feedback |
| 100-300 | Good | Manageable review time |
| 300-500 | Large | Consider splitting if possible |
| 500+ | ❌ Too Large | **Must split** into multiple PRs |

**Exception:** Auto-generated code, migrations, or lock files don't count toward limit.

---

## Getting Help

### Before Asking:

1. Check this document
2. Check `GIT_OPERATIONS_MANUAL.md` (personal reference)
3. Search Git documentation: https://git-scm.com/docs

### Team Support:

- **Git issues:** Ask in #dev-support Slack channel
- **PR reviews:** Tag reviewer directly in PR
- **Urgent production issues:** Contact DevOps lead immediately

---

## Additional Resources

- [Git Documentation](https://git-scm.com/docs)
- [GitHub Flow Guide](https://guides.github.com/introduction/flow/)
- [Conventional Commits](https://www.conventionalcommits.org/)
- [Semantic Versioning](https://semver.org/)
- Project README: `/README.md`
- Technical Guidelines: `/TECHNICAL_GUIDELINES.md`

---

## Quick Start Checklist

**For Your First PR:**

- [ ] Read this entire document
- [ ] Set up Git config with your name and email
- [ ] Install GitHub CLI (optional but recommended)
- [ ] Clone repository
- [ ] Create feature branch from `dev`
- [ ] Make changes and commit with proper message
- [ ] Push branch to remote
- [ ] Create PR using template
- [ ] Request review from team lead
- [ ] Address feedback
- [ ] Celebrate when merged!

---

**Document Maintained By:** Development Team SynergyTechnologies Inc.
**Next Review:** Jan 2026
