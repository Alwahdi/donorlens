import Stripe from 'stripe';
import { env } from '../env.js';

export const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  typescript: true,
});

export default stripe;
