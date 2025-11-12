import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("Missing STRIPE_SECRET_KEY in environment");
}

// ✅ Use the current literal type expected by Stripe
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-09-30.clover",
});

// Price IDs for monthly recurring subscriptions
// Get these from Stripe Dashboard after creating products
// Format: price_xxxxxxxxxxxxx
export const STRIPE_PRICES = {
  BASIC: process.env.STRIPE_BASIC_PRICE_ID || "",
  PRO: process.env.STRIPE_PRO_PRICE_ID || "",
} as const;

export const getStripeClient = () => stripe;

/**
 * Creates a Stripe Checkout Session for subscription
 * @param customerId - Stripe customer ID
 * @param priceId - Stripe price ID for the subscription plan
 * @param userId - User ID for metadata
 * @param successUrl - URL to redirect on successful payment
 * @param cancelUrl - URL to redirect on cancelled payment
 */
export const createCheckoutSession = async (
  customerId: string,
  priceId: string,
  userId: string,
  successUrl: string,
  cancelUrl: string
) => {
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    // Helpful to recover user context in webhooks
    client_reference_id: userId,
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    mode: "subscription",
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: {
      userId,
    },
    subscription_data: {
      metadata: {
        userId,
      },
    },
    // Security: Prevent the customer from modifying billing details during checkout
    allow_promotion_codes: true,
    billing_address_collection: "required",
    payment_method_collection: "always",
  });

  return session;
};

/**
 * Creates a Stripe customer or retrieves existing one
 * @param email - Customer email
 * @param name - Customer name
 * @param userId - User ID for metadata
 */
export const createOrGetCustomer = async (
  email: string,
  name: string,
  userId: string
) => {
  // Check if customer already exists
  const existingCustomers = await stripe.customers.list({
    email,
    limit: 1,
  });

  if (existingCustomers.data.length > 0) {
    return existingCustomers.data[0];
  }

  // Create new customer
  const customer = await stripe.customers.create({
    email,
    name,
    metadata: {
      userId,
    },
  });

  return customer;
};