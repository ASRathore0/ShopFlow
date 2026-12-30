import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  QrCode, ArrowRight, CheckCircle2, Users, Layers, ShieldCheck,
  Sparkles, Smartphone, MapPin, Check, Receipt, MessageSquare,
  Store, Volume2, Laptop, Shirt, Footprints, Sofa, Hammer,
  ShoppingBag, Glasses, Play, ChevronRight, Lock
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import OnboardShopModal from '../components/OnboardShopModal';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  DEFAULT_PLANS,
  BILLING_CYCLES,
  TRIAL_DAYS,
  getPlanCyclePrice,
  getCycleMeta,
  formatInr,
} from '../utils/subscriptionPlans';

// Custom editorial retail brand photography (bundled via Vite)
import heroShowroomImg from '../assets/marketing/hero-showroom.jpg';
import featureQrImg from '../assets/marketing/feature-qr-shopping.jpg';
import featurePosImg from '../assets/marketing/feature-pos-whatsapp.jpg';
import featureStaffImg from '../assets/marketing/feature-inventory-staff.jpg';
import catElectronicsImg from '../assets/marketing/cat-electronics.jpg';
import catClothingImg from '../assets/marketing/cat-clothing.jpg';
import catFootwearImg from '../assets/marketing/cat-footwear.jpg';
import catFurnitureImg from '../assets/marketing/cat-furniture.jpg';
import catCosmeticsImg from '../assets/marketing/cat-cosmetics.jpg';
import catHardwareImg from '../assets/marketing/cat-hardware.jpg';
import catGroceryImg from '../assets/marketing/cat-grocery.jpg';
import catEyewearImg from '../assets/marketing/cat-eyewear.jpg';

const RETAIL_VERTICALS = [
  { name: 'Electronics & Gadgets', desc: 'Specs, variants & counter demos', image: catElectronicsImg, slug: 'abc-electronics', demo: true },
  { name: 'Clothing & Fashion', desc: 'Sizes, colors & rack finder', image: catClothingImg, slug: 'urban-vogue', demo: true },
  { name: 'Footwear & Sneakers', desc: 'Box location & size check', image: catFootwearImg },
  { name: 'Furniture & Decor', desc: 'Showroom floor & bay stock', image: catFurnitureImg },
  { name: 'Cosmetics & Beauty', desc: 'Shades, brands & shelf tags', image: catCosmeticsImg },
  { name: 'Hardware & Tools', desc: 'Bin codes & fast lookup', image: catHardwareImg },
  { name: 'Grocery & General', desc: 'Aisles, MRP & quick POS', image: catGroceryImg },
  { name: 'Eyewear & Optical', desc: 'Frames, trays & trial log', image: catEyewearImg },
];

export default function LandingPage() {
  const { user, isAuthenticated, isInitialized, quickLoginAs } = useAuth();
  const navigate = useNavigate();
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [onboardPlan, setOnboardPlan] = useState('growth');
  const [selectedCycle, setSelectedCycle] = useState('3_months');
  const [showcaseShops, setShowcaseShops] = useState([]);
  const [activeShowcaseShopId, setActiveShowcaseShopId] = useState(null);
  const [liveDemoUrl, setLiveDemoUrl] = useState('/shop/abc-electronics');

  useEffect(() => {
    let active = true;
    api.get('/public/showcase-shops')
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res?.data?.data)) {
          setShowcaseShops(res.data.data);
        }
        if (res?.data?.live_demo_url) {
          setLiveDemoUrl(res.data.live_demo_url);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // Redirect authenticated users directly to their workspace
  useEffect(() => {
    if (isInitialized && isAuthenticated && user) {
      if (user.role === 'super_admin') {
        navigate('/super-admin', { replace: true });
      } else if (['shop_owner', 'manager'].includes(user.role)) {
        navigate('/admin', { replace: true });
      } else if (['staff', 'cashier'].includes(user.role)) {
        navigate('/staff', { replace: true });
      }
    }
  }, [isInitialized, isAuthenticated, user, navigate]);

  if (isInitialized && isAuthenticated && user) {
    return null;
  }

  const handleLaunchRole = async (role, destination) => {
    await quickLoginAs(role);
    navigate(destination);
  };

  const handleOnboardClick = (plan = 'growth') => {
    setOnboardPlan(plan);
    setShowOnboardModal(true);
  };

  const cycleMeta = getCycleMeta(selectedCycle);

  return (
    <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 font-sans selection:bg-blue-600 selection:text-white transition-colors duration-200 overflow-x-hidden w-full">
      <Navbar />

      {/* ============================================================
          1. HERO SECTION: Editorial Full-Bleed Visual (Minimal & Iconic)
         ============================================================ */}
      <section className="relative min-h-[calc(100svh-4rem)] lg:min-h-[680px] flex items-end overflow-hidden bg-slate-950">
        {/* Full-bleed Showroom Photograph */}
        <img
          src={heroShowroomImg}
          alt="Modern upscale retail showroom powered by ShopsFlow"
          className="absolute inset-0 w-full h-full object-cover object-[72%_center] lg:object-center"
        />

        {/* Silky Bottom & Left Gradient: Photo breathes on top/right, text pops on calm dark velvet */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 via-42% to-slate-950/10" />
        <div className="pointer-events-none hidden lg:block absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/30 to-transparent" />

        <div className="max-w-7xl w-full mx-auto px-5 sm:px-8 lg:px-12 pb-11 sm:pb-14 lg:pb-16 relative z-10">
          <div className="max-w-xl text-center lg:text-left mx-auto lg:mx-0">
            <h1 className="text-[2.2rem] leading-[1.06] sm:text-5xl lg:text-[3.9rem] font-black tracking-[-0.035em] text-white drop-shadow-sm">
              Run your store like a{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-200 via-white to-emerald-300">
                flagship brand.
              </span>
            </h1>

            <p className="mt-3 sm:mt-4 text-[13px] sm:text-base lg:text-lg text-slate-200/95 font-medium tracking-wide max-w-md mx-auto lg:mx-0">
              QR shopping &middot; Smart POS &middot; Auto WhatsApp PDF
            </p>

            {/* Clean Single-Row Action Bar */}
            <div className="mt-6 flex items-center justify-center lg:justify-start gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => handleOnboardClick('growth')}
                className="px-6 py-3 sm:px-7 sm:py-3.5 rounded-full bg-white hover:bg-slate-100 text-slate-950 font-extrabold text-xs sm:text-sm shadow-2xl shadow-black/35 transition-all active:scale-[0.97] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>Start Free Trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {/^https?:\/\//i.test(liveDemoUrl) ? (
                <a
                  href={liveDemoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-3 sm:px-6 sm:py-3.5 rounded-full bg-white/12 hover:bg-white/22 backdrop-blur-md text-white border border-white/25 font-bold text-xs sm:text-sm transition-all inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4 text-emerald-300" />
                  <span>Live Demo</span>
                </a>
              ) : (
                <Link
                  to={liveDemoUrl}
                  className="px-5 py-3 sm:px-6 sm:py-3.5 rounded-full bg-white/12 hover:bg-white/22 backdrop-blur-md text-white border border-white/25 font-bold text-xs sm:text-sm transition-all inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4 text-emerald-300" />
                  <span>Live Demo</span>
                </Link>
              )}
            </div>

            <p className="mt-4 text-[11px] font-medium text-white/65 tracking-wide">
              {TRIAL_DAYS} days free &middot; No card needed &middot; Zero app download
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================
          2. METRICS / VALUE BENTO STRIP
         ============================================================ */}
      <section className="relative py-10 sm:py-14 bg-white dark:bg-[#0D0E12] border-b border-slate-200/80 dark:border-zinc-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              {
                value: '0 Apps',
                label: 'Instant scan & browse in any browser',
                icon: Smartphone,
                accent: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 ring-blue-500/15',
              },
              {
                value: '3× Faster',
                label: 'Exact floor, aisle & rack lookup',
                icon: MapPin,
                accent: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 ring-indigo-500/15',
              },
              {
                value: 'Auto Bill',
                label: 'Official bills via Meta WhatsApp API',
                icon: Receipt,
                accent: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-emerald-500/15',
              },
              {
                value: `${TRIAL_DAYS} Days`,
                label: 'Full-feature trial, no card needed',
                icon: ShieldCheck,
                accent: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-amber-500/15',
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.value}
                  className="p-4 sm:p-5 rounded-2xl bg-[#FAFAF9] dark:bg-[#14151A] border border-slate-200/80 dark:border-zinc-800/80 hover:border-slate-300 dark:hover:border-zinc-700 transition-colors flex flex-col gap-3"
                >
                  <div className={`w-9 h-9 rounded-xl ${stat.accent} ring-1 flex items-center justify-center`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-black tracking-tight text-slate-950 dark:text-white leading-tight">
                      {stat.value}
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 leading-snug mt-1">
                      {stat.label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ============================================================
              2B. LIVE ONBOARDED STORES: Premium Elevated Logo Stack
             ============================================================ */}
          {showcaseShops.length > 0 && (() => {
            const activeShop = showcaseShops.find((s) => s.id === activeShowcaseShopId) || null;
            return (
              <div className="rounded-3xl bg-gradient-to-b from-slate-50 to-white dark:from-[#14151A] dark:to-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm px-5 py-6 sm:px-8 sm:py-7 text-center space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-600 dark:text-zinc-300">
                    {showcaseShops.length} Live {showcaseShops.length === 1 ? 'Store' : 'Stores'} on ShopsFlow
                  </span>
                </div>

                {/* Overlapping Circular Logo Queue */}
                <div className="flex items-center justify-center pt-1">
                  <div className="flex items-center justify-center -space-x-2.5 sm:-space-x-3 flex-wrap gap-y-2">
                    {showcaseShops.slice(0, 12).map((shop) => {
                      const isSelected = activeShowcaseShopId === shop.id;
                      return (
                        <button
                          key={shop.id}
                          type="button"
                          onClick={() => setActiveShowcaseShopId(isSelected ? null : shop.id)}
                          aria-label={`View ${shop.name}`}
                          title={shop.name}
                          className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden transition-all duration-200 cursor-pointer focus:outline-none ${
                            isSelected
                              ? 'z-20 scale-110 ring-[3px] ring-blue-600 shadow-xl shadow-blue-600/25'
                              : 'ring-[3px] ring-white dark:ring-[#14151A] hover:z-10 hover:scale-110 hover:ring-blue-400 shadow-md shadow-slate-900/10 dark:shadow-black/40'
                          }`}
                        >
                          {shop.logo_url ? (
                            <img
                              src={shop.logo_url}
                              alt={shop.name}
                              loading="lazy"
                              className="w-full h-full object-cover bg-white dark:bg-zinc-800"
                            />
                          ) : (
                            <span className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 dark:from-zinc-700 dark:to-zinc-900 text-white text-sm font-black flex items-center justify-center">
                              {(shop.name || 'S').charAt(0).toUpperCase()}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {showcaseShops.length > 12 && (
                      <span className="relative z-0 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-slate-900 dark:bg-white ring-[3px] ring-white dark:ring-[#14151A] text-white dark:text-slate-900 text-xs font-black flex items-center justify-center shadow-md">
                        +{showcaseShops.length - 12}
                      </span>
                    )}
                  </div>
                </div>

                {/* Revealed Store Spotlight Pill */}
                <div className="min-h-[44px] flex items-center justify-center">
                  {activeShop ? (
                    <div className="inline-flex items-center gap-3 pl-2 pr-2.5 py-1.5 rounded-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 shadow-lg shadow-slate-900/5 max-w-full">
                      {activeShop.logo_url ? (
                        <img
                          src={activeShop.logo_url}
                          alt={activeShop.name}
                          className="w-8 h-8 rounded-full object-cover bg-slate-100 dark:bg-zinc-800 border border-slate-200/70 dark:border-zinc-700 shrink-0"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-slate-900 dark:bg-zinc-800 text-white text-xs font-black flex items-center justify-center shrink-0">
                          {(activeShop.name || 'S').charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="text-left min-w-0 pr-1">
                        <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {activeShop.name}
                        </div>
                        {activeShop.shop_type && (
                          <div className="text-[10px] font-semibold text-slate-400 capitalize truncate">
                            {activeShop.shop_type.replace('_', ' ')}
                          </div>
                        )}
                      </div>
                      <Link
                        to={`/shop/${activeShop.slug}`}
                        className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-950 hover:bg-blue-600 dark:bg-white dark:hover:bg-blue-500 text-white dark:text-slate-950 dark:hover:text-white text-[11px] font-bold transition-colors"
                      >
                        <span>Visit</span>
                        <ChevronRight className="w-3 h-3" />
                      </Link>
                    </div>
                  ) : (
                    <p className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                      Tap any store logo to preview &amp; visit
                    </p>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* ============================================================
          3. HOW IT WORKS: 3 Simple Visual Steps
         ============================================================ */}
      <section id="how-it-works" className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center space-y-3 mb-12 sm:mb-16">
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
              How It Works
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white">
              From walk-in to WhatsApp receipt in 3 steps.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400">
              Simple for customers, effortless for staff, crystal clear for store owners.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {[
              {
                step: '01',
                title: 'Shoppers Scan Entrance QR',
                desc: 'Customers point their phone camera at your store plaque to browse live products, prices, and stock, with no app download needed.',
                icon: QrCode,
                accent: 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400',
              },
              {
                step: '02',
                title: 'Staff Locate & Assist',
                desc: 'A single tap on "Show Me" pings your floor team with the exact Floor, Aisle, Rack, and Shelf location for instant service.',
                icon: MapPin,
                accent: 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
              },
              {
                step: '03',
                title: 'Bill & Auto-Send on WhatsApp',
                desc: 'Generate a bill in POS and automatically deliver a branded PDF invoice with a direct Order Details button on WhatsApp.',
                icon: Receipt,
                accent: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between">
                    <div className={`w-11 h-11 rounded-2xl ${item.accent} flex items-center justify-center`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-black font-mono text-slate-300 dark:text-zinc-600">
                      STEP {item.step}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          4. EDITORIAL FEATURE SHOWCASES: Real Photographs
         ============================================================ */}
      <section className="py-12 sm:py-20 bg-white dark:bg-[#0D0E12] border-y border-slate-200/80 dark:border-zinc-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20 sm:space-y-28">
          {/* Showcase 1: QR Shopping */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <div className="rounded-3xl overflow-hidden border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-900/5">
                <img
                  src={featureQrImg}
                  alt="Customer scanning minimalist store QR standee on smartphone"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-5">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">
                <Smartphone className="w-3.5 h-3.5" />
                Zero-App Customer Portal
              </span>
              <h3 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-slate-950 dark:text-white leading-tight">
                Your entire showroom, right in your shopper&apos;s pocket.
              </h3>
              <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
                Crowded aisles shouldn&apos;t cost you sales. Let customers search your real-time catalog, inspect crisp photos, and request any item from their phone, with built-in dark and light mode.
              </p>
              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-zinc-300">
                {[
                  'Works instantly via camera scan, no app install or signup',
                  'Custom branding, store logo, categories, and announcement bar',
                  'One-tap "Show Me" assistance or direct WhatsApp inquiry',
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5 stroke-[2.5]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/shop/urban-vogue"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline pt-1"
              >
                <span>Preview fashion store demo</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Showcase 2: Staff & Micro-Location */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1 space-y-5">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">
                <Layers className="w-3.5 h-3.5" />
                Shelf &amp; Staff Intelligence
              </span>
              <h3 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-slate-950 dark:text-white leading-tight">
                Serve more customers with the exact same team.
              </h3>
              <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
                Every product maps to its exact physical spot: Floor, Section, Aisle, Rack, Shelf, and Bin. New staff find anything on day one without guessing or walking back and forth.
              </p>
              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-zinc-300">
                {[
                  'Live incoming request queue for floor associates',
                  'Real-time status tracking for waiting customers',
                  'Automatic inventory updates on every POS sale',
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5 stroke-[2.5]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => handleLaunchRole('staff', '/staff')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:underline pt-1 cursor-pointer"
              >
                <span>Try the live staff dashboard</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="lg:col-span-6 order-1 lg:order-2">
              <div className="rounded-3xl overflow-hidden border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-900/5">
                <img
                  src={featureStaffImg}
                  alt="Retail associate checking neatly organized shelf inventory on smartphone"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
          </div>

          {/* Showcase 3: POS & Automated WhatsApp PDF Bills */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <div className="rounded-3xl overflow-hidden border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-900/5">
                <img
                  src={featurePosImg}
                  alt="Modern boutique checkout counter with tablet POS and smiling store owner"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-5">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-600 dark:text-emerald-400">
                <MessageSquare className="w-3.5 h-3.5" />
                POS + Official WhatsApp API
              </span>
              <h3 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-slate-950 dark:text-white leading-tight">
                Generate bills in seconds. Delivered automatically on WhatsApp.
              </h3>
              <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
                Replace paper slips with branded digital PDF invoices sent straight through your official Meta WhatsApp Cloud API, complete with split payments, due tracking, and Soundbox sync.
              </p>
              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-zinc-300">
                {[
                  'Auto-dispatched PDF bill + "Order details" button on WhatsApp',
                  'Cash, UPI, partial split payments & Udhaar / Due ledger',
                  'Direct Soundbox transaction matching & payment reminders',
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5 stroke-[2.5]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => handleOnboardClick('growth')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline pt-1 cursor-pointer"
              >
                <span>Activate smart billing for your shop</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          5. BUILT FOR EVERY RETAIL VERTICAL
         ============================================================ */}
      <section className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center space-y-3 mb-12">
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
              Multi-Category Ready
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white">
              Tailored for every type of physical store.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400">
              Onboard once and get starter categories, locations, and catalog templates matched to your industry.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
            {RETAIL_VERTICALS.map((v) => {
              const content = (
                <div className="group h-full rounded-2xl overflow-hidden bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 hover:border-blue-400/70 dark:hover:border-blue-500/50 hover:shadow-xl hover:shadow-slate-900/5 transition-all duration-300 flex flex-col">
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-zinc-900">
                    <img
                      src={v.image}
                      alt={v.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {v.demo && (
                      <span className="absolute top-2.5 right-2.5 text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/95 dark:bg-zinc-900/90 backdrop-blur-md text-blue-600 dark:text-blue-400 shadow-sm border border-white/60 dark:border-zinc-700/60">
                        Live Demo
                      </span>
                    )}
                  </div>
                  <div className="p-3.5 sm:p-4 flex-1">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                      {v.name}
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 mt-0.5 leading-snug">
                      {v.desc}
                    </div>
                  </div>
                </div>
              );
              return v.slug ? (
                <Link key={v.name} to={`/shop/${v.slug}`} className="block">
                  {content}
                </Link>
              ) : (
                <div key={v.name}>{content}</div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          6. INTERACTIVE ROLE DEMOS
         ============================================================ */}
      <section id="demos" className="py-16 sm:py-20 bg-white dark:bg-[#0D0E12] border-y border-slate-200/80 dark:border-zinc-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center space-y-3 mb-10 sm:mb-12">
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
              Try It Live
            </span>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white">
              Experience every screen in one click.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            <Link
              to="/shop/abc-electronics"
              className="group p-6 rounded-3xl bg-[#FAFAF9] dark:bg-[#111216] border border-slate-200 dark:border-zinc-800 hover:border-blue-500 transition-all flex flex-col justify-between gap-5"
            >
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                  <QrCode className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Customer Storefront</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
                  See how walk-in shoppers browse products and request in-store help from their mobile browser.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:translate-x-1 transition-transform">
                <Play className="w-3.5 h-3.5 fill-current" /> Launch Customer View
              </span>
            </Link>

            <button
              type="button"
              onClick={() => handleLaunchRole('staff', '/staff')}
              className="group text-left p-6 rounded-3xl bg-[#FAFAF9] dark:bg-[#111216] border border-slate-200 dark:border-zinc-800 hover:border-indigo-500 transition-all flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Floor Staff Terminal</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
                  Receive live customer requests, view exact shelf breadcrumbs, and mark items assisted.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-1 transition-transform">
                <Play className="w-3.5 h-3.5 fill-current" /> Launch Staff Demo
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleLaunchRole('shop_owner', '/admin')}
              className="group text-left p-6 rounded-3xl bg-[#FAFAF9] dark:bg-[#111216] border border-slate-200 dark:border-zinc-800 hover:border-emerald-500 transition-all flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                  <Store className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Store Admin &amp; POS</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
                  Manage catalog, floor layout, POS billing, WhatsApp receipts, and sales analytics.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 group-hover:translate-x-1 transition-transform">
                <Play className="w-3.5 h-3.5 fill-current" /> Launch Admin Demo
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ============================================================
          7. PRICING SECTION: Clean, Honest & Brand-Grade
         ============================================================ */}
      <section id="pricing" className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center space-y-4 mb-10 sm:mb-12">
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
              Simple Pricing
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white">
              Transparent plans that grow with your store.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400">
              Start with a <strong>{TRIAL_DAYS}-day free trial</strong>. Save more with 6-month or 1-year billing.
            </p>

            {/* Billing Cycle Switcher */}
            <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 mt-2">
              {BILLING_CYCLES.map((cycle) => {
                const active = selectedCycle === cycle.id;
                return (
                  <button
                    key={cycle.id}
                    type="button"
                    onClick={() => setSelectedCycle(cycle.id)}
                    className={`px-4 sm:px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-zinc-800 text-slate-950 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{cycle.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
            {DEFAULT_PLANS.map((plan) => {
              const total = getPlanCyclePrice(plan, selectedCycle);
              const effMonthly = Math.round(total / cycleMeta.months);
              const isPopular = plan.slug === 'growth';
              return (
                <div
                  key={plan.slug}
                  className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all ${
                    isPopular
                      ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 shadow-2xl shadow-slate-900/20 dark:shadow-white/10 ring-1 ring-slate-900 dark:ring-white relative'
                      : 'bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className={`text-lg font-black ${isPopular ? '' : 'text-slate-900 dark:text-white'}`}>
                        {plan.name}
                      </h3>
                      {plan.badge && (
                        <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                          isPopular
                            ? 'bg-blue-500 text-white'
                            : 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400'
                        }`}>
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5 mt-2">
                      <span className="text-4xl font-black tracking-tight tabular-nums">
                        {formatInr(effMonthly)}
                      </span>
                      <span className={`text-xs font-semibold ${isPopular ? 'text-slate-400 dark:text-slate-500' : 'text-slate-500 dark:text-zinc-400'}`}>
                        / month
                      </span>
                    </div>
                    <div className={`text-xs font-bold mt-1 ${isPopular ? 'text-emerald-400 dark:text-emerald-600' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      Billed {formatInr(total)} for {cycleMeta.label} &middot;{' '}
                      <span className="line-through opacity-60">{formatInr(plan.monthlyPrice)}/mo</span>
                    </div>

                    <ul className={`mt-6 pt-6 border-t space-y-3 text-xs sm:text-[13px] ${
                      isPopular
                        ? 'border-white/15 dark:border-slate-200 text-slate-200 dark:text-slate-700'
                        : 'border-slate-100 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
                    }`}>
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check className={`w-4 h-4 shrink-0 mt-0.5 stroke-[2.5] ${
                            isPopular ? 'text-emerald-400 dark:text-emerald-600' : 'text-emerald-500'
                          }`} />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOnboardClick(plan.slug)}
                    className={`mt-7 w-full py-3.5 px-4 rounded-2xl text-sm font-bold transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 ${
                      isPopular
                        ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30'
                        : 'bg-slate-900 hover:bg-slate-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white'
                    }`}
                  >
                    <span>Get Started with {plan.name}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              Secured by PayU India
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-blue-500" />
              No card required for {TRIAL_DAYS}-day trial
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-indigo-500" />
              UPI, Card &amp; NetBanking supported
            </span>
          </div>
        </div>
      </section>

      {/* ============================================================
          8. FINAL CALL TO ACTION BANNER
         ============================================================ */}
      <section className="pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto rounded-[2rem] bg-slate-950 dark:bg-[#111216] border border-slate-800 dark:border-zinc-800 relative overflow-hidden p-8 sm:p-14 lg:p-16 text-center">
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full bg-blue-600/25 blur-3xl" />
          <div className="relative z-10 max-w-2xl mx-auto space-y-5">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-tight">
              Ready to modernize your showroom?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Launch your digital storefront, staff dispatch, smart POS, and automated WhatsApp billing in under 2 minutes.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleOnboardClick('growth')}
                className="px-8 py-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-950 font-bold text-sm shadow-xl transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Start {TRIAL_DAYS}-Day Free Trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/shop/abc-electronics"
                className="px-7 py-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-sm transition-all inline-flex items-center justify-center gap-2"
              >
                <QrCode className="w-4 h-4" />
                <span>Explore Live Demo</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />

      <OnboardShopModal
        isOpen={showOnboardModal}
        onClose={() => setShowOnboardModal(false)}
        initialPlan={onboardPlan}
        initialCycle={selectedCycle}
      />
    </div>
  );
}
