/**
 * Shared SaaS Subscription Plans & Billing Cycle Constants
 * Checkout strictly allows ONLY 3 Months, 6 Months, or 1 Year (plus 35-Day Free Trial).
 */

export const TRIAL_DAYS = 35;

export const BILLING_CYCLES = [
  {
    id: '3_months',
    label: '3 Months',
    shortLabel: '3 Mos',
    months: 3,
    badge: 'Starter Cycle',
    saveNote: 'Save vs monthly',
  },
  {
    id: '6_months',
    label: '6 Months',
    shortLabel: '6 Mos',
    months: 6,
    badge: 'Popular',
    saveNote: 'Save ~13%',
  },
  {
    id: '1_year',
    label: '1 Year',
    shortLabel: '1 Year',
    months: 12,
    badge: 'Best Value · 2 Mos Free',
    saveNote: 'Save ~17%',
  },
];

export const DEFAULT_PLANS = [
  {
    slug: 'starter',
    name: 'Starter',
    monthlyPrice: 499,
    prices: {
      '3_months': 1399,
      '6_months': 2599,
      '1_year': 4999,
    },
    max_employees: 3,
    max_products: 500,
    desc: 'Ideal for single-location retail shops and local boutiques.',
    features: [
      'Up to 3 staff members',
      'Store entrance QR generator',
      'Customer digital catalog & search',
      'Physical shelf breadcrumbs',
      'POS Counter Billing & Receipts',
      '35-day free full-feature trial',
    ],
    cta: 'Start 35-Day Free Trial',
    highlighted: false,
  },
  {
    slug: 'growth',
    name: 'Growth',
    monthlyPrice: 799,
    prices: {
      '3_months': 2199,
      '6_months': 4199,
      '1_year': 7999,
    },
    badge: 'MOST POPULAR',
    max_employees: 8,
    max_products: 2500,
    desc: 'For busy multi-rack stores needing auto staff dispatch & UPI soundbox sync.',
    features: [
      'Up to 8 staff members',
      'Interactive 2D store layout map',
      'Auto request dispatching',
      'UPI Soundbox Multi-Account Sync',
      'WhatsApp Bill & Due Reminders',
      '35-day free full-feature trial',
    ],
    cta: 'Start 35-Day Free Trial',
    highlighted: true,
  },
  {
    slug: 'business',
    name: 'Business',
    monthlyPrice: 1599,
    prices: {
      '3_months': 4399,
      '6_months': 8399,
      '1_year': 15999,
    },
    max_employees: 25,
    max_products: 15000,
    desc: 'For multi-floor department stores with automated WhatsApp API & deep analytics.',
    features: [
      'Up to 25 staff members',
      'Multi-floor department layout',
      'Automated inventory & demand loss',
      'WhatsApp Meta/Twilio API Integration',
      'Priority onboarding & support',
      '35-day free full-feature trial',
    ],
    cta: 'Start 35-Day Free Trial',
    highlighted: false,
  },
];

export const getPlanCyclePrice = (plan, cycle = '3_months') => {
  if (!plan) return 0;
  // Support API Plan model shape (price_3_months, price_6_months, price_1_year)
  if (cycle === '3_months' && Number(plan.price_3_months) > 0) return Number(plan.price_3_months);
  if (cycle === '6_months' && Number(plan.price_6_months) > 0) return Number(plan.price_6_months);
  if (cycle === '1_year' && Number(plan.price_1_year) > 0) return Number(plan.price_1_year);

  // Support DEFAULT_PLANS shape
  if (plan.prices?.[cycle]) return Number(plan.prices[cycle]);

  const fallback = DEFAULT_PLANS.find((p) => p.slug === (plan.slug || plan.id));
  if (fallback?.prices?.[cycle]) return fallback.prices[cycle];

  const monthly = Number(plan.price || plan.monthlyPrice || 499);
  if (cycle === '6_months') return Math.round(monthly * 6 * 0.87);
  if (cycle === '1_year') return Math.round(monthly * 10);
  return Math.round(monthly * 3 * 0.93);
};

export const getCycleMeta = (cycle = '3_months') =>
  BILLING_CYCLES.find((c) => c.id === cycle) || BILLING_CYCLES[0];

export const formatInr = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
