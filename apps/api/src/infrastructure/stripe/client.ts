import Stripe from 'stripe';
import { env } from '../env.js';
import { CircuitBreaker } from '../resilience/circuit-breaker.js';

export const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  typescript: true,
});

export const stripeBreaker = new CircuitBreaker({
  name: 'stripe',
  failureThreshold: 5,
  resetTimeout: 30_000,
  isTransient: (err) => {
    if (err instanceof Stripe.errors.StripeConnectionError) return true;
    if (err instanceof Stripe.errors.StripeAPIError) return true;
    if (err instanceof Stripe.errors.StripeRateLimitError) return true;
    return false;
  },
});

export default stripe;
