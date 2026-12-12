import {
  ArrowRight,
  Clock,
  Database,
  ShieldCheck,
  Truck,
  Users,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { AppView, DatabaseHealth, PublicStats } from '../types';
import { RePlateLogo } from '../components/RePlateLogo';

interface LandingPageProps {
  health: DatabaseHealth | null;
  stats: PublicStats | null;
  onNavigate: (view: AppView) => void;
}

export function LandingPage({ health, stats, onNavigate }: LandingPageProps) {
  const isDbConnected = Boolean(health?.connected && health?.schemaReady && stats);

  return (
    <div className="min-h-screen bg-[#F7F8F3] text-[#25352D]">
      {/* Top Bar Contract: 3 exact zones */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="flex items-center text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#168653] rounded"
          >
            <RePlateLogo variant="compact" theme="light" />
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#25352D]/80">
            <a href="#how-it-works" className="hover:text-[#123D2B] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#expiry-management" className="hover:text-[#123D2B] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Expiry Control
            </a>
            <a href="#redistribution" className="hover:text-[#123D2B] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Redistribution
            </a>
            <a href="#dbms-architecture" className="hover:text-[#123D2B] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              DBMS Design
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-4 py-2 text-sm font-medium bg-[#168653] text-white rounded-lg hover:bg-[#123D2B] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-white rounded-xl border border-neutral-200 p-8 sm:p-10">
            <div className="space-y-5">
              <div className="pb-1">
                <RePlateLogo variant="full" theme="light" />
              </div>

              <p className="text-xs font-medium text-[#25352D]/70">
                Food Expiry Management and Surplus Redistribution System · Department of AI &amp; ML
              </p>

              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#123D2B] leading-[1.12] tracking-tight [text-wrap:balance]">
                Rescue Food. Redistribute Hope.
              </h1>

              <p className="text-base text-[#25352D]/85 leading-relaxed max-w-xl">
                A food expiry management and surplus redistribution platform connecting donors with NGOs through structured expiry tracking, safety rules, and transactional MySQL inventory control.
              </p>
            </div>

            <div className="pt-8 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#168653] text-white text-sm font-medium rounded-lg hover:bg-[#123D2B] transition-colors whitespace-nowrap"
                >
                  <span>Register Donor or NGO</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F7F8F3] text-[#123D2B] border border-neutral-300 text-sm font-medium rounded-lg hover:bg-[#DDF3E5]/60 transition-colors whitespace-nowrap"
                >
                  <span>RePlate Dashboard Login</span>
                </button>
              </div>
              <p className="text-xs text-[#25352D]/65">
                Supports Admin, Donor, and Verified NGO workspaces backed by MySQL 8.0.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-neutral-200 bg-white relative min-h-[320px]">
            <img
              src="/src/assets/images/hero_fresh_produce_1797058293172.jpg"
              alt="Fresh surplus organic produce sorted in crates for community food redistribution on RePlate"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-6 text-white">
              <p className="text-xs font-medium text-[#DDF3E5]">
                RePlate Food Safety &amp; Cold-Chain Tracking
              </p>
              <p className="text-sm sm:text-base font-medium mt-1">
                Every listed item records storage conditions, allergen disclosures, and collection deadlines.
              </p>
            </div>
          </div>
        </div>

        {/* Real Database Statistics Strip */}
        <div className="mt-8 bg-white rounded-xl border border-neutral-200 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-neutral-100">
            <h2 className="font-display text-sm font-semibold text-[#123D2B]">
              RePlate Live MySQL Database Metrics
            </h2>
            <span className="text-xs text-[#25352D]/70 font-mono">
              {isDbConnected
                ? `Source: MySQL (${health?.database}) · Connected`
                : health?.status === 'connection_error'
                ? 'Source: MySQL Connection Failed'
                : health?.status === 'schema_incomplete'
                ? 'Source: Schema Incomplete'
                : 'Source: Pending MySQL Configuration'}
            </span>
          </div>

          {isDbConnected && stats ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-[#25352D]/70">Active Registered Users</p>
                <p className="font-mono text-2xl font-bold text-[#123D2B] tabular-nums mt-1">
                  {stats.totalUsers}
                </p>
                <p className="text-xs text-[#25352D]/65 mt-0.5">
                  {stats.totalDonors} Donors · {stats.verifiedNgos} Verified NGOs
                </p>
              </div>
              <div>
                <p className="text-xs text-[#25352D]/70">Available Surplus Listings</p>
                <p className="font-mono text-2xl font-bold text-[#168653] tabular-nums mt-1">
                  {stats.activeListings}
                </p>
                <p className="text-xs text-[#25352D]/65 mt-0.5 tabular-nums">
                  {stats.totalAvailableUnits} units open for allocation
                </p>
              </div>
              <div>
                <p className="text-xs text-[#25352D]/70">Completed Deliveries</p>
                <p className="font-mono text-2xl font-bold text-[#123D2B] tabular-nums mt-1">
                  {stats.completedDeliveries}
                </p>
                <p className="text-xs text-[#25352D]/65 mt-0.5 tabular-nums">
                  {stats.deliveredUnits} units redistributed
                </p>
              </div>
              <div>
                <p className="text-xs text-[#25352D]/70">Active Donation Centres</p>
                <p className="font-mono text-2xl font-bold text-[#123D2B] tabular-nums mt-1">
                  {stats.activeCentres}
                </p>
                <p className="text-xs text-[#25352D]/65 mt-0.5">
                  Searchable by city &amp; PIN code
                </p>
              </div>
            </div>
          ) : (
            <div className="py-3 flex flex-wrap items-center justify-between gap-4 text-sm text-[#25352D]/80">
              <p>
                Live RePlate platform statistics appear automatically once MySQL 8.0 credentials are configured and{' '}
                <code className="font-mono text-xs bg-[#F7F8F3] px-1.5 py-0.5 rounded">database/schema.sql</code>{' '}
                is executed. No fabricated statistics are displayed.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#123D2B]">
            How RePlate Coordinates Surplus Recovery
          </h2>
          <p className="text-sm sm:text-base text-[#25352D]/75 mt-2 max-w-2xl">
            Every step enforces backend database constraints so expired items are blocked, quantities never go negative, and full audit history is preserved.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#DDF3E5] text-[#123D2B] flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-semibold text-[#123D2B]">
              01. Inventory &amp; Expiry Tracking
            </h3>
            <p className="text-sm text-[#25352D]/80 leading-relaxed">
              Donors log food products with batch codes, storage requirements, and expiry dates. Automated SQL checks classify items as Safe, Expiring Soon, or Expired and generate reminder alerts.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#DDF3E5] text-[#123D2B] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-semibold text-[#123D2B]">
              02. Surplus Listing &amp; SQL Matching
            </h3>
            <p className="text-sm text-[#25352D]/80 leading-relaxed">
              Eligible non-expired items are published as surplus listings with collection deadlines. Verified NGOs browse or use rule-based SQL matching ranked by urgency, city/PIN, category, and storage fit.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#DDF3E5] text-[#123D2B] flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-semibold text-[#123D2B]">
              03. Transactional Allocation &amp; Delivery
            </h3>
            <p className="text-sm text-[#25352D]/80 leading-relaxed">
              When a donor accepts an NGO request, MySQL locks the listing row via <code className="font-mono text-xs">SELECT ... FOR UPDATE</code>, deducts available quantity atomically, and records pickup-to-delivery stages.
            </p>
          </div>
        </div>
      </section>

      {/* Food Expiry Management & Food Safety */}
      <section id="expiry-management" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="rounded-xl overflow-hidden border border-neutral-200 bg-white aspect-[4/3]">
              <img
                src="/src/assets/images/category_bakery_grains_1797058291807.jpg"
                alt="Fresh artisan bakery loaves organized in labeled crates"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="rounded-xl overflow-hidden border border-neutral-200 bg-white aspect-[4/3]">
              <img
                src="/src/assets/images/category_dairy_chilled_1797058292381.jpg"
                alt="Chilled dairy bottles and yogurt containers in commercial refrigeration"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#123D2B]">
              Structured Food Expiry &amp; Safety Governance
            </h2>
            <p className="text-sm sm:text-base text-[#25352D]/80 leading-relaxed">
              Food safety cannot be compromised during surplus recovery. Both MySQL triggers and backend API validators distinguish food approaching expiry from expired batches.
            </p>
            <ul className="space-y-3 text-sm text-[#25352D]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#168653] shrink-0 mt-0.5" />
                <span>Expired products are automatically blocked from surplus listing creation and allocation.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#168653] shrink-0 mt-0.5" />
                <span>Configurable reminder thresholds (1–30 days) alert donors before shelf-life closes.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#168653] shrink-0 mt-0.5" />
                <span>Allergen disclosures, storage conditions (Ambient, Refrigerated, Frozen), and handling notes stay attached to every batch.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Benefits for Donors & NGOs + Donation Centres */}
      <section id="redistribution" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-8 sm:p-10 space-y-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#123D2B]">
              Built for Donors, NGOs, and Administrators
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[#168653] font-semibold text-sm">
                  <Building2 className="w-4 h-4" />
                  <span>For Food Donors</span>
                </div>
                <p className="text-sm text-[#25352D]/80 leading-relaxed">
                  Track perishable stock across batches, receive early expiry alerts, publish surplus in seconds, and approve or decline NGO requests with full quantity control.
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[#168653] font-semibold text-sm">
                  <Users className="w-4 h-4" />
                  <span>For Verified NGOs</span>
                </div>
                <p className="text-sm text-[#25352D]/80 leading-relaxed">
                  Filter live available surplus by category, city, or PIN code, rank matches by expiry urgency, request partial or full quantities, and locate nearby donation centres.
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="px-4 py-2 bg-[#168653] text-white text-sm font-medium rounded-lg hover:bg-[#123D2B] transition-colors"
              >
                Create Donor or NGO Account
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-4 py-2 bg-[#F7F8F3] text-[#123D2B] border border-neutral-300 text-sm font-medium rounded-lg hover:bg-neutral-100 transition-colors"
              >
                Access RePlate Portal
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[280px]">
            <img
              src="/src/assets/images/community_food_hub_1797058294187.jpg"
              alt="Clean modern community food donation centre with organized shelving and fresh produce crates"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* DBMS Architecture Overview */}
      <section id="dbms-architecture" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-[#123D2B] text-white rounded-xl p-8 sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6 mb-8">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#DDF3E5]">
                <Database className="w-4 h-4" />
                <span>Food Expiry Management and Surplus Redistribution System · MySQL 8.0</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">
                Normalized 3NF Schema &amp; ACID Transaction Guarantees
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
            <div className="bg-white/10 rounded-lg p-5 space-y-2">
              <p className="font-mono text-lg font-bold text-[#DDF3E5]">12 Tables</p>
              <p className="text-white/85">
                Fully normalized to 3NF with foreign keys, CHECK constraints, unique keys, and composite indexes.
              </p>
            </div>
            <div className="bg-white/10 rounded-lg p-5 space-y-2">
              <p className="font-mono text-lg font-bold text-[#DDF3E5]">ACID Locking</p>
              <p className="text-white/85">
                Concurrent NGO requests are serialized via <code className="font-mono text-xs">SELECT ... FOR UPDATE</code> to prevent over-allocation.
              </p>
            </div>
            <div className="bg-white/10 rounded-lg p-5 space-y-2">
              <p className="font-mono text-lg font-bold text-[#DDF3E5]">Views &amp; Triggers</p>
              <p className="text-white/85">
                Database triggers enforce expiry eligibility and inventory bounds; views power real-time reporting.
              </p>
            </div>
            <div className="bg-white/10 rounded-lg p-5 space-y-2">
              <p className="font-mono text-lg font-bold text-[#DDF3E5]">42 Features</p>
              <p className="text-white/85">
                Complete Admin, Donor, and NGO workflows spanning inventory, alerts, centres, matching, and analytics.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-neutral-200 bg-white mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#25352D]/70">
          <div className="flex flex-wrap items-center gap-3">
            <RePlateLogo variant="compact" theme="light" />
            <span>·</span>
            <span>Rescue Food. Redistribute Hope.</span>
            <span>·</span>
            <span>Food Expiry Management and Surplus Redistribution System (DBMS PBL)</span>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => onNavigate('login')} className="hover:text-[#123D2B]">
              Sign In
            </button>
            <button type="button" onClick={() => onNavigate('register')} className="hover:text-[#123D2B]">
              Register
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
