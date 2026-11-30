import React, { useState } from 'react';
import {
  Sprout,
  ArrowRight,
  MapPin,
  CloudSun,
  Activity,
  Calendar,
  IndianRupee,
  Bot,
  CheckCircle2,
  ExternalLink,
  Menu,
  X,
  ArrowUpRight,
  Cpu,
  Sliders,
} from 'lucide-react';
import { TabType, HealthResponse } from '../types/health';
import { AuthModal } from '../components/AuthModal';
import { useAuth } from '../context/AuthContext';
import heroBgImage from '../assets/agrinexus-hero-bg.jpg';

interface LandingPageProps {
  onNavigate: (tab: TabType) => void;
  health?: HealthResponse | null;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, health }) => {
  const { user, isAuthenticated } = useAuth();

  // Auth modal state
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  // Active Capability Tab in Showcase
  const [activeFeatureTab, setActiveFeatureTab] = useState<number>(0);

  // Live Interactive Estimator State
  const [estCrop, setEstCrop] = useState<string>('Rice');
  const [estArea, setEstArea] = useState<number>(2.5);

  const openAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
    setMobileNavOpen(false);
  };

  // Agronomic benchmark data for the live interactive estimator
  const cropBenchmarks: Record<string, { pricePerQ: number; yieldPerHa: number; costPerHa: number; unit: string }> = {
    Rice: { pricePerQ: 2300, yieldPerHa: 45, costPerHa: 48000, unit: 'quintals' },
    Wheat: { pricePerQ: 2425, yieldPerHa: 40, costPerHa: 42000, unit: 'quintals' },
    Maize: { pricePerQ: 2225, yieldPerHa: 50, costPerHa: 38000, unit: 'quintals' },
    Tomato: { pricePerQ: 1600, yieldPerHa: 250, costPerHa: 95000, unit: 'quintals' },
    Cotton: { pricePerQ: 7521, yieldPerHa: 20, costPerHa: 52000, unit: 'quintals' },
    Sugarcane: { pricePerQ: 340, yieldPerHa: 750, costPerHa: 110000, unit: 'quintals' },
  };

  const currentBenchmark = cropBenchmarks[estCrop] || cropBenchmarks.Rice;
  const totalEstCost = Math.round(currentBenchmark.costPerHa * estArea);
  const totalEstYield = Math.round(currentBenchmark.yieldPerHa * estArea);
  const grossEstRevenue = Math.round(totalEstYield * currentBenchmark.pricePerQ);
  const netEstProfit = grossEstRevenue - totalEstCost;
  const breakEvenPrice = totalEstYield > 0 ? Math.round(totalEstCost / totalEstYield) : 0;
  const estROI = totalEstCost > 0 ? Math.round((netEstProfit / totalEstCost) * 100) : 0;

  // Capabilities Showcase Data
  const capabilities = [
    {
      id: 'gis',
      tabTitle: 'Smart Farm Mapping',
      icon: MapPin,
      badge: 'Spatial Intelligence',
      headline: 'Interactive Parcel Boundary & Multi-Field Zoning',
      description:
        'Digitize your agricultural holdings with polygon geofencing on high-resolution satellite imagery. AgriNexus AI automatically computes acreage in hectares and acres with PostGIS spatial precision.',
      highlights: [
        'Interactive polygon drawing and vertex editing',
        'Automatic acreage calculation (ha & acres)',
        'Multi-field zoning with individual crop allocation',
        'PostGIS coordinate persistence with sub-meter accuracy',
      ],
      actionLabel: 'Launch Farm Map',
      targetTab: 'smart-farm-map' as TabType,
      statLabel: 'Mapping Accuracy',
      statValue: 'Sub-meter GPS',
      secondaryStatLabel: 'Spatial Engine',
      secondaryStatValue: 'PostGIS 3.4',
    },
    {
      id: 'soil_weather',
      tabTitle: 'Soil & Climate Insights',
      icon: Activity,
      badge: 'Environmental Telemetry',
      headline: 'ISRIC SoilGrids 6-Layer Depth & Micro-Climate Forecasts',
      description:
        'Access 0–200cm depth profiles for soil organic carbon, pH, nitrogen, and sand/silt/clay texture classes, paired with Open-Meteo 7-day precipitation risk, humidity, and evapotranspiration models.',
      highlights: [
        '6 depth layers: 0-5cm, 5-15cm, 15-30cm, 30-60cm, 60-100cm, 100-200cm',
        'Soil texture class identification (Clay Loam, Sandy Loam, etc.)',
        'Hourly rainfall probability & 7-day precipitation totals',
        'Real-time temperature, wind speed, and humidity monitoring',
      ],
      actionLabel: 'Explore Soil & Climate',
      targetTab: 'farm-analysis' as TabType,
      statLabel: 'Profile Depth',
      statValue: '0 - 200 cm',
      secondaryStatLabel: 'Global Data',
      secondaryStatValue: 'ISRIC 250m',
    },
    {
      id: 'crop_ml',
      tabTitle: 'Machine Learning Models',
      icon: Cpu,
      badge: 'Predictive Analytics',
      headline: '5 Specialized AI Engines for Crop Choice, Yield & Foliage Health',
      description:
        'Leverage scikit-learn models trained on agricultural datasets to receive data-driven crop recommendations, harvest yield forecasts with 90% confidence bounds, and automated fertilizer top-dressing guidance.',
      highlights: [
        'Random Forest crop recommender with factor sensitivity scores',
        'Empirical yield forecast with statistical confidence intervals',
        'NPK and micronutrient deficiency mitigation algorithms',
        'Computer vision foliage health & disease classification',
      ],
      actionLabel: 'Try Crop Planning',
      targetTab: 'crop-planning' as TabType,
      statLabel: 'Recommendation Engine',
      statValue: 'Random Forest',
      secondaryStatLabel: 'Confidence Bounds',
      secondaryStatValue: '90% Statistical',
    },
    {
      id: 'calendar',
      tabTitle: 'Autonomous Farming Calendar',
      icon: Calendar,
      badge: 'Agronomic Automation',
      headline: 'Dynamic Phenological Growth Stages & Activity Tracking',
      description:
        'Track Days After Sowing (DAS) automatically. The platform dynamically triggers growth stage transitions from germination to harvesting, generating synchronized activities for spraying, irrigation, and weeding.',
      highlights: [
        'Automated Days After Sowing (DAS) calculation',
        'Phenological stages: Vegetative, Tillering, Flowering, Maturity',
        'Priority-ranked tasks synchronized with field weather forecasts',
        'One-click task status toggling and progress bars',
      ],
      actionLabel: 'Open Farming Calendar',
      targetTab: 'smart-farming-calendar' as TabType,
      statLabel: 'Growth Tracking',
      statValue: 'DAS Automated',
      secondaryStatLabel: 'Standard Protocols',
      secondaryStatValue: 'ICAR Verified',
    },
    {
      id: 'finances',
      tabTitle: 'Budget & Financial Planning',
      icon: IndianRupee,
      badge: 'Agricultural Economics',
      headline: 'Complete Cultivation Budgeting, Expense Tracking & Harvest P&L',
      description:
        'Plan cultivation expenses across 8 agricultural categories. Track actual vendor spending against approved baseline benchmarks, log harvest mandi sales batches, and stress-test profit margins against price drops.',
      highlights: [
        'Automated budget generation across 8 expense categories',
        'Actual expense logging with receipt upload and category variance',
        'Harvest sales batch management and net realized profit/loss',
        '3 sensitivity scenarios: Pessimistic, Base, and Optimistic',
      ],
      actionLabel: 'Manage Farm Finances',
      targetTab: 'smart-budget' as TabType,
      statLabel: 'Expense Categories',
      statValue: '8 Complete',
      secondaryStatLabel: 'Scenario Analysis',
      secondaryStatValue: '3-Tier Sensitivity',
    },
    {
      id: 'mentor',
      tabTitle: 'AI Agronomist Mentor',
      icon: Bot,
      badge: 'Reasoning Agent',
      headline: 'LangGraph-Powered Autonomous Farming Assistant',
      description:
        'Engage with an intelligent agronomic mentor capable of analyzing your farm coordinates, soil composition, and crop conditions in real-time to solve pest outbreaks and nutrient deficiencies.',
      highlights: [
        'Context-aware reasoning using your active farm coordinates',
        'Multi-lingual explanations in simple, practical farmer terminology',
        'Immediate mitigation plans for pests, rust, and blights',
        'Non-hallucinatory agronomic recommendations',
      ],
      actionLabel: 'Consult AI Mentor',
      targetTab: 'ai-mentor' as TabType,
      statLabel: 'Agent Engine',
      statValue: 'LangGraph',
      secondaryStatLabel: 'Context Grounding',
      secondaryStatValue: 'Real Coordinates',
    },
  ];

  const currentCapability = capabilities[activeFeatureTab];

  return (
    <div className="min-h-screen bg-[#edf4ee] text-forest-950 font-sans selection:bg-emerald-200 selection:text-forest-900">
      {/* ------------------------------------------------------------- */}
      {/* NAVIGATION BAR */}
      {/* ------------------------------------------------------------- */}
      <header className="sticky top-0 z-40 bg-[#f4f9f6]/90 backdrop-blur-md border-b border-[#cfe2d5] transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Brand Logo */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => onNavigate('dashboard')}>
            <div className="w-10 h-10 rounded-xl bg-forest-800 border border-forest-600 flex items-center justify-center text-emerald-300 shadow-sm">
              <Sprout className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-lg text-forest-950 tracking-tight">AgriNexus</span>
                <span className="text-[11px] font-mono font-bold text-emerald-800 px-1.5 py-0.5 rounded-md bg-emerald-100 border border-emerald-300">
                  AI
                </span>
              </div>
              <p className="text-[10px] text-forest-600 font-medium -mt-0.5 hidden sm:block">
                Precision Agriculture & Farm Intelligence
              </p>
            </div>
          </div>

          {/* Desktop Links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-forest-800">
            <a href="#capabilities" className="hover:text-forest-950 transition-colors">
              Capabilities
            </a>
            <a href="#estimator" className="hover:text-forest-950 transition-colors">
              Yield Estimator
            </a>
            <a href="#how-it-works" className="hover:text-forest-950 transition-colors">
              Workflow
            </a>
          </nav>

          {/* User Auth & Launch Action */}
          <div className="hidden sm:flex items-center gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-forest-800">
                  {user?.full_name?.split(' ')[0] || user?.email?.split('@')[0]}
                </span>
                <button
                  onClick={() => onNavigate('dashboard')}
                  className="flex items-center gap-1.5 bg-forest-800 hover:bg-forest-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm transition-all"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openAuth('login')}
                  className="text-xs font-bold text-forest-800 hover:text-forest-950 px-3.5 py-2 rounded-xl transition-colors"
                >
                  Sign In
                </button>
                <button
                  onClick={() => onNavigate('dashboard')}
                  className="flex items-center gap-1.5 bg-forest-800 hover:bg-forest-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm transition-all hover:shadow-md"
                >
                  <span>Launch Platform</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex sm:hidden items-center gap-2">
            <button
              onClick={() => onNavigate('dashboard')}
              className="bg-forest-800 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
            >
              Launch
            </button>
            <button
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="p-2 text-forest-800 hover:text-forest-950"
              aria-label="Toggle menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileNavOpen && (
          <div className="sm:hidden bg-[#f4f9f6] border-b border-[#cfe2d5] px-4 py-4 space-y-3">
            <a
              href="#capabilities"
              onClick={() => setMobileNavOpen(false)}
              className="block text-sm font-semibold text-forest-800"
            >
              Capabilities
            </a>
            <a
              href="#estimator"
              onClick={() => setMobileNavOpen(false)}
              className="block text-sm font-semibold text-forest-800"
            >
              Yield Estimator
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileNavOpen(false)}
              className="block text-sm font-semibold text-forest-800"
            >
              Workflow
            </a>
            <div className="pt-2 border-t border-[#cfe2d5] flex flex-col gap-2">
              {!isAuthenticated ? (
                <>
                  <button
                    onClick={() => openAuth('login')}
                    className="w-full text-center py-2 text-sm font-bold text-forest-800 bg-white border border-[#cfe2d5] rounded-xl"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => openAuth('register')}
                    className="w-full text-center py-2 text-sm font-bold text-white bg-forest-800 rounded-xl"
                  >
                    Create Account
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setMobileNavOpen(false);
                    onNavigate('dashboard');
                  }}
                  className="w-full text-center py-2 text-sm font-bold text-white bg-forest-800 rounded-xl"
                >
                  Go to Dashboard
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ------------------------------------------------------------- */}
      {/* HERO SECTION WITH VISIBLE PHOTOGRAPHIC AGRINEXUS BACKGROUND */}
      {/* ------------------------------------------------------------- */}
      <section className="relative overflow-hidden pt-12 pb-20 sm:pt-20 sm:pb-28 border-b border-[#cfe2d5]">
        {/* Full Visibility Photographic Background */}
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <img
            src={heroBgImage}
            alt="AgriNexus Agricultural Landscape"
            className="w-full h-full object-cover object-center filter brightness-[0.96]"
          />
          {/* Subtle gradient vignette so text is ultra-crisp while the farm, tractor, fields, and sky are 100% visible */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/20 to-[#edf4ee]" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto">
            {/* Live Indicator Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-forest-950/80 backdrop-blur-md border border-emerald-400/40 shadow-xl mb-6">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-xs font-semibold text-emerald-300 tracking-wide">
                Next-Gen Precision Agronomy · {health?.database?.postgis_installed ? 'PostGIS Spatial Engine Online' : 'PostGIS & Meteorological AI'}
              </span>
            </div>

            {/* Headline */}
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.15] drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]">
              Intelligent Autonomy for Every Acre.
            </h1>

            {/* Subtitle */}
            <p className="mt-5 text-sm sm:text-lg text-cream-100 leading-relaxed max-w-2xl mx-auto font-medium drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              AgriNexus AI unifies satellite field geofencing, SoilGrids 6-layer depth profiles, hyper-local weather risk forecasting, machine learning crop models, and automated cultivation calendars into one high-performance command platform.
            </p>

            {/* Action Buttons */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <button
                onClick={() => onNavigate('dashboard')}
                className="flex items-center gap-2.5 bg-emerald-500 hover:bg-emerald-400 text-forest-950 text-sm font-extrabold px-7 py-3.5 rounded-xl shadow-2xl hover:shadow-emerald-500/30 transition-all transform hover:-translate-y-0.5"
              >
                <span>Launch Platform</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href="#estimator"
                className="flex items-center gap-2 bg-white/95 hover:bg-white text-forest-950 border border-white/60 text-sm font-bold px-5 py-3.5 rounded-xl transition-all shadow-xl backdrop-blur-md"
              >
                <Sliders className="w-4 h-4 text-forest-700" />
                <span>Yield & Profit Calculator</span>
              </a>

              {!isAuthenticated && (
                <button
                  onClick={() => openAuth('register')}
                  className="flex items-center gap-1.5 text-xs font-bold text-white hover:text-emerald-300 px-4 py-3.5 rounded-xl bg-forest-950/70 hover:bg-forest-950 border border-white/30 transition-all backdrop-blur-md shadow-xl"
                >
                  <span>Create Account</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Micro Trust Indicators */}
            <div className="mt-10 pt-8 border-t border-white/20 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              <span className="flex items-center gap-1.5 bg-forest-950/60 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/15">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>ISRIC SoilGrids 250m Global Data</span>
              </span>
              <span className="flex items-center gap-1.5 bg-forest-950/60 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/15">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Open-Meteo High-Resolution Forecasting</span>
              </span>
              <span className="flex items-center gap-1.5 bg-forest-950/60 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/15">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>ICAR Standard Agricultural Packages</span>
              </span>
            </div>
          </div>

          {/* Interactive Hero Preview Card */}
          <div className="mt-14 max-w-5xl mx-auto bg-white/95 backdrop-blur-xl border border-white/60 rounded-3xl p-4 sm:p-6 shadow-2xl relative overflow-hidden">
            {/* Top Bar inside Preview */}
            <div className="flex flex-wrap items-center justify-between pb-4 border-b border-forest-100 gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-full bg-rose-400" />
                <div className="w-3 h-3 rounded-full bg-amber-400" />
                <div className="w-3 h-3 rounded-full bg-emerald-400" />
                <span className="ml-2 font-mono text-xs text-forest-500 font-semibold">
                  agrinexus.ai/farm/coimbatore-valley
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  Active Monitoring
                </span>
                <button
                  onClick={() => onNavigate('dashboard')}
                  className="text-xs font-bold text-forest-700 hover:text-forest-900 flex items-center gap-1 underline underline-offset-2"
                >
                  <span>Open Full Dashboard</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Mock Telemetry Grid inside Card */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              {/* GIS & Soil Status */}
              <div className="p-4 rounded-2xl bg-[#f8fbf9] border border-[#cfe2d5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-forest-800 uppercase tracking-wider mb-2">
                    <span>Field Boundary</span>
                    <MapPin className="w-4 h-4 text-forest-600" />
                  </div>
                  <div className="text-xl font-bold text-forest-950">Valley Farm · Lot 1</div>
                  <p className="text-xs text-forest-600 mt-1">
                    Area: <strong className="text-forest-900">4.5 Hectares</strong> (≈ 11.1 Acres)
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-forest-100 flex justify-between text-xs">
                  <span className="text-forest-500">Soil Texture:</span>
                  <span className="font-semibold text-forest-800">Clay Loam (pH 6.8)</span>
                </div>
              </div>

              {/* Climate & Weather */}
              <div className="p-4 rounded-2xl bg-[#f8fbf9] border border-[#cfe2d5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-forest-800 uppercase tracking-wider mb-2">
                    <span>Weather Risk</span>
                    <CloudSun className="w-4 h-4 text-forest-600" />
                  </div>
                  <div className="text-xl font-bold text-forest-950">28.4°C · Favorable</div>
                  <p className="text-xs text-forest-600 mt-1">
                    7-Day Rain: <strong className="text-forest-900">18.5 mm</strong> (Safe for Spraying)
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-forest-100 flex justify-between text-xs">
                  <span className="text-forest-500">Soil Moisture:</span>
                  <span className="font-semibold text-emerald-700">Optimal (32%)</span>
                </div>
              </div>

              {/* Crop & Calendar */}
              <div className="p-4 rounded-2xl bg-[#f8fbf9] border border-[#cfe2d5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-forest-800 uppercase tracking-wider mb-2">
                    <span>Active Cycle</span>
                    <Calendar className="w-4 h-4 text-forest-600" />
                  </div>
                  <div className="text-xl font-bold text-forest-950">Rice (Kharif)</div>
                  <p className="text-xs text-forest-600 mt-1">
                    Stage: <strong className="text-forest-900">Tillering (DAS 34)</strong>
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-forest-100 flex justify-between text-xs">
                  <span className="text-forest-500">Next Action:</span>
                  <span className="font-semibold text-amber-700">Urea Top-Dress in 2 days</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* CAPABILITIES SHOWCASE SECTION */}
      {/* ------------------------------------------------------------- */}
      <section id="capabilities" className="py-20 sm:py-28 border-b border-[#cfe2d5] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-forest-100 text-forest-800">
              End-to-End System
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-forest-950 tracking-tight mt-3">
              Explore AgriNexus AI Modules
            </h2>
            <p className="text-sm sm:text-base text-forest-600 mt-2">
              Select any capability below to preview how our specialized agronomic engines operate.
            </p>
          </div>

          {/* Feature Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
            {capabilities.map((cap, idx) => {
              const Icon = cap.icon;
              const isActive = activeFeatureTab === idx;

              return (
                <button
                  key={cap.id}
                  onClick={() => setActiveFeatureTab(idx)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-forest-800 text-white shadow-sm'
                      : 'bg-[#f0f6f2] text-forest-800 hover:bg-forest-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{cap.tabTitle}</span>
                </button>
              );
            })}
          </div>

          {/* Active Feature Display Card */}
          <div className="bg-[#f8fbf9] border border-[#cfe2d5] rounded-3xl p-6 sm:p-10 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left Column: Details & Highlights */}
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-block px-3 py-1 rounded-lg text-xs font-bold bg-forest-100 text-forest-800 uppercase tracking-wider">
                  {currentCapability.badge}
                </div>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-forest-950 tracking-tight leading-snug">
                  {currentCapability.headline}
                </h3>

                <p className="text-sm sm:text-base text-forest-700 leading-relaxed">
                  {currentCapability.description}
                </p>

                <div className="space-y-2.5 pt-2">
                  {currentCapability.highlights.map((h, i) => (
                    <div key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-forest-800">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-4 flex items-center gap-3">
                  <button
                    onClick={() => onNavigate(currentCapability.targetTab)}
                    className="flex items-center gap-2 bg-forest-800 hover:bg-forest-900 text-white text-xs sm:text-sm font-bold px-5 py-3 rounded-xl shadow-sm transition-all"
                  >
                    <span>{currentCapability.actionLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Right Column: Interactive Micro-Dashboard */}
              <div className="lg:col-span-5 bg-white border border-[#cfe2d5] rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-forest-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-forest-700">Module Telemetry</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-forest-50/60 border border-forest-100">
                    <span className="text-[11px] text-forest-500 uppercase tracking-wider block font-semibold">
                      {currentCapability.statLabel}
                    </span>
                    <span className="text-lg font-bold text-forest-950 mt-1 block">
                      {currentCapability.statValue}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-forest-50/60 border border-forest-100">
                    <span className="text-[11px] text-forest-500 uppercase tracking-wider block font-semibold">
                      {currentCapability.secondaryStatLabel}
                    </span>
                    <span className="text-lg font-bold text-forest-950 mt-1 block">
                      {currentCapability.secondaryStatValue}
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-forest-200 bg-[#f8fbf9] space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-forest-600">Verification Engine:</span>
                    <span className="font-semibold text-forest-900">Deterministic Algorithm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-forest-600">Multi-Tenant Isolation:</span>
                    <span className="font-semibold text-emerald-700">Enforced</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-forest-600">Persistence:</span>
                    <span className="font-semibold text-forest-900">PostgreSQL 17</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* LIVE INTERACTIVE YIELD & PROFIT ESTIMATOR */}
      {/* ------------------------------------------------------------- */}
      <section id="estimator" className="py-20 sm:py-28 border-b border-[#cfe2d5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">
              Interactive Economics
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-forest-950 tracking-tight mt-3">
              Cultivation Yield & Profit Estimator
            </h2>
            <p className="text-sm sm:text-base text-forest-600 mt-2">
              Simulate investment requirements, production outputs, and mandi returns grounded in actual agricultural benchmarks.
            </p>
          </div>

          <div className="max-w-4xl mx-auto bg-white border border-[#cfe2d5] rounded-3xl p-6 sm:p-10 shadow-lg">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Controls */}
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-2">
                    Select Target Crop
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {Object.keys(cropBenchmarks).map((crop) => (
                      <button
                        key={crop}
                        onClick={() => setEstCrop(crop)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                          estCrop === crop
                            ? 'bg-forest-800 text-white border-forest-800 shadow-xs'
                            : 'bg-forest-50 text-forest-800 border-forest-200 hover:bg-forest-100'
                        }`}
                      >
                        {crop}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-forest-800 uppercase tracking-wider">
                      Cultivation Area (Hectares)
                    </label>
                    <span className="text-sm font-bold text-forest-900 bg-forest-100 px-2.5 py-0.5 rounded-lg">
                      {estArea} ha (≈ {(estArea * 2.471).toFixed(1)} acres)
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="10"
                    step="0.5"
                    value={estArea}
                    onChange={(e) => setEstArea(parseFloat(e.target.value))}
                    className="w-full accent-forest-700 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-forest-500 mt-1">
                    <span>0.5 ha</span>
                    <span>5.0 ha</span>
                    <span>10.0 ha</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#f8fbf9] border border-[#cfe2d5] space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-forest-600">Modal Mandi Price:</span>
                    <span className="font-semibold text-forest-900">
                      ₹{currentBenchmark.pricePerQ.toLocaleString('en-IN')} / quintal
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-forest-600">Benchmark Yield / ha:</span>
                    <span className="font-semibold text-forest-900">
                      {currentBenchmark.yieldPerHa} quintals
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-forest-600">Est. Input Cost / ha:</span>
                    <span className="font-semibold text-forest-900">
                      ₹{currentBenchmark.costPerHa.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Calculated Results Panel */}
              <div className="bg-[#f8fbf9] border border-[#cfe2d5] rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-forest-600">Projected Returns</span>
                  
                  {/* Big Profit Display */}
                  <div className="my-4">
                    <span className="text-xs text-forest-500 block mb-0.5">Estimated Net Profit:</span>
                    <div className="text-3xl sm:text-4xl font-black text-emerald-800">
                      ₹{netEstProfit.toLocaleString('en-IN')}
                    </div>
                    <span className="text-xs font-semibold text-emerald-700">Projected ROI: {estROI}%</span>
                  </div>

                  <div className="space-y-2.5 text-xs pt-3 border-t border-forest-200">
                    <div className="flex justify-between">
                      <span className="text-forest-600">Total Cultivation Cost:</span>
                      <span className="font-bold text-forest-900">₹{totalEstCost.toLocaleString('en-IN')}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-forest-600">Total Expected Output:</span>
                      <span className="font-bold text-forest-900">{totalEstYield} {currentBenchmark.unit}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-forest-600">Gross Mandi Value:</span>
                      <span className="font-bold text-forest-900">₹{grossEstRevenue.toLocaleString('en-IN')}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-forest-600">Break-even Selling Price:</span>
                      <span className="font-bold text-forest-900">₹{breakEvenPrice.toLocaleString('en-IN')} / {currentBenchmark.unit}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-forest-200">
                  <button
                    onClick={() => onNavigate('smart-budget')}
                    className="w-full bg-forest-800 hover:bg-forest-900 text-white font-bold text-xs py-3 rounded-xl shadow transition-colors flex items-center justify-center gap-2"
                  >
                    <span>Build Complete Budget in App</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* HOW IT WORKS / WORKFLOW SECTION */}
      {/* ------------------------------------------------------------- */}
      <section id="how-it-works" className="py-20 sm:py-28 bg-white border-b border-[#cfe2d5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-forest-100 text-forest-800">
              Operational Lifecycle
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-forest-950 tracking-tight mt-3">
              How AgriNexus AI Operates
            </h2>
            <p className="text-sm sm:text-base text-forest-600 mt-2">
              From land parcel assessment to harvesting and market sales in four interconnected stages.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Map Parcels & Fields',
                desc: 'Trace your exact land boundary on high-resolution satellite cartography with PostGIS polygon geometries.',
                icon: MapPin,
              },
              {
                step: '02',
                title: 'Multi-Layer Telemetry',
                desc: 'Automatically fetch 6-depth SoilGrids profiles, terrain slopes, water drainage, and 7-day precipitation risk.',
                icon: Activity,
              },
              {
                step: '03',
                title: 'ML Plan & Calendar',
                desc: 'Receive optimal crop recommendations, DAS-synchronized growth calendars, and precise fertilizer top-dressing schedules.',
                icon: Calendar,
              },
              {
                step: '04',
                title: 'Track Expenses & Harvest',
                desc: 'Log field expenses, upload receipts, record harvest sales batches, and monitor your final realized profit margin.',
                icon: IndianRupee,
              },
            ].map((st, i) => {
              const Icon = st.icon;
              return (
                <div
                  key={i}
                  className="p-6 rounded-2xl bg-[#f8fbf9] border border-[#cfe2d5] flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="font-mono text-2xl font-black text-forest-300">{st.step}</span>
                      <div className="w-9 h-9 rounded-xl bg-forest-100 flex items-center justify-center text-forest-800">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <h3 className="font-bold text-forest-950 text-base mb-2">{st.title}</h3>
                    <p className="text-xs text-forest-600 leading-relaxed">{st.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>


      {/* ------------------------------------------------------------- */}
      {/* FINAL CALL TO ACTION */}
      {/* ------------------------------------------------------------- */}
      <section className="py-20 bg-forest-900 text-white relative overflow-hidden">
        {/* Landscape Photographic Background with Deep Twilight Overlay */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
          <img
            src={heroBgImage}
            alt="AgriNexus Farm Overview"
            className="w-full h-full object-cover object-bottom filter brightness-[0.35] contrast-[1.2] saturate-[1.1]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-900/85 to-forest-900/90" />
        </div>
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-emerald-400 rounded-full blur-3xl" />
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-6">
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Ready to Transform Your Farm Management?
          </h2>
          <p className="text-forest-200 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
            Experience complete precision agriculture with digital parcel mapping, soil depth telemetry, growth calendars, and financial tracking in one unified interface.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
            <button
              onClick={() => onNavigate('dashboard')}
              className="bg-emerald-500 hover:bg-emerald-400 text-forest-950 text-sm font-bold px-7 py-3.5 rounded-xl shadow-lg transition-all"
            >
              Launch Platform Now
            </button>
            {!isAuthenticated && (
              <button
                onClick={() => openAuth('register')}
                className="bg-forest-800 hover:bg-forest-700 text-white border border-forest-600 text-sm font-bold px-6 py-3.5 rounded-xl transition-all"
              >
                Create Free Account
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* PROFESSIONAL FOOTER */}
      {/* ------------------------------------------------------------- */}
      <footer className="bg-forest-950 text-forest-400 py-12 text-xs border-t border-forest-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Sprout className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="font-bold text-white text-sm">AgriNexus AI</span>
              <p className="text-[11px] text-forest-500">Autonomous Agricultural Intelligence System</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-forest-400 font-medium">
            <button onClick={() => onNavigate('smart-farm-map')} className="hover:text-white transition-colors">
              GIS Map
            </button>
            <button onClick={() => onNavigate('farm-analysis')} className="hover:text-white transition-colors">
              Soil & Weather
            </button>
            <button onClick={() => onNavigate('smart-farming-calendar')} className="hover:text-white transition-colors">
              Calendar
            </button>
            <button onClick={() => onNavigate('smart-budget')} className="hover:text-white transition-colors">
              Budget & Finances
            </button>
            <button onClick={() => onNavigate('ai-mentor')} className="hover:text-white transition-colors">
              AI Agronomist
            </button>
          </div>

          <div className="text-forest-600 text-center sm:text-right text-[11px]">
            © {new Date().getFullYear()} AgriNexus AI. All rights reserved.
          </div>
        </div>
      </footer>

      {/* Auth Modal Integration */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authMode}
      />
    </div>
  );
};

export default LandingPage;
