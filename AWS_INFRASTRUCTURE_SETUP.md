# AWS Infrastructure Setup Guide

**For December 1st, 2025 Launch - 500K Users**
**Timeline**: Tonight + Saturday (Nov 29-30)

---

## Architecture Overview

```
Internet
    │
    ├─> CloudFlare (DNS + DDoS Protection)
    │
    └─> AWS Route 53
         │
         └─> Application Load Balancer (SSL Termination)
              │
              ├─> EC2 Auto Scaling Group (3-5 instances)
              │    └─> Next.js Application (Port 3000)
              │
              ├─> RDS PostgreSQL (Multi-AZ)
              │
              └─> S3 + CloudFront (Document Storage)
```

**Estimated Setup Time**: 4-6 hours
**Estimated Cost**: $300-500/month at 500K users

---

## Phase 1: Database Setup (RDS PostgreSQL)

**Timeline**: TONIGHT (1 hour)
**Critical**: Must complete before deployment

### Step 1: Create RDS Instance

1. **Go to AWS RDS Console**
   - Region: `us-east-1` (or your preferred region)

2. **Create Database**
   - Choose: PostgreSQL 15.x
   - Template: Production
   - DB instance identifier: `synergysign-prod`

3. **Instance Configuration**
   - DB instance class: `db.t3.large` (2 vCPU, 8 GB RAM)
     - Week 1 (5K users): db.t3.large is fine
     - Week 2 (50K users): Scale to db.t3.xlarge
     - Week 3+ (500K users): Scale to db.r5.2xlarge

4. **Storage**
   - Storage type: General Purpose (SSD) gp3
   - Allocated storage: 100 GB
   - Enable storage autoscaling: Yes
   - Maximum storage: 500 GB

5. **Availability & Durability**
   - Multi-AZ deployment: **YES** (critical!)
   - Standby instance in different AZ

6. **Connectivity**
   - VPC: Default (or create new)
   - Public access: **NO** (access only from EC2)
   - VPC security group: Create new `synergysign-db-sg`
     - Inbound: PostgreSQL (5432) from EC2 security group only

7. **Database Authentication**
   - Username: `synergysign_admin`
   - Password: **Generate strong password** (save to .env!)

8. **Additional Configuration**
   - Initial database name: `synergysign`
   - Backup retention: 7 days
   - Enable encryption: **YES**
   - Monitoring: Enhanced monitoring (60 seconds)
   - Log exports: Enable PostgreSQL log

9. **Click "Create database"**
   - Wait ~15 minutes for creation

### Step 2: Configure Security Group

```bash
# Get your EC2 security group ID
EC2_SG_ID="sg-xxxxx"

# Allow PostgreSQL access from EC2 instances
aws ec2 authorize-security-group-ingress \
  --group-id <RDS_SECURITY_GROUP_ID> \
  --protocol tcp \
  --port 5432 \
  --source-group $EC2_SG_ID
```

### Step 3: Get Connection String

```bash
# From RDS console, copy endpoint
# Format: synergysign-prod.xxxxx.us-east-1.rds.amazonaws.com

# Create DATABASE_URL
DATABASE_URL="postgresql://synergysign_admin:<PASSWORD>@synergysign-prod.xxxxx.us-east-1.rds.amazonaws.com:5432/synergysign?sslmode=require"
```

### Step 4: Test Connection

```bash
# From EC2 instance
psql "$DATABASE_URL" -c "SELECT version();"

# Should show PostgreSQL 15.x
```

### Step 5: Run Migrations

```bash
# On your application server
npx prisma migrate deploy
npx prisma db seed # If you have seed data
```

**RDS Setup Cost**:
- db.t3.large: ~$120/month
- db.t3.xlarge: ~$240/month
- db.r5.2xlarge: ~$580/month
- Storage (100 GB): ~$12/month
- **Total Week 1**: ~$132/month

---

## Phase 2: File Storage (S3 + CloudFront)

**Timeline**: TONIGHT (30 minutes)

### Step 1: Create S3 Bucket

```bash
# Create bucket
aws s3 mb s3://synergysign-documents-prod --region us-east-1

# Enable versioning (for recovery)
aws s3api put-bucket-versioning \
  --bucket synergysign-documents-prod \
  --versioning-configuration Status=Enabled

# Enable encryption
aws s3api put-bucket-encryption \
  --bucket synergysign-documents-prod \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      }
    }]
  }'

# Block public access (documents are private!)
aws s3api put-public-access-block \
  --bucket synergysign-documents-prod \
  --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

### Step 2: Configure CORS

```bash
# Create cors.json
cat > /tmp/cors.json << EOF
{
  "CORSRules": [
    {
      "AllowedOrigins": ["https://app.synergysign.com"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE"],
      "AllowedHeaders": ["*"],
      "MaxAgeSeconds": 3000
    }
  ]
}
EOF

# Apply CORS
aws s3api put-bucket-cors \
  --bucket synergysign-documents-prod \
  --cors-configuration file:///tmp/cors.json
```

### Step 3: Create IAM User for Application

```bash
# Create IAM user
aws iam create-user --user-name synergysign-s3-user

# Create policy
cat > /tmp/s3-policy.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::synergysign-documents-prod",
        "arn:aws:s3:::synergysign-documents-prod/*"
      ]
    }
  ]
}
EOF

# Attach policy
aws iam put-user-policy \
  --user-name synergysign-s3-user \
  --policy-name SynergySignS3Access \
  --policy-document file:///tmp/s3-policy.json

# Create access keys
aws iam create-access-key --user-name synergysign-s3-user
# SAVE THE ACCESS KEY ID AND SECRET ACCESS KEY!
```

### Step 4: Set Up CloudFront CDN (Optional but recommended)

```bash
# Create CloudFront distribution
aws cloudfront create-distribution --distribution-config '{
  "CallerReference": "synergysign-prod-'$(date +%s)'",
  "Aliases": {
    "Quantity": 1,
    "Items": ["cdn.synergysign.com"]
  },
  "Origins": {
    "Quantity": 1,
    "Items": [{
      "Id": "S3-synergysign-documents-prod",
      "DomainName": "synergysign-documents-prod.s3.us-east-1.amazonaws.com",
      "S3OriginConfig": {
        "OriginAccessIdentity": ""
      }
    }]
  },
  "DefaultCacheBehavior": {
    "TargetOriginId": "S3-synergysign-documents-prod",
    "ViewerProtocolPolicy": "redirect-to-https",
    "MinTTL": 0,
    "DefaultTTL": 86400,
    "MaxTTL": 31536000
  },
  "Enabled": true
}'
```

**S3 + CloudFront Cost**:
- S3 storage (10 TB at 500K users): ~$230/month
- S3 requests: ~$50/month
- CloudFront (optional): ~$85/month
- **Total**: ~$365/month

---

## Phase 3: Application Servers (EC2)

**Timeline**: SATURDAY MORNING (2 hours)

### Step 1: Create Launch Template

1. **Go to EC2 Console** → Launch Templates

2. **Create Template**
   - Name: `synergysign-prod-template`
   - AMI: Ubuntu 22.04 LTS
   - Instance type: `t3.large` (2 vCPU, 8 GB RAM)

3. **Network Settings**
   - VPC: Same as RDS
   - Security group: Create `synergysign-app-sg`
     - Inbound:
       - HTTP (80) from ALB security group
       - HTTPS (443) from ALB security group
       - SSH (22) from your IP only
     - Outbound: All traffic

4. **Advanced Details**
   - IAM instance profile: Create one with S3 access
   - User data script:

```bash
#!/bin/bash
# Update system
apt-get update && apt-get upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# Install PM2
npm install -g pm2

# Install Git
apt-get install -y git

# Clone repository (use your actual repo)
cd /opt
git clone https://github.com/your-org/synergysign.git
cd synergysign

# Install dependencies
npm install --production

# Create .env.production
cat > .env.production << 'EOF'
DATABASE_URL="${DATABASE_URL}"
NEXTAUTH_URL="${NEXTAUTH_URL}"
NEXTAUTH_SECRET="${NEXTAUTH_SECRET}"
AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID}"
AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY}"
AWS_S3_BUCKET_NAME="${AWS_S3_BUCKET_NAME}"
AWS_REGION="us-east-1"
UPSTASH_REDIS_REST_URL="${UPSTASH_REDIS_REST_URL}"
UPSTASH_REDIS_REST_TOKEN="${UPSTASH_REDIS_REST_TOKEN}"
STRIPE_SECRET_KEY="${STRIPE_SECRET_KEY}"
STRIPE_PUBLISHABLE_KEY="${STRIPE_PUBLISHABLE_KEY}"
EOF

# Build application
NODE_ENV=production npm run build

# Start with PM2
pm2 start npm --name synergysign -- start
pm2 startup
pm2 save

# Configure health check endpoint
echo "Application started on port 3000"
```

### Step 2: Create Auto Scaling Group

```bash
# Create Auto Scaling Group
aws autoscaling create-auto-scaling-group \
  --auto-scaling-group-name synergysign-prod-asg \
  --launch-template LaunchTemplateName=synergysign-prod-template,Version='$Latest' \
  --min-size 3 \
  --max-size 20 \
  --desired-capacity 5 \
  --health-check-type ELB \
  --health-check-grace-period 300 \
  --vpc-zone-identifier "subnet-xxxxx,subnet-yyyyy" \
  --target-group-arns "arn:aws:elasticloadbalancing:..." \
  --tags "Key=Name,Value=synergysign-prod,PropagateAtLaunch=true"
```

### Step 3: Configure Scaling Policies

```bash
# Scale up when CPU > 70%
aws autoscaling put-scaling-policy \
  --auto-scaling-group-name synergysign-prod-asg \
  --policy-name scale-up-policy \
  --scaling-adjustment 2 \
  --adjustment-type ChangeInCapacity \
  --cooldown 300

# Scale down when CPU < 30%
aws autoscaling put-scaling-policy \
  --auto-scaling-group-name synergysign-prod-asg \
  --policy-name scale-down-policy \
  --scaling-adjustment -1 \
  --adjustment-type ChangeInCapacity \
  --cooldown 300
```

**EC2 Cost** (Week 1 with 5 instances):
- t3.large × 5: ~$375/month
- Data transfer: ~$50/month
- **Total**: ~$425/month

**Scaling for 500K users** (Week 4+):
- t3.large × 40-60: ~$3,000-4,500/month

---

## Phase 4: Load Balancer Setup

**Timeline**: SATURDAY AFTERNOON (1 hour)

### Step 1: Create Application Load Balancer

```bash
# Create ALB
aws elbv2 create-load-balancer \
  --name synergysign-prod-alb \
  --subnets subnet-xxxxx subnet-yyyyy \
  --security-groups sg-xxxxx \
  --scheme internet-facing \
  --type application \
  --ip-address-type ipv4
```

### Step 2: Create Target Group

```bash
# Create target group
aws elbv2 create-target-group \
  --name synergysign-prod-tg \
  --protocol HTTP \
  --port 3000 \
  --vpc-id vpc-xxxxx \
  --health-check-enabled \
  --health-check-protocol HTTP \
  --health-check-path /api/health \
  --health-check-interval-seconds 30 \
  --health-check-timeout-seconds 5 \
  --healthy-threshold-count 2 \
  --unhealthy-threshold-count 3
```

### Step 3: Request SSL Certificate (AWS Certificate Manager)

```bash
# Request certificate
aws acm request-certificate \
  --domain-name app.synergysign.com \
  --subject-alternative-names '*.synergysign.com' \
  --validation-method DNS

# Follow DNS validation steps in ACM console
# Add CNAME records to your DNS provider
```

### Step 4: Create HTTPS Listener

```bash
# Get certificate ARN from ACM
CERT_ARN="arn:aws:acm:us-east-1:123456789:certificate/xxxxx"

# Create HTTPS listener
aws elbv2 create-listener \
  --load-balancer-arn <ALB_ARN> \
  --protocol HTTPS \
  --port 443 \
  --certificates CertificateArn=$CERT_ARN \
  --default-actions Type=forward,TargetGroupArn=<TARGET_GROUP_ARN>

# Create HTTP → HTTPS redirect
aws elbv2 create-listener \
  --load-balancer-arn <ALB_ARN> \
  --protocol HTTP \
  --port 80 \
  --default-actions Type=redirect,RedirectConfig='{Protocol=HTTPS,Port=443,StatusCode=HTTP_301}'
```

**ALB Cost**:
- Load balancer hours: ~$22/month
- LCU (Load Capacity Units): ~$20-100/month
- **Total**: ~$50-130/month

---

## Phase 5: DNS Configuration

**Timeline**: SATURDAY EVENING (30 minutes)

### Option 1: Route 53 (Recommended)

```bash
# Create hosted zone
aws route53 create-hosted-zone \
  --name synergysign.com \
  --caller-reference $(date +%s)

# Create A record for app.synergysign.com → ALB
aws route53 change-resource-record-sets \
  --hosted-zone-id Z1234567890ABC \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "app.synergysign.com",
        "Type": "A",
        "AliasTarget": {
          "HostedZoneId": "<ALB_HOSTED_ZONE_ID>",
          "DNSName": "<ALB_DNS_NAME>",
          "EvaluateTargetHealth": true
        }
      }
    }]
  }'
```

### Option 2: CloudFlare (Alternative)

1. Point your domain nameservers to CloudFlare
2. Add A record: `app` → ALB DNS name (flattened)
3. Enable "Proxy" (orange cloud)
4. SSL/TLS mode: Full (strict)

---

## Phase 6: Monitoring & Alerts

**Timeline**: SATURDAY EVENING (1 hour)

### Set Up CloudWatch Alarms

```bash
# High CPU alarm
aws cloudwatch put-metric-alarm \
  --alarm-name synergysign-high-cpu \
  --alarm-description "CPU > 80%" \
  --metric-name CPUUtilization \
  --namespace AWS/EC2 \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions <SNS_TOPIC_ARN>

# Database connections alarm
aws cloudwatch put-metric-alarm \
  --alarm-name synergysign-db-connections \
  --metric-name DatabaseConnections \
  --namespace AWS/RDS \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions <SNS_TOPIC_ARN>

# 5XX errors alarm
aws cloudwatch put-metric-alarm \
  --alarm-name synergysign-5xx-errors \
  --metric-name HTTPCode_Target_5XX_Count \
  --namespace AWS/ApplicationELB \
  --statistic Sum \
  --period 60 \
  --threshold 10 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions <SNS_TOPIC_ARN>
```

### Set Up SNS for Alerts

```bash
# Create SNS topic
aws sns create-topic --name synergysign-prod-alerts

# Subscribe your email
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:123456789:synergysign-prod-alerts \
  --protocol email \
  --notification-endpoint ops@synergysign.com
```

---

## Complete Infrastructure Cost Breakdown

### Week 1 (5,000 users)
- RDS (db.t3.large): $132/month
- EC2 (5 × t3.large): $375/month
- ALB: $50/month
- S3 + CloudFront: $100/month
- Data transfer: $50/month
- **TOTAL: ~$700/month**

### Week 2 (50,000 users)
- RDS (db.t3.xlarge): $240/month
- EC2 (10 × t3.large): $750/month
- ALB: $80/month
- S3 + CloudFront: $200/month
- Data transfer: $100/month
- **TOTAL: ~$1,370/month**

### Week 4+ (500,000 users)
- RDS (db.r5.2xlarge): $580/month
- EC2 (40-60 × t3.large): $3,000-4,500/month
- ALB: $130/month
- S3 + CloudFront: $365/month
- Data transfer: $500/month
- Upstash: $400/month
- **TOTAL: ~$5,000-6,500/month**

---

## Deployment Checklist

### Tonight (Nov 29) ✅
- [ ] Create RDS PostgreSQL instance
- [ ] Wait for RDS to be available (~15 min)
- [ ] Configure security groups
- [ ] Test database connection
- [ ] Run Prisma migrations
- [ ] Create S3 bucket
- [ ] Configure S3 encryption & CORS
- [ ] Create IAM user for S3 access
- [ ] Save all credentials to `.env.production`

### Saturday Morning (Nov 30) ✅
- [ ] Create EC2 launch template
- [ ] Create Auto Scaling Group
- [ ] Configure scaling policies
- [ ] Verify instances are healthy

### Saturday Afternoon (Nov 30) ✅
- [ ] Create Application Load Balancer
- [ ] Create target group
- [ ] Request SSL certificate from ACM
- [ ] Configure HTTPS listener
- [ ] Set up HTTP → HTTPS redirect

### Saturday Evening (Nov 30) ✅
- [ ] Configure DNS (Route 53 or CloudFlare)
- [ ] Verify SSL certificate
- [ ] Set up CloudWatch alarms
- [ ] Create SNS topic for alerts
- [ ] Test full stack end-to-end

### Sunday Morning (Dec 1) ✅
- [ ] Final smoke tests
- [ ] Load test with 1,000 concurrent users
- [ ] Verify monitoring dashboards
- [ ] **GO/NO-GO at 12:00 PM**

---

## Emergency Rollback Plan

If something goes wrong:

1. **DNS Rollback**: Point DNS back to old server
2. **Database Rollback**: Restore from automated backup
3. **Code Rollback**: Revert to previous Git commit
4. **Scale Down**: Reduce EC2 instances to save costs

---

## Next Steps

1. **Start NOW**: Create RDS database
2. **TONIGHT**: Set up S3 bucket
3. **SATURDAY**: Deploy EC2 + ALB
4. **SUNDAY**: Final testing + launch

---

*Infrastructure guide created: November 29, 2025*
*Target launch: December 1, 2025 12:00 PM*
