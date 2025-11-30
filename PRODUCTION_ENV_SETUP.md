# Production Environment Variables Setup

**For December 1st, 2025 Launch**
**Critical**: All variables must be set before go-live

---

## 🚨 CRITICAL - Must Have Before Launch

### Database (PostgreSQL on RDS)
```bash
DATABASE_URL="postgresql://user:password@synergysign-prod.xxxxx.us-east-1.rds.amazonaws.com:5432/synergysign?sslmode=require"
```
**Setup**: Create RDS PostgreSQL instance (db.t3.large minimum)
- Multi-AZ: Enabled
- Backup retention: 7 days
- Encryption: Enabled
- SSL: Required

---

### Authentication (NextAuth.js)
```bash
NEXTAUTH_URL="https://app.synergysign.com"
NEXTAUTH_SECRET="<generate-with-openssl-rand-base64-32>"
```
**Generate secret**:
```bash
openssl rand -base64 32
```
**Production URL**: Must match your actual domain

---

### File Storage (AWS S3)
```bash
AWS_ACCESS_KEY_ID="AKIA..."
AWS_SECRET_ACCESS_KEY="..."
AWS_S3_BUCKET_NAME="synergysign-documents-prod"
AWS_REGION="us-east-1"
```
**Setup**: Create S3 bucket with:
- Versioning: Enabled
- Encryption: AES-256 or KMS
- Block public access: Enabled
- CORS: Configured for your domain

---

### Email Service (Gmail/SMTP)
```bash
# Option 1: OAuth2 (Recommended)
GOOGLE_USER_EMAIL="noreply@synergysign.com"
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."
GOOGLE_REFRESH_TOKEN="..."

# Option 2: App Password (Simpler)
EMAIL_USER="noreply@synergysign.com"
EMAIL_PASS="your-app-password"
```
**Setup**: Enable 2FA on Google account, create App Password

---

### Payment Processing (Stripe)
```bash
# LIVE KEYS (not test!)
STRIPE_SECRET_KEY="sk_live_..."
STRIPE_PUBLISHABLE_KEY="pk_live_..."
STRIPE_WEBHOOK_SECRET="whsec_..."

# Product IDs
STRIPE_PRO_PRICE_ID="price_..."
STRIPE_ENTERPRISE_PRICE_ID="price_..."
```
**Setup**: Switch to LIVE mode in Stripe dashboard
- Enable webhooks: `https://app.synergysign.com/api/webhooks/stripe`
- Listen for: `checkout.session.completed`, `customer.subscription.*`

---

### Rate Limiting (Upstash Redis)
```bash
UPSTASH_REDIS_REST_URL="https://us1-xxx.upstash.io"
UPSTASH_REDIS_REST_TOKEN="AXXXxxx..."
```
**Setup**: Create Upstash account, create Redis database
- Region: Same as your AWS region
- TLS: Enabled

---

## ⚠️ IMPORTANT - Highly Recommended

### Error Tracking (Sentry)
```bash
NEXT_PUBLIC_SENTRY_DSN="https://xxx@xxx.ingest.sentry.io/xxx"
SENTRY_AUTH_TOKEN="..."
```
**Setup**: Create Sentry project, copy DSN
**Cost**: Free up to 5K events/month

---

### Analytics (Optional but useful)
```bash
NEXT_PUBLIC_GOOGLE_ANALYTICS_ID="G-XXXXXXXXXX"
```

---

### Admin Credentials
```bash
ADMIN_EMAIL="admin@synergysign.com"
ADMIN_PASSWORD="<strong-password>"
```
**Note**: Used for initial admin account creation

---

## 📋 Optional - Can Add Later

### AI Features (OpenAI)
```bash
OPENAI_API_KEY="sk-..."
```
**Use**: Document field detection, smart suggestions
**Cost**: ~$50/month for 500K users

---

### SMS Notifications (Twilio)
```bash
TWILIO_ACCOUNT_SID="AC..."
TWILIO_AUTH_TOKEN="..."
TWILIO_PHONE_NUMBER="+1234567890"
```

---

### CDN (CloudFront)
```bash
CLOUDFRONT_DISTRIBUTION_ID="E..."
CLOUDFRONT_DOMAIN="d1234.cloudfront.net"
```

---

## Complete .env.production Template

```bash
# ============================================
# DATABASE
# ============================================
DATABASE_URL="postgresql://user:password@host:5432/db?sslmode=require"

# ============================================
# AUTHENTICATION
# ============================================
NEXTAUTH_URL="https://app.synergysign.com"
NEXTAUTH_SECRET="<openssl-rand-base64-32>"

# ============================================
# AWS S3 FILE STORAGE
# ============================================
AWS_ACCESS_KEY_ID="AKIA..."
AWS_SECRET_ACCESS_KEY="..."
AWS_S3_BUCKET_NAME="synergysign-documents-prod"
AWS_REGION="us-east-1"

# ============================================
# EMAIL (Choose OAuth2 OR App Password)
# ============================================
# OAuth2 (Recommended)
GOOGLE_USER_EMAIL="noreply@synergysign.com"
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."
GOOGLE_REFRESH_TOKEN="..."

# OR App Password (Simpler)
EMAIL_USER="noreply@synergysign.com"
EMAIL_PASS="your-app-password"

# ============================================
# STRIPE PAYMENTS (LIVE KEYS!)
# ============================================
STRIPE_SECRET_KEY="sk_live_..."
STRIPE_PUBLISHABLE_KEY="pk_live_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
STRIPE_PRO_PRICE_ID="price_..."
STRIPE_ENTERPRISE_PRICE_ID="price_..."

# ============================================
# RATE LIMITING
# ============================================
UPSTASH_REDIS_REST_URL="https://us1-xxx.upstash.io"
UPSTASH_REDIS_REST_TOKEN="AXXXxxx..."

# ============================================
# ERROR TRACKING
# ============================================
NEXT_PUBLIC_SENTRY_DSN="https://xxx@xxx.ingest.sentry.io/xxx"
SENTRY_AUTH_TOKEN="..."

# ============================================
# OPTIONAL
# ============================================
NEXT_PUBLIC_GOOGLE_ANALYTICS_ID="G-XXXXXXXXXX"
OPENAI_API_KEY="sk-..."
ADMIN_EMAIL="admin@synergysign.com"
ADMIN_PASSWORD="<strong-password>"
```

---

## Security Checklist

Before deploying to production:

- [ ] All secrets generated with secure random (not copy-pasted from docs)
- [ ] `.env.production` file permissions set to `600` (owner read/write only)
- [ ] `.env.production` added to `.gitignore` (should already be there)
- [ ] No test/sandbox API keys (Stripe, etc.)
- [ ] Database SSL enabled (`?sslmode=require`)
- [ ] S3 bucket encryption enabled
- [ ] Strong passwords used (20+ characters, mixed case, symbols)
- [ ] Secrets stored in AWS Secrets Manager or similar (optional but recommended)

---

## Setting File Permissions

```bash
# Secure your .env file
chmod 600 .env.production

# Verify
ls -l .env.production
# Should show: -rw------- (owner read/write only)
```

---

## Testing Environment Variables

Before going live, test that all variables are loaded:

```bash
# Create a test script
cat > scripts/test-env.js << 'EOF'
#!/usr/bin/env node

const required = [
  'DATABASE_URL',
  'NEXTAUTH_URL',
  'NEXTAUTH_SECRET',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'AWS_S3_BUCKET_NAME',
  'STRIPE_SECRET_KEY',
  'UPSTASH_REDIS_REST_URL'
]

const missing = required.filter(key => !process.env[key])

if (missing.length === 0) {
  console.log('✅ All required environment variables are set!')
} else {
  console.error('❌ Missing required environment variables:')
  missing.forEach(key => console.error(`   - ${key}`))
  process.exit(1)
}
EOF

chmod +x scripts/test-env.js

# Run test
node scripts/test-env.js
```

---

## Loading Environment Variables

### Development
```bash
npm run dev
# Automatically loads .env.local
```

### Production
```bash
# Option 1: Use .env.production
NODE_ENV=production npm run build
NODE_ENV=production npm start

# Option 2: Export manually
export DATABASE_URL="..."
export NEXTAUTH_URL="..."
# ... (all other vars)
npm run build
npm start

# Option 3: Use PM2 ecosystem file
pm2 start ecosystem.config.js --env production
```

---

## PM2 Ecosystem Configuration

Create `ecosystem.config.js`:

```javascript
module.exports = {
  apps: [{
    name: 'synergysign',
    script: 'npm',
    args: 'start',
    env_production: {
      NODE_ENV: 'production',
      DATABASE_URL: process.env.DATABASE_URL,
      NEXTAUTH_URL: process.env.NEXTAUTH_URL,
      // ... all other vars
    }
  }]
}
```

Start with:
```bash
pm2 start ecosystem.config.js --env production
```

---

## Secrets Management (Advanced)

For enhanced security, use AWS Secrets Manager:

### Store Secrets
```bash
aws secretsmanager create-secret \
  --name synergysign/production/database \
  --secret-string '{"username":"user","password":"pass","host":"..."}'

aws secretsmanager create-secret \
  --name synergysign/production/stripe \
  --secret-string '{"secret_key":"sk_live_...","publishable_key":"pk_live_..."}'
```

### Load Secrets in Application
```javascript
// lib/secrets.ts
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager"

const client = new SecretsManagerClient({ region: "us-east-1" })

export async function getSecret(secretName: string) {
  const command = new GetSecretValueCommand({ SecretId: secretName })
  const response = await client.send(command)
  return JSON.parse(response.SecretString!)
}

// Usage
const dbCreds = await getSecret('synergysign/production/database')
const DATABASE_URL = `postgresql://${dbCreds.username}:${dbCreds.password}@${dbCreds.host}:5432/synergysign`
```

---

## Environment-Specific URLs

### Development
- URL: `http://localhost:3000`
- Database: Local PostgreSQL
- S3: LocalStack or test bucket
- Stripe: Test mode keys

### Staging
- URL: `https://staging.synergysign.com`
- Database: RDS db.t3.small
- S3: `synergysign-documents-staging`
- Stripe: Test mode keys

### Production
- URL: `https://app.synergysign.com`
- Database: RDS db.t3.large (multi-AZ)
- S3: `synergysign-documents-prod`
- Stripe: **LIVE mode keys** ⚠️

---

## Quick Setup for December 1st

**DAY 1 - TONIGHT (Nov 29):**
1. Create RDS database (30 min)
2. Create S3 bucket (10 min)
3. Set up Upstash Redis (5 min)
4. Generate NEXTAUTH_SECRET (1 min)
5. Create `.env.production` file (5 min)

**DAY 2 - SATURDAY (Nov 30):**
6. Switch Stripe to LIVE mode (10 min)
7. Set up Google OAuth2 or App Password (15 min)
8. Create Sentry project (10 min)
9. Test all connections (30 min)

**DAY 3 - SUNDAY (Dec 1):**
10. Final verification before 12 PM launch
11. Monitor error logs for missing variables

---

## Troubleshooting

### "DATABASE_URL is not defined"
- Check `.env.production` exists
- Verify `NODE_ENV=production` is set
- Restart application: `pm2 restart synergysign`

### "Invalid NEXTAUTH_SECRET"
- Must be at least 32 characters
- Regenerate: `openssl rand -base64 32`

### "AWS S3 access denied"
- Verify IAM user has `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` permissions
- Check bucket name matches `AWS_S3_BUCKET_NAME`

### "Stripe webhook signature verification failed"
- Get webhook secret from Stripe dashboard → Developers → Webhooks
- Ensure webhook URL is `https://app.synergysign.com/api/webhooks/stripe`

---

## Next Steps

- [ ] Create production `.env.production` file
- [ ] Set file permissions to 600
- [ ] Test environment with `scripts/test-env.js`
- [ ] Deploy to production server
- [ ] Verify all services connect successfully

---

*Document created: November 29, 2025*
*Ready for December 1st launch*
