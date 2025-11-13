# Stripe Pricing Setup Guide

## Overview
This guide shows you how to set up multiple subscription tiers with different billing cycles (monthly, quarterly, annual) in Stripe.

## Step 1: Create Products in Stripe Dashboard

1. Go to [Stripe Dashboard](https://dashboard.stripe.com) → **Products**
2. Click **+ Add Product** for each tier

### Basic Tier Product
- **Name**: `SynergySign Basic`
- **Description**: `Basic subscription tier with essential features`
- **Statement descriptor**: `SYNERGYSIGN BASIC`

### Pro Tier Product
- **Name**: `SynergySign Pro`
- **Description**: `Professional subscription tier with advanced features`
- **Statement descriptor**: `SYNERGYSIGN PRO`

## Step 2: Add Pricing Options for Each Product

For **each product** (Basic and Pro), add three pricing options:

### Monthly Pricing
- Click **Add another price**
- **Price**: Enter your monthly amount (e.g., $9.99)
- **Billing period**: `Monthly`
- **Usage type**: `Licensed` (standard subscription)
- **Currency**: USD (or your preferred currency)
- Click **Save**
- **Copy the Price ID** (format: `price_xxxxxxxxxxxxx`)

### Quarterly Pricing
- Click **Add another price**
- **Price**: Enter your quarterly amount (e.g., $26.99 - ~10% discount)
- **Billing period**: `Every 3 months`
- **Usage type**: `Licensed`
- **Currency**: USD
- Click **Save**
- **Copy the Price ID**

### Annual Pricing
- Click **Add another price**
- **Price**: Enter your annual amount (e.g., $99.99 - ~17% discount)
- **Billing period**: `Yearly`
- **Usage type**: `Licensed`
- **Currency**: USD
- Click **Save**
- **Copy the Price ID**

## Step 3: Update Environment Variables

Add all 6 price IDs to your `.env` file:

```env
# Stripe Basic Tier Price IDs
STRIPE_BASIC_MONTHLY_PRICE_ID=price_xxxxxxxxxxxxx
STRIPE_BASIC_QUARTERLY_PRICE_ID=price_xxxxxxxxxxxxx
STRIPE_BASIC_ANNUAL_PRICE_ID=price_xxxxxxxxxxxxx

# Stripe Pro Tier Price IDs
STRIPE_PRO_MONTHLY_PRICE_ID=price_xxxxxxxxxxxxx
STRIPE_PRO_QUARTERLY_PRICE_ID=price_xxxxxxxxxxxxx
STRIPE_PRO_ANNUAL_PRICE_ID=price_xxxxxxxxxxxxx
```

## Set Webhooks
Go to https://dashboard.stripe.com/webhooks and add endpoint to https://doc.synergysign.cloud/api/webhooks/stripe
Add event listeners for invoice.payment_succeeded and add any others as needed
Update webhook signing secret in .env to match one shown here

# For development
1. Get the stripe CLI
2. Run stripe listen --forward-to localhost:3000/api/webhook/stripe while running dev server

## Step 4: Optional - Set Up Recommended Features

### A. Tax Collection (Highly Recommended)
1. Go to **Settings** → **Tax**
2. Enable **Automatic tax collection**
3. Configure tax settings for your regions

### B. Customer Portal
1. Go to **Settings** → **Customer Portal**
2. Enable portal and configure allowed actions:
   - ✅ Update payment method
   - ✅ Cancel subscription
   - ✅ View invoices
   - ✅ Update billing information

### C. Email Receipts
1. Go to **Settings** → **Emails**
2. Enable:
   - ✅ Successful payments
   - ✅ Failed payments
   - ✅ Subscription changes

## Adding More Tiers (Enterprise, etc.)

To add an Enterprise tier:

1. **In Stripe Dashboard**: Create new product with 3 prices
2. **In `.env`**: Add environment variables
   ```env
   STRIPE_ENTERPRISE_MONTHLY_PRICE_ID=price_xxxxxxxxxxxxx
   STRIPE_ENTERPRISE_QUARTERLY_PRICE_ID=price_xxxxxxxxxxxxx
   STRIPE_ENTERPRISE_ANNUAL_PRICE_ID=price_xxxxxxxxxxxxx
   ```
3. **In `lib/stripe.ts`**: Add to STRIPE_PRICING object
   ```typescript
   ENTERPRISE: {
     monthly: process.env.STRIPE_ENTERPRISE_MONTHLY_PRICE_ID || "",
     quarterly: process.env.STRIPE_ENTERPRISE_QUARTERLY_PRICE_ID || "",
     annual: process.env.STRIPE_ENTERPRISE_ANNUAL_PRICE_ID || "",
   },
   ```
4. **In `prisma/schema.prisma`**: Add to SubscriptionTier enum
   ```prisma
   enum SubscriptionTier {
     FREE
     BASIC
     PRO
     ENTERPRISE
   }
   ```
5. Run migration: `npx prisma migrate dev --name add-enterprise-tier`

### All price changes need to be reflected in

Stripe dashboard
/dashboard/billing/page.tsx
/dashboard/billing/upgrade/page.tsx