# Security Fixes Required Before Production

⚠️ **CRITICAL**: These security vulnerabilities MUST be fixed before deploying to AWS production.

---

## Quick Fix Guide

### Step 1: Backup Current State

```bash
# Create a git branch for safety
git checkout -b pre-security-fixes
git commit -am "Backup before security patches"

# Backup package.json
cp package.json package.json.backup
```

### Step 2: Apply Security Patches

#### Option A: Automatic (Recommended)

```bash
# Update critical packages (non-breaking)
npm install next@14.2.33 next-auth@4.24.13

# Fix remaining issues
npm audit fix
```

#### Option B: Manual (For Breaking Changes)

```bash
# Update Next.js and NextAuth (safe upgrades)
npm install next@14.2.33
npm install next-auth@4.24.13

# Update pdfjs-dist (BREAKING CHANGE - test after)
npm install pdfjs-dist@latest react-pdf@latest

# Update nodemailer (BREAKING CHANGE - test after)
npm install nodemailer@latest

# Fix remaining
npm audit fix
```

### Step 3: Test After Updates

```bash
# Run tests
npm test

# Build for production
npm run build

# Check for audit issues
npm audit --production
```

### Step 4: Verify Application Works

```bash
# Start development server
npm run dev

# Test critical workflows:
# 1. User registration/login
# 2. Document upload
# 3. Document signing
# 4. Email sending (if you updated nodemailer)
# 5. PDF viewing (if you updated pdfjs-dist)
```

---

## Detailed Fix Instructions

### 1. Next.js Update (CRITICAL)

**Current Version**: 14.2.5
**Target Version**: 14.2.33
**Severity**: CRITICAL

```bash
npm install next@14.2.33
```

**Vulnerabilities Fixed**:
- Cache poisoning
- DoS attacks
- SSRF vulnerabilities
- Authorization bypass
- Content injection

**Testing Required**:
- [x] Application builds successfully
- [ ] All pages load correctly
- [ ] API routes work
- [ ] Authentication works
- [ ] Static generation works

**Breaking Changes**: None (patch version)

---

### 2. NextAuth Update (MODERATE)

**Current Version**: 4.24.11
**Target Version**: 4.24.13
**Severity**: MODERATE

```bash
npm install next-auth@4.24.13
```

**Vulnerabilities Fixed**:
- Email misdelivery vulnerability

**Testing Required**:
- [ ] Login works
- [ ] Signup works
- [ ] Session management works
- [ ] JWT tokens work
- [ ] OAuth providers work (if used)

**Breaking Changes**: None (patch version)

---

### 3. PDF.js Update (HIGH) ⚠️ BREAKING CHANGE

**Current Version**: 3.11.174
**Target Version**: 5.4.394
**Severity**: HIGH

```bash
npm install pdfjs-dist@latest react-pdf@latest
```

**Vulnerabilities Fixed**:
- Arbitrary JavaScript execution via malicious PDF

**Testing Required**:
- [ ] PDF viewer loads
- [ ] PDFs display correctly
- [ ] Annotations work
- [ ] Field detection works
- [ ] Signing interface works

**Breaking Changes**: YES
- API changes between v3 and v5
- Component props may have changed
- Worker initialization different

**Files to Check**:
```
components/pdf/*
components/document/*
app/api/documents/*/ocr/*
lib/ocr-utils.ts
```

**Migration Guide**: https://github.com/mozilla/pdf.js/wiki/Migration-guide

---

### 4. Nodemailer Update (MODERATE) ⚠️ BREAKING CHANGE

**Current Version**: 6.9.7
**Target Version**: 7.0.11
**Severity**: MODERATE

```bash
npm install nodemailer@latest
```

**Vulnerabilities Fixed**:
- Email to unintended domain vulnerability

**Testing Required**:
- [ ] Welcome emails send
- [ ] Verification emails send
- [ ] Notification emails send
- [ ] Email templates render
- [ ] Attachments work

**Breaking Changes**: YES
- Configuration format may have changed
- Some methods deprecated

**Files to Check**:
```
lib/email.ts
app/api/auth/signup/route.ts
app/api/notify/*
```

**Migration Guide**: https://nodemailer.com/about/#upgrade-from-v6

---

### 5. js-yaml Update (MODERATE)

**Current Version**: <3.14.2
**Target Version**: 3.14.2+
**Severity**: MODERATE

```bash
npm audit fix
```

**Vulnerabilities Fixed**:
- Prototype pollution in merge

**Testing Required**:
- [ ] YAML parsing works (if used)
- [ ] No runtime errors

**Breaking Changes**: Minimal

---

## Testing Strategy

### 1. Unit Tests

```bash
npm test
```

Expected: All tests pass (66+ tests)

### 2. Build Test

```bash
npm run build
```

Expected: Build completes successfully

### 3. Manual Testing Checklist

#### Authentication
- [ ] Sign up new user
- [ ] Verify email
- [ ] Login
- [ ] Logout
- [ ] Password reset

#### Document Management
- [ ] Upload PDF
- [ ] View PDF
- [ ] Add signature fields
- [ ] Delete document

#### Signing Workflow
- [ ] Send document for signature
- [ ] Receive email notification
- [ ] Open signing link
- [ ] Sign document
- [ ] Download signed PDF

#### Emails
- [ ] Welcome email received
- [ ] Verification email received
- [ ] Notification emails received
- [ ] Emails not in spam

### 4. Performance Test

```bash
# Check bundle size
npm run build

# Look for:
# - No massive increase in bundle size
# - Build time reasonable (<2 minutes)
```

---

## Rollback Procedure (If Issues Arise)

```bash
# Restore package.json
cp package.json.backup package.json

# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install

# Verify rollback worked
npm test
npm run build
```

---

## Common Issues & Solutions

### Issue: Build Fails After Update

**Solution**:
```bash
# Clear cache
rm -rf .next node_modules package-lock.json

# Reinstall
npm install

# Try build again
npm run build
```

### Issue: PDF Viewer Broken (pdfjs-dist v5)

**Solution**:
Check the migration guide and update:
- Worker initialization
- API method names
- Component props

Example change needed:
```typescript
// OLD (v3)
import { getDocument } from 'pdfjs-dist'

// NEW (v5)
import * as pdfjs from 'pdfjs-dist'
pdfjs.GlobalWorkerOptions.workerSrc = '...'
```

### Issue: Emails Not Sending (nodemailer v7)

**Solution**:
Check configuration format:
```typescript
// OLD (v6)
const transporter = nodemailer.createTransporter({
  service: 'gmail',
  auth: { user, pass }
})

// NEW (v7) - verify format hasn't changed
// Check docs: https://nodemailer.com/about/#upgrade-from-v6
```

### Issue: npm audit Still Shows Vulnerabilities

**Solution**:
```bash
# Try force fixing
npm audit fix --force

# Or update specific package
npm update <package-name>

# Or check if it's a dev dependency (less critical)
npm audit --production
```

---

## Verification Checklist

After applying all fixes:

- [ ] `npm audit --production` shows 0 vulnerabilities
- [ ] `npm test` passes
- [ ] `npm run build` succeeds
- [ ] Application runs locally (`npm run dev`)
- [ ] All critical user workflows tested
- [ ] No console errors
- [ ] Emails sending correctly
- [ ] PDFs displaying correctly
- [ ] Authentication working
- [ ] Performance acceptable

---

## Timeline Estimate

| Task | Time Estimate |
|------|---------------|
| Apply security patches | 15-30 minutes |
| Run automated tests | 5 minutes |
| Build and verify | 5 minutes |
| Manual testing | 30-60 minutes |
| Fix any issues | 30-120 minutes |
| **Total** | **1.5-3.5 hours** |

---

## After Security Fixes

1. **Commit changes**:
```bash
git add .
git commit -m "Apply security patches: Next.js 14.2.33, NextAuth 4.24.13, etc."
```

2. **Tag release**:
```bash
git tag -a v1.0.0-security-patched -m "Security patches applied"
git push origin main --tags
```

3. **Update documentation**:
- Mark security issues as resolved
- Update deployment checklist
- Notify team

4. **Proceed with production deployment**:
- Follow `PRE_PRODUCTION_CHECKLIST.md`
- Deploy to staging first
- Then to production

---

## Support

If you encounter issues:

1. Check npm package documentation
2. Review migration guides
3. Search GitHub issues
4. Roll back if critical failure

**Important**: Don't skip security fixes! Deploy to production only after these are resolved.

---

*Last Updated: November 29, 2025*
