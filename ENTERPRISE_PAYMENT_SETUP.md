# Enterprise Payment Collection Setup Guide

## Overview

This system allows you to collect payment information during the enterprise request submission process. The payment method is stored securely in Stripe but not charged until an admin reviews and activates the enterprise account.

## Architecture

### Flow Diagram
```
User Submits Request → Collects Payment Method → Stores Customer ID → Admin Reviews → Creates Subscription
```

### Components

1. **Frontend (enterprise-contact page)**
   - Two-step form process:
     - Step 1: Company and contact information
     - Step 2: Payment method collection via Stripe Elements

2. **Backend APIs**
   - `/api/enterprise/setup-intent` - Creates Stripe Setup Intent
   - `/api/enterprise/request` - Saves request with Stripe customer ID
   - `/api/admin/enterprises` - Creates subscription using stored customer

3. **Database**
   - `EnterpriseRequests.stripeCustomerId` - Stores Stripe customer ID for later use

## Stripe Setup Requirements

### 1. Create Stripe Products and Prices

In your Stripe Dashboard:

1. **Navigate to Products**
   - Go to https://dashboard.stripe.com/products

2. **Create Enterprise Product**
   ```
   Product Name: Enterprise Plan
   Description: Enterprise subscription with custom licensing
   ```

3. **Create Recurring Prices**
   Create prices based on your licensing model:
   
   **Option A: Fixed Price per License**
   ```
   Pricing Model: Licensed
   Price per License: $X/month or $Y/year
   Billing Period: Monthly or Yearly
   ```

   **Option B: Custom Pricing**
   ```
   Pricing Model: Standard pricing
   Price: Custom amount
   Billing Period: Yearly
   ```

4. **Copy Price IDs**
   - After creating, copy the Price ID (e.g., `price_1AbCdEfGhIjKlMnO`)
   - You'll need this when creating subscriptions in the admin panel

### 2. Configure Environment Variables

Add to your `.env` file:

```bash
# Stripe API Keys
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...

# Enterprise Price IDs (from Step 1)
STRIPE_ENTERPRISE_MONTHLY_PRICE_ID=price_1AbCdEfGhIjKlMnO
STRIPE_ENTERPRISE_YEARLY_PRICE_ID=price_1AbCdEfGhIjKlMnO
```

### 3. Install Required Dependencies

```bash
npm install @stripe/stripe-js @stripe/react-stripe-js stripe
```

### 4. Run Database Migration

The schema has been updated with `stripeCustomerId` field:

```bash
npx prisma db push
npx prisma generate
```

## How It Works

### Step 1: User Submits Enterprise Request

1. User fills out company information form
2. User clicks "Continue to Payment"
3. Frontend calls `/api/enterprise/setup-intent` to initialize payment collection

**What happens in `/api/enterprise/setup-intent`:**
```typescript
// Creates or retrieves Stripe customer
const customer = await stripe.customers.create({
  email: userEmail,
  name: userName,
  metadata: {
    userId: userId,
    companyName: companyName,
  },
});

// Creates Setup Intent (doesn't charge)
const setupIntent = await stripe.setupIntents.create({
  customer: customer.id,
  payment_method_types: ['card'],
});

// Returns client secret and customer ID
return { clientSecret, customerId: customer.id };
```

### Step 2: Payment Method Collection

1. Stripe Elements renders secure payment form
2. User enters credit card information
3. Payment method is confirmed and attached to customer
4. **NO CHARGE IS MADE** - this is just storing the payment method

**Frontend flow:**
```typescript
const { error, setupIntent } = await stripe.confirmSetup({
  elements,
  redirect: 'if_required',
});

if (setupIntent.status === 'succeeded') {
  // Payment method successfully attached
  const customerId = setupIntent.customer;
  // Continue with request submission
}
```

### Step 3: Request Submission

The frontend sends the request with the Stripe customer ID:

```typescript
await fetch('/api/enterprise/request', {
  method: 'POST',
  body: JSON.stringify({
    companyName,
    contactName,
    email,
    licenses,
    message,
    stripeCustomerId, // Stored for later use
  }),
});
```

Database stores:
```
EnterpriseRequests {
  id: "req_123"
  companyName: "Acme Corp"
  stripeCustomerId: "cus_ABC123" ✅ Stored here
  ...
}
```

### Step 4: Admin Reviews and Approves

Admin goes to `/admin/enterprises/requests` and reviews pending requests.

### Step 5: Admin Creates Enterprise Account

When creating the enterprise account from the admin panel, provide:

1. **Request ID** (optional) - Links to the enterprise request
2. **Price ID** - The Stripe price to use for subscription
3. **Number of Licenses** - Quantity for the subscription

**What happens in `/api/admin/enterprises`:**

```typescript
// Retrieve stored customer ID from request
const enterpriseRequest = await prisma.enterpriseRequests.findUnique({
  where: { id: requestId },
});

const customerId = enterpriseRequest.stripeCustomerId;

// Create Stripe subscription (NOW charges the customer)
const subscription = await stripe.subscriptions.create({
  customer: customerId, // Uses stored customer
  items: [{
    price: priceId,
    quantity: licenses,
  }],
  metadata: {
    enterpriseName: name,
    licenses: licenses,
  },
});

// Save subscription ID to database
await prisma.subscription.create({
  userId: contactUserId,
  stripeSubscriptionId: subscription.id,
  tier: 'ENTERPRISE',
  status: 'ACTIVE',
});
```

## Benefits of This Approach

### For Users
- ✅ **Transparent Process**: Users know payment info is collected upfront
- ✅ **No Immediate Charge**: Payment method stored but not charged until approved
- ✅ **Faster Activation**: Once approved, subscription starts immediately

### For Admins
- ✅ **Automatic Billing**: Subscription created automatically when approved
- ✅ **No Manual Payment Collection**: No need to chase customers for payment info
- ✅ **Better Conversion**: Users committed with payment method on file

### Security
- ✅ **PCI Compliant**: Stripe Elements handles sensitive card data
- ✅ **No Card Data Storage**: Only Stripe customer ID stored in database
- ✅ **3D Secure Support**: Stripe handles authentication automatically

## Admin Panel Integration

### Update Admin Enterprise Creation Form

The admin form at `/admin/enterprises/create` should be updated to:

1. **Option to Link to Request**
   ```tsx
   <Select>
     <SelectTrigger>
       <SelectValue placeholder="Select pending request (optional)" />
     </SelectTrigger>
     <SelectContent>
       {pendingRequests.map(req => (
         <SelectItem value={req.id}>
           {req.companyName} - {req.licenses} licenses
           {req.stripeCustomerId && ' ✅ Payment Method Collected'}
         </SelectItem>
       ))}
     </SelectContent>
   </Select>
   ```

2. **Price Selection**
   ```tsx
   <Select name="priceId">
     <SelectTrigger>
       <SelectValue placeholder="Select subscription plan" />
     </SelectTrigger>
     <SelectContent>
       <SelectItem value={process.env.STRIPE_ENTERPRISE_MONTHLY_PRICE_ID}>
         Monthly - $X per license/month
       </SelectItem>
       <SelectItem value={process.env.STRIPE_ENTERPRISE_YEARLY_PRICE_ID}>
         Yearly - $Y per license/year (Save 20%)
       </SelectItem>
     </SelectContent>
   </Select>
   ```

3. **License Count Input**
   ```tsx
   <Input
     type="number"
     name="licenses"
     min="25"
     defaultValue={selectedRequest?.licenses || 25}
   />
   ```

### API Call from Admin Form

```typescript
const response = await fetch('/api/admin/enterprises', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: companyName,
    domain: emailDomain,
    contactName: contactName,
    contactEmail: contactEmail,
    requestId: selectedRequestId, // Links to request with payment info
    priceId: selectedPriceId,
    licenses: licenseCount,
    notes: adminNotes,
  }),
});
```

## Testing

### Test Mode Setup

1. **Use Stripe Test Keys**
   ```
   STRIPE_SECRET_KEY=sk_test_...
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
   ```

2. **Test Card Numbers**
   - Success: `4242 4242 4242 4242`
   - Requires 3D Secure: `4000 0027 6000 3184`
   - Decline: `4000 0000 0000 0002`

3. **Test Flow**
   ```
   1. Submit enterprise request as user
   2. Enter test card (4242 4242 4242 4242)
   3. Check Stripe Dashboard for new customer
   4. As admin, approve request and create enterprise
   5. Verify subscription created in Stripe
   6. Check that user can access enterprise features
   ```

## Production Checklist

- [ ] Replace test API keys with production keys
- [ ] Create production Stripe products and prices
- [ ] Update environment variables with production price IDs
- [ ] Test complete flow in production
- [ ] Set up Stripe webhooks for subscription events
- [ ] Configure email notifications for payment failures
- [ ] Document refund/cancellation procedures
- [ ] Set up monitoring for failed payments

## Webhook Setup (Recommended)

To handle subscription lifecycle events, set up webhooks:

1. **Create Webhook Endpoint**: `/api/webhooks/stripe`
2. **Subscribe to Events**:
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`

3. **Update Subscription Status**:
   ```typescript
   switch (event.type) {
     case 'invoice.payment_failed':
       // Update subscription status to PAST_DUE
       // Send notification to admin and customer
       break;
     case 'customer.subscription.deleted':
       // Update subscription status to CANCELLED
       // Revoke enterprise access
       break;
   }
   ```

## Support & Troubleshooting

### Common Issues

**Payment method not saving**
- Check that `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is set correctly
- Verify Stripe Elements is loading properly
- Check browser console for errors

**Subscription creation fails**
- Verify price ID is correct
- Check that customer has valid payment method
- Review Stripe Dashboard for detailed error messages

**Customer ID not found**
- Ensure request was submitted with payment method
- Check `EnterpriseRequests.stripeCustomerId` is populated
- Verify Prisma schema migration completed

### Getting Help

- **Stripe Documentation**: https://stripe.com/docs/billing/subscriptions/overview
- **Setup Intents Guide**: https://stripe.com/docs/payments/setup-intents
- **Test Cards**: https://stripe.com/docs/testing

## Additional Resources

- [Stripe Billing Best Practices](https://stripe.com/docs/billing/subscriptions/overview)
- [PCI Compliance with Stripe](https://stripe.com/docs/security/guide)
- [Handling Failed Payments](https://stripe.com/docs/billing/revenue-recovery)
