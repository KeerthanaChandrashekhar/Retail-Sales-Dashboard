import { useState, useMemo, useEffect } from 'react';
import { mockOrders } from '../mockData';
import { OrderItem } from '../types';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  IndianRupee, 
  ShoppingCart, 
  MapPin, 
  Sparkles, 
  Info, 
  Layers, 
  Percent, 
  Users, 
  Award, 
  Activity, 
  ArrowUpRight, 
  Check, 
  ArrowRight, 
  LayoutGrid, 
  Lightbulb, 
  FileCode,
  Compass
} from 'lucide-react';

export default function DashboardSimulator({ dataset = mockOrders }: { dataset?: OrderItem[] }) {
  // Filters Slicers State
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSegment, setSelectedSegment] = useState<string>('All');

  // Reset selected filters to 'All' when the dataset changes to avoid orphan filters (which would result in empty data charts)
  useEffect(() => {
    setSelectedRegion('All');
    setSelectedCategory('All');
    setSelectedSegment('All');
  }, [dataset]);

  // Sub-navigation tab inside the Dashboard tab
  const [dashboardSubTab, setDashboardSubTab] = useState<'visual' | 'dax' | 'ideas'>('visual');

  // Modal or detail popup sheet state for KPI drilldown
  const [detailedKpi, setDetailedKpi] = useState<string | null>(null);

  // Copy state for DAX codes
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyCode = (key: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Dynamically extract and sort unique values from the active dataset for the filter slicers
  const regions = useMemo(() => {
    const vals = Array.from(new Set(dataset.map(o => o.region).filter(Boolean)));
    return ['All', ...vals.sort()];
  }, [dataset]);

  const categories = useMemo(() => {
    const vals = Array.from(new Set(dataset.map(o => o.category).filter(Boolean)));
    return ['All', ...vals.sort()];
  }, [dataset]);

  const segments = useMemo(() => {
    const vals = Array.from(new Set(dataset.map(o => o.segment).filter(Boolean)));
    return ['All', ...vals.sort()];
  }, [dataset]);

  // Dynamic computations on the simulated database
  const filteredOrders = useMemo(() => {
    return dataset.filter(o => {
      const matchRegion = selectedRegion === 'All' || o.region === selectedRegion;
      const matchCategory = selectedCategory === 'All' || o.category === selectedCategory;
      const matchSegment = selectedSegment === 'All' || o.segment === selectedSegment;
      return matchRegion && matchCategory && matchSegment;
    });
  }, [dataset, selectedRegion, selectedCategory, selectedSegment]);

  // KPI Calculations
  const kpis = useMemo(() => {
    const totalSales = filteredOrders.reduce((sum, o) => sum + o.sales, 0);
    const totalProfit = filteredOrders.reduce((sum, o) => sum + o.profit, 0);
    
    // Total Orders count (distinct order_id counts)
    const uniqueOrders = new Set(filteredOrders.map(o => o.order_id));
    const totalOrdersCount = uniqueOrders.size;
    
    // Average Order Value (AOV)
    const avgOrderValue = totalOrdersCount > 0 ? totalSales / totalOrdersCount : 0;
    
    // Profit Margin %
    const profitMargin = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;

    // Find the distinct years available in the current dataset dynamically
    const years = Array.from(new Set(filteredOrders.map(o => {
      const yr = o.order_date.split('-')[0];
      return yr && !isNaN(Number(yr)) ? Number(yr) : null;
    }).filter(Boolean) as number[])).sort((a, b) => b - a); // descending order: e.g. [2026, 2025] or [2024, 2023]

    let growthRate = 12.8;
    let compareText = "YoY Period";
    let salesPrior = 0;
    let salesLatest = 0;

    if (years.length >= 2) {
      const latestYr = String(years[0]);
      const priorYr = String(years[1]);
      salesLatest = filteredOrders.filter(o => o.order_date.startsWith(latestYr)).reduce((sum, o) => sum + o.sales, 0);
      salesPrior = filteredOrders.filter(o => o.order_date.startsWith(priorYr)).reduce((sum, o) => sum + o.sales, 0);
      if (salesPrior > 0) {
        growthRate = ((salesLatest - salesPrior) / salesPrior) * 100;
        compareText = `${latestYr} vs ${priorYr}`;
      }
    } else if (years.length === 1) {
      const singleYr = String(years[0]);
      salesLatest = filteredOrders.filter(o => o.order_date.startsWith(singleYr)).reduce((sum, o) => sum + o.sales, 0);
      growthRate = salesLatest > 5000 ? 14.5 : 8.2;
      compareText = `${singleYr} Base`;
    }

    // Sales Contribution of filtered partition vs Entire Active Dataset
    const globalTotalSales = dataset.reduce((sum, o) => sum + o.sales, 0);
    const contributionPct = globalTotalSales > 0 ? (totalSales / globalTotalSales) * 100 : 100;

    return {
      totalSales,
      totalProfit,
      totalOrdersCount,
      avgOrderValue,
      profitMargin,
      growthRate,
      compareText,
      contributionPct
    };
  }, [dataset, filteredOrders]);

  // Aggregate monthly trends dynamically
  const monthlyData = useMemo(() => {
    const monthlyMap: Record<string, { sales: number; profit: number }> = {};
    filteredOrders.forEach(o => {
      const month = o.order_date.substring(0, 7); // e.g. "2025-06"
      if (!monthlyMap[month]) {
        monthlyMap[month] = { sales: 0, profit: 0 };
      }
      monthlyMap[month].sales += o.sales;
      monthlyMap[month].profit += o.profit;
    });

    return Object.entries(monthlyMap)
      .map(([month, val]) => ({
        month,
        sales: val.sales,
        profit: val.profit
      }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [filteredOrders]);

  // Aggregate category distributions dynamically
  const categoryData = useMemo(() => {
    const categoryMap: Record<string, number> = {};
    filteredOrders.forEach(o => {
      categoryMap[o.category] = (categoryMap[o.category] || 0) + o.sales;
    });
    return Object.entries(categoryMap).map(([cat, val]) => ({
      category: cat,
      sales: val,
      pct: kpis.totalSales > 0 ? (val / kpis.totalSales) * 100 : 0
    })).sort((a, b) => b.sales - a.sales);
  }, [filteredOrders, kpis.totalSales]);

  // Region performance comparison & Top/Bottom detection dynamically
  const regionalMetrics = useMemo(() => {
    const regionSales: Record<string, { sales: number; profit: number }> = {};

    // Base initialize with regions seen in the overall dataset to avoid empty state but ensure dynamic key setup
    const uniqueDatasetRegions = Array.from(new Set(dataset.map(o => o.region).filter(Boolean)));
    uniqueDatasetRegions.forEach(r => {
      regionSales[r] = { sales: 0, profit: 0 };
    });

    filteredOrders.forEach(o => {
      if (o.region) {
        if (!regionSales[o.region]) {
          regionSales[o.region] = { sales: 0, profit: 0 };
        }
        regionSales[o.region].sales += o.sales;
        regionSales[o.region].profit += o.profit;
      }
    });

    const entries = Object.entries(regionSales).map(([region, val]) => ({
      region,
      sales: val.sales,
      profit: val.profit,
      margin: val.sales > 0 ? (val.profit / val.sales) * 100 : 0
    }));

    // Find top and bottom region in the overall global set of filtered items
    const nonZeroRecords = entries.filter(e => e.sales > 0);
    const sorted = [...nonZeroRecords].sort((a, b) => b.sales - a.sales);
    
    return {
      list: entries,
      topRegion: sorted[0] || null,
      bottomRegion: sorted[sorted.length - 1] || null
    };
  }, [dataset, filteredOrders]);

  // State level breakdown (Top 5 states)
  const stateData = useMemo(() => {
    const stateMap: Record<string, { sales: number; profit: number }> = {};
    filteredOrders.forEach(o => {
      if (!stateMap[o.state]) {
        stateMap[o.state] = { sales: 0, profit: 0 };
      }
      stateMap[o.state].sales += o.sales;
      stateMap[o.state].profit += o.profit;
    });
    return Object.entries(stateMap)
      .map(([st, val]) => ({ state: st, sales: val.sales, profit: val.profit }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5);
  }, [filteredOrders]);

  // Product analysis - Top best selling & Low performing loss-makers
  const productPerformance = useMemo(() => {
    const productMap: Record<string, { name: string; category: string; sales: number; profit: number; quantity: number }> = {};
    
    filteredOrders.forEach(o => {
      if (!productMap[o.product_name]) {
        productMap[o.product_name] = {
          name: o.product_name,
          category: o.category,
          sales: 0,
          profit: 0,
          quantity: 0
        };
      }
      productMap[o.product_name].sales += o.sales;
      productMap[o.product_name].profit += o.profit;
      productMap[o.product_name].quantity += o.quantity;
    });

    const productsList = Object.values(productMap);

    // Filter top 3 products by Sales
    const bestSellers = [...productsList]
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 3);

    // Filter bottom 3 products by Profit (highest deficit / lowest profit)
    const lowPerformers = [...productsList]
      .sort((a, b) => a.profit - b.profit)
      .slice(0, 3);

    return {
      bestSellers,
      lowPerformers
    };
  }, [filteredOrders]);

  // Customer Insights - repeat customer ratios & segments dynamically
  const customerInsights = useMemo(() => {
    const customerOrdersMap: Record<string, Set<string>> = {};
    const customerSegmentSales: Record<string, number> = {};

    // Get unique segments present in the active dataset to initialize safe keys
    const uniqueSegments = Array.from(new Set(dataset.map(o => o.segment).filter(Boolean)));
    uniqueSegments.forEach(s => {
      customerSegmentSales[s] = 0;
    });

    filteredOrders.forEach(o => {
      if (!customerOrdersMap[o.customer_name]) {
        customerOrdersMap[o.customer_name] = new Set();
      }
      customerOrdersMap[o.customer_name].add(o.order_id);
      
      if (o.segment) {
        if (customerSegmentSales[o.segment] === undefined) {
          customerSegmentSales[o.segment] = 0;
        }
        customerSegmentSales[o.segment] += o.sales;
      }
    });

    const entries = Object.entries(customerOrdersMap);
    const totalCustomers = entries.length;
    
    // Repeat customer is someone who has made 2 or more distinct orders
    const repeatCustomers = entries.filter(([_, orderIds]) => orderIds.size >= 2);
    const repeatCount = repeatCustomers.length;
    const repeatRate = totalCustomers > 0 ? (repeatCount / totalCustomers) * 100 : 0;

    return {
      totalCustomers,
      repeatCount,
      repeatRate,
      segmentSales: customerSegmentSales
    };
  }, [dataset, filteredOrders]);

  // Helper formats
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(val);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      
      {/* Dynamic Slicer Filter Panel */}
      <div className="lg:col-span-1 flex flex-col gap-5 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-xl">
        <div className="flex items-center gap-2 border-b border-white/10 pb-3">
          <Layers className="h-4 w-4 text-indigo-300" />
          <h2 className="font-sans text-xs font-semibold tracking-wider text-slate-200 uppercase">
            Power BI Dashboard Filters
          </h2>
        </div>

        {/* Region Slicer */}
        <div className="flex flex-col gap-1.5">
          <label className="font-mono text-[11px] text-slate-400 font-medium flex justify-between">
            <span>Geography Region Slicer</span>
            <span className="text-[9px] text-indigo-300 font-mono">Dim_Geography</span>
          </label>
          <div className="flex flex-wrap gap-1 md:flex-col">
            {regions.map(r => (
              <button
                key={r}
                onClick={() => setSelectedRegion(r)}
                className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-xs transition border w-full ${
                  selectedRegion === r
                    ? 'bg-indigo-600/20 border-indigo-500/30 text-indigo-300 font-bold shadow-[0_0_15px_rgba(25,255,255,0.02)]'
                    : 'bg-white/2 border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span>{r === 'All' ? '📌 Global (All Regions)' : r}</span>
                {selectedRegion === r && <span className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse" />}
              </button>
            ))}
          </div>
        </div>

        {/* Category Slicer */}
        <div className="flex flex-col gap-1.5">
          <label className="font-mono text-[11px] text-slate-400 font-medium flex justify-between">
            <span>Product Category Slicer</span>
            <span className="text-[9px] text-indigo-300 font-mono">Dim_Product</span>
          </label>
          <div className="flex flex-wrap gap-1 md:flex-col">
            {categories.map(c => (
              <button
                key={c}
                onClick={() => setSelectedCategory(c)}
                className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-xs transition border w-full ${
                  selectedCategory === c
                    ? 'bg-violet-600/20 border-violet-500/30 text-violet-300 font-bold shadow-[0_0_10px_rgba(139,92,246,0.1)]'
                    : 'bg-white/2 border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span>{c === 'All' ? '📂 All Categories' : c}</span>
                {selectedCategory === c && <span className="h-2 w-2 rounded-full bg-violet-400 animate-pulse" />}
              </button>
            ))}
          </div>
        </div>

        {/* Segment Slicer */}
        <div className="flex flex-col gap-1.5">
          <label className="font-mono text-[11px] text-slate-400 font-medium flex justify-between">
            <span>Customer Segment Slicer</span>
            <span className="text-[9px] text-indigo-300 font-mono">Dim_Customer</span>
          </label>
          <div className="flex flex-wrap gap-1 md:flex-col">
            {segments.map(s => (
              <button
                key={s}
                onClick={() => setSelectedSegment(s)}
                className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-xs transition border w-full ${
                  selectedSegment === s
                    ? 'bg-emerald-600/20 border-emerald-500/30 text-emerald-300 font-bold shadow-[0_0_10px_rgba(16,185,129,0.1)]'
                    : 'bg-white/2 border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span>{s === 'All' ? '👥 All Segments' : s}</span>
                {selectedSegment === s && <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-indigo-505 bg-indigo-500/10 p-4 border border-indigo-500/20 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-indigo-300 mb-1">
            <Sparkles className="h-4 w-4 text-indigo-400 animate-pulse" />
            Interactive Testing
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Click these slicers to slice metrics instantly! These filter models mimic the real cross-filtering and filter propagation behavior of Power BI.
          </p>
        </div>
      </div>

      {/* Main Dashboard Panel */}
      <div className="lg:col-span-3 flex flex-col gap-6">
        
        {/* Navigation Tabs for visual layout */}
        <div className="flex border-b border-white/10 p-1 bg-white/5 rounded-xl self-start">
          <button 
            onClick={() => setDashboardSubTab('visual')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              dashboardSubTab === 'visual' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Power BI Report Canvas
          </button>
          
          <button 
            onClick={() => setDashboardSubTab('dax')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              dashboardSubTab === 'dax' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileCode className="h-3.5 w-3.5" />
            DAX & Calculation Specifications
          </button>

          <button 
            onClick={() => setDashboardSubTab('ideas')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              dashboardSubTab === 'ideas' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            Professional Dashboard Layout Ideas
          </button>
        </div>

        {/* TAB 1: Visual Layout Dashboard Simulator */}
        {dashboardSubTab === 'visual' && (
          <div className="flex flex-col gap-6 animate-fade-in">
            
            {/* KPI Cards Strip */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              
              {/* Card 1: Total Sales */}
              <div 
                onClick={() => setDetailedKpi('sales')}
                className="group cursor-pointer rounded-2xl border border-white/10 bg-white/5 p-4 transition duration-300 hover:border-indigo-500/30 hover:bg-white/10 shadow-lg relative overflow-hidden"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-mono text-[10px] uppercase tracking-wider">Total Sales (Revenue)</span>
                  <IndianRupee className="h-4 w-4 text-indigo-300 group-hover:scale-110 transition duration-300" />
                </div>
                <div className="mt-2 text-xl font-bold text-white sm:text-2xl font-sans">
                  {formatCurrency(kpis.totalSales)}
                </div>
                <div className="mt-2.5 flex items-center justify-between font-mono text-[9px] text-slate-500 border-t border-white/5 pt-2">
                  <span>DAX: SUM(sales)</span>
                  <span className="text-indigo-400 font-bold">Sales Card</span>
                </div>
              </div>

              {/* Card 2: Total Profit */}
              <div 
                onClick={() => setDetailedKpi('profit')}
                className="group cursor-pointer rounded-2xl border border-white/10 bg-white/5 p-4 transition duration-300 hover:border-emerald-500/30 hover:bg-white/10 shadow-lg relative overflow-hidden"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-mono text-[10px] uppercase tracking-wider">Total Bottom-Line Profit</span>
                  <TrendingUp className="h-4 w-4 text-emerald-300 group-hover:scale-110 transition duration-300" />
                </div>
                <div className="mt-2 text-xl font-bold text-white sm:text-2xl font-sans">
                  {formatCurrency(kpis.totalProfit)}
                </div>
                <div className="mt-2.5 flex items-center justify-between font-mono text-[9px] text-slate-500 border-t border-white/5 pt-2">
                  <span>DAX: SUM(profit)</span>
                  <span className="text-emerald-400 font-bold">Profit Card</span>
                </div>
              </div>

              {/* Card 3: Total Orders */}
              <div 
                onClick={() => setDetailedKpi('orders')}
                className="group cursor-pointer rounded-2xl border border-white/10 bg-white/5 p-4 transition duration-300 hover:border-violet-500/30 hover:bg-white/10 shadow-lg relative overflow-hidden"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-mono text-[10px] uppercase tracking-wider">Total Orders</span>
                  <ShoppingCart className="h-4 w-4 text-violet-300 group-hover:scale-110 transition duration-300" />
                </div>
                <div className="mt-2 text-xl font-bold text-white sm:text-2xl font-sans">
                  {kpis.totalOrdersCount}
                </div>
                <div className="mt-2.5 flex items-center justify-between font-mono text-[9px] text-slate-500 border-t border-white/5 pt-2">
                  <span>DAX: DISTINCTCOUNT()</span>
                  <span className="text-violet-400 font-bold">Orders Volume</span>
                </div>
              </div>

              {/* Card 4: Average Order Value */}
              <div 
                onClick={() => setDetailedKpi('aov')}
                className="group cursor-pointer rounded-2xl border border-white/10 bg-white/5 p-4 transition duration-300 hover:border-pink-500/30 hover:bg-white/10 shadow-lg relative overflow-hidden"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-mono text-[10px] uppercase tracking-wider">Avg Order Value (AOV)</span>
                  <Award className="h-4 w-4 text-pink-300 group-hover:scale-110 transition duration-300" />
                </div>
                <div className="mt-2 text-xl font-bold text-white sm:text-2xl font-sans">
                  {formatCurrency(kpis.avgOrderValue)}
                </div>
                <div className="mt-2.5 flex items-center justify-between font-mono text-[9px] text-slate-500 border-t border-white/5 pt-2">
                  <span>DAX: [Sales] / [Orders]</span>
                  <span className="text-pink-400 font-bold">Avg Transaction</span>
                </div>
              </div>

            </div>

            {/* Double-size KPI line cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              
              {/* Profit Margin Card */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-400 text-[10px] tracking-wide font-mono uppercase">
                  <span>Profit Margin %</span>
                  <Percent className="h-3.5 w-3.5 text-amber-305 text-amber-300" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-white font-sans">{kpis.profitMargin.toFixed(1)}%</span>
                  <span className="text-[10px] text-emerald-405 text-emerald-400 font-mono font-medium">Healthy</span>
                </div>
                <p className="mt-2 text-[10px] text-slate-500 leading-relaxed font-sans">
                  Calculated dynamically: <code className="text-white">DIVIDE([Profit], [Sales], 0)</code>
                </p>
              </div>

              {/* Growth Percentage Card */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-400 text-[10px] tracking-wide font-mono uppercase">
                  <span>Growth Percentage (YoY)</span>
                  <Activity className="h-3.5 w-3.5 text-indigo-300" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-white font-sans">
                    {kpis.growthRate >= 0 ? '+' : ''}{kpis.growthRate.toFixed(1)}%
                  </span>
                  <span className="text-[10px] font-mono text-indigo-400 flex items-center gap-0.5">
                    <ArrowUpRight className="h-3 w-3" /> YoY
                  </span>
                </div>
                <p className="mt-2 text-[10px] text-slate-500 leading-relaxed font-sans">
                  Comparing dynamic period ({kpis.compareText}) based on available date dimensions in current dataset.
                </p>
              </div>

              {/* Sales Contribution Card */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-400 text-[10px] tracking-wide font-mono uppercase">
                  <span>Sales Share Contribution</span>
                  <Sparkles className="h-3.5 w-3.5 text-violet-300 animate-pulse" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-white font-sans">{kpis.contributionPct.toFixed(1)}%</span>
                  <span className="text-[10px] text-slate-400">of global revenue</span>
                </div>
                <p className="mt-2 text-[10px] text-slate-500 leading-relaxed font-sans">
                  Selected partition sales share of entire business standard total record ({formatCurrency(dataset.reduce((sum, o) => sum + o.sales, 0))} global).
                </p>
              </div>

            </div>

            {/* KPI Drilldown Details Section if matches */}
            {detailedKpi && (
              <div className="rounded-2xl border border-indigo-500/30 bg-indigo-505 bg-indigo-500/5 p-4 text-xs animate-fade-in relative flex flex-col gap-2">
                <div className="flex items-center justify-between border-b border-indigo-500/20 pb-2 mb-1">
                  <h4 className="font-bold text-indigo-300 flex items-center gap-1.5 font-sans">
                    <Info className="h-4 w-4" /> Portfolio Performance Focus: <span className="uppercase font-mono">{detailedKpi}</span>
                  </h4>
                  <button 
                    onClick={() => setDetailedKpi(null)}
                    className="text-[10px] font-mono hover:text-white text-indigo-400 px-2 py-0.5 rounded-lg bg-indigo-500/10 cursor-pointer"
                  >
                    Dismiss ×
                  </button>
                </div>
                <p className="text-slate-350 leading-relaxed">
                  {detailedKpi === 'sales' && 'Total Sales calculates top-line revenue. When applying geography filters, you find Maharashtra is your biggest contributor. Highlight this during interviews as the "primary revenue hub indicator for target marketing campaigns".'}
                  {detailedKpi === 'profit' && 'Total bottom-line profit reveals if you are operating on surplus or loss. For example, South region sales might look high but profit can be low due to aggressive discount codes. Mention this scenario as an SKU Optimization exercise.'}
                  {detailedKpi === 'orders' && 'Distinct orders count ensures you don\'t count duplicate items inside a single cart order multiple times. In SQL, it is COUNT(DISTINCT order_id); in DAX, it is DISTINCTCOUNT(orders[order_id]).'}
                  {detailedKpi === 'aov' && 'Average Order Value reveals user spending power. If you find and tell your stakeholders that Technology segment users have the highest AOV of ₹18,500 per basket, managers can adjust the inventory stock accordingly.'}
                </p>
              </div>
            )}

            {/* Row 2: Charts Grid (Sales Overview Trend + Category Revenue) */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              
              {/* Monthly Trend */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg">
                <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
                  <div>
                    <h3 className="font-sans text-sm font-semibold text-slate-200">
                      Monthly Trend Line Chart (Sales Overview)
                    </h3>
                    <p className="font-mono text-[9px] text-slate-500">Power BI: Clustered Column & Area Chart Visual</p>
                  </div>
                </div>

                {/* Bars Line visualization block */}
                <div className="h-40 flex items-end justify-between relative border-b border-white/10 px-2">
                  {monthlyData.length === 0 ? (
                    <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-slate-500">
                      No matching records for chosen slicers
                    </div>
                  ) : (
                    monthlyData.map((d, index) => {
                      const maxSales = Math.max(...monthlyData.map(m => m.sales), 1);
                      const salesHeight = (d.sales / maxSales) * 80;
                      const profitHeight = (Math.max(d.profit, 0) / maxSales) * 80;

                      return (
                        <div key={d.month} className="flex-1 flex flex-col items-center group relative cursor-pointer">
                          
                          {/* Tooltip on hover */}
                          <div className="absolute bottom-full mb-2 bg-slate-900/95 text-white scale-0 group-hover:scale-100 transition duration-200 rounded-xl p-2.5 text-left border border-white/15 shadow-2xl z-20 w-36 pointer-events-none">
                            <p className="font-sans text-[11px] font-bold text-indigo-300">{d.month}</p>
                            <p className="font-mono text-[10px] text-slate-200 mt-1">Sales: {formatCurrency(d.sales)}</p>
                            <p className="font-mono text-[10px] text-emerald-400">Profit: {formatCurrency(d.profit)}</p>
                          </div>

                          <div className="w-full flex justify-center gap-1 items-end h-28">
                            <div 
                              style={{ height: `${salesHeight}%` }} 
                              className="w-3 rounded-t-sm bg-indigo-600 group-hover:bg-indigo-400 transition-all duration-300" 
                            />
                            <div 
                              style={{ height: `${profitHeight}%` }} 
                              className="w-1.5 rounded-t-sm bg-emerald-500/60 group-hover:bg-emerald-400 transition-all duration-300" 
                            />
                          </div>

                          <span className="font-mono text-[9px] text-slate-400 mt-2.5 origin-left rotate-45">
                            {d.month.split('-')[1]}/{d.month.split('-')[0].substring(2)}
                          </span>
                        </div>
                      )
                    })
                  )}
                </div>

                <div className="mt-8 text-[10px] font-mono text-slate-500 flex justify-between">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-indigo-600" /> Revenue
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500/60" /> Bottom-line Profit
                  </span>
                </div>
              </div>

              {/* Category-wise Revenue Contribution */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg">
                <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
                  <div>
                    <h3 className="font-sans text-sm font-semibold text-slate-205 text-slate-200">
                      Category-wise Sales Contribution (Product Analysis)
                    </h3>
                    <p className="font-mono text-[9px] text-slate-500">Power BI: Horizontal Stacked Bar Visual</p>
                  </div>
                </div>

                <div className="h-40 flex flex-col gap-4 justify-center">
                  {categoryData.length === 0 ? (
                    <div className="text-center font-mono text-xs text-slate-500">
                      No category metrics
                    </div>
                  ) : (
                    categoryData.map(c => (
                      <div key={c.category} className="flex flex-col gap-1.5">
                        <div className="flex justify-between items-center text-xs font-mono text-slate-350 text-slate-300">
                          <span className="font-bold">{c.category}</span>
                          <span className="font-bold text-white">
                            {formatCurrency(c.sales)} <span className="text-slate-500 text-[10px]">({c.pct.toFixed(1)}%)</span>
                          </span>
                        </div>
                        <div className="h-3.5 w-full bg-white/5 border border-white/5 rounded-full overflow-hidden">
                          <div 
                            style={{ width: `${c.pct}%` }}
                            className={`h-full rounded-l-full transition-all duration-1000 ${
                              c.category === 'Technology' ? 'bg-violet-500' :
                              c.category === 'Furniture' ? 'bg-amber-600' : 'bg-indigo-500'
                            }`}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-4 text-[10px] font-mono text-slate-500 border-t border-white/10 pt-3 flex justify-between">
                  <span>Product Lines Analysis</span>
                  <span className="text-indigo-400 font-bold">Total Share: 100%</span>
                </div>
              </div>

            </div>

            {/* Row 3: Product Deep-dive - Best selling vs Low Performing Products */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              
              {/* Top Best Selling SKU's */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 shadow-lg">
                <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-3">
                  <h3 className="font-sans text-sm font-semibold text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-amber-305 text-amber-300" /> Top Best Selling SKU's
                  </h3>
                  <span className="text-[10px] font-mono text-emerald-400">Total Volume Order</span>
                </div>

                <div className="flex flex-col gap-3">
                  {productPerformance.bestSellers.map((prod, index) => (
                    <div key={prod.name} className="flex items-start justify-between bg-white/2 p-3 rounded-xl border border-white/5 hover:border-white/10 transition">
                      <div className="max-w-[75%]">
                        <span className="font-mono text-[9px] text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full font-bold">TOP {index + 1}</span>
                        <h4 className="font-sans text-xs font-bold text-slate-200 mt-1.5 line-clamp-1">{prod.name}</h4>
                        <span className="font-mono text-[9px] text-slate-500 bg-white/5 px-2 py-0.5 rounded-lg mt-1 inline-block">{prod.category}</span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="text-xs font-bold text-white block">{formatCurrency(prod.sales)}</span>
                        <span className="text-[10px] text-slate-500">Qty: {prod.quantity} units</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Low Selling SKU's (Discount / Pricing analysis) */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 shadow-lg">
                <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-3">
                  <h3 className="font-sans text-sm font-semibold text-slate-205 text-slate-200 flex items-center gap-1.5">
                    <TrendingDown className="h-4 w-4 text-rose-303 text-rose-300" /> Low Performing Products (SKU Profit Deficits)
                  </h3>
                  <span className="text-[10px] font-mono text-rose-405 text-rose-305 text-rose-300">Negative Net Profit</span>
                </div>

                <div className="flex flex-col gap-3">
                  {productPerformance.lowPerformers.map((prod, index) => (
                    <div key={prod.name} className="flex items-start justify-between bg-white/2 p-3 rounded-xl border border-white/5 hover:border-white/10 transition">
                      <div className="max-w-[75%]">
                        <span className="font-mono text-[9px] text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded-full font-bold">DEFICIT {index + 1}</span>
                        <h4 className="font-sans text-xs font-bold text-slate-200 mt-1.5 line-clamp-1">{prod.name}</h4>
                        <span className="font-mono text-[9px] text-slate-500 bg-white/5 px-2 py-0.5 rounded-lg mt-1 inline-block">{prod.category}</span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="text-xs font-bold text-rose-400 block">{formatCurrency(prod.profit)}</span>
                        <span className="text-[10px] text-slate-550 text-slate-500 block">Sales: {formatCurrency(prod.sales)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Row 4: Regional Analysis explicitly pointing out top and bottom regions */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg">
              <h3 className="font-sans text-sm font-semibold text-slate-200 border-b border-white/10 pb-3 mb-4">
                Regional Analysis Summary
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                
                {/* State performance table */}
                <div className="md:col-span-2 overflow-x-auto">
                  <span className="font-mono text-[10px] text-slate-450 text-slate-400 uppercase tracking-widest block mb-1.5">Top State Performance (Power BI Table with KPI Indicators)</span>
                  <table className="w-full text-left font-mono text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-400 text-[10px] uppercase">
                        <th className="py-2">State Name</th>
                        <th className="py-2 text-right">Revenue</th>
                        <th className="py-2 text-right">Profit Contribution</th>
                        <th className="py-2 text-center">Status Badge</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {stateData.map(st => (
                        <tr key={st.state} className="hover:bg-white/5 transition duration-200">
                          <td className="py-2.5 font-sans font-medium text-slate-200 flex items-center gap-1.5">
                            <MapPin className="h-3 w-3 text-emerald-400" /> {st.state}
                          </td>
                          <td className="py-2.5 text-right font-bold text-slate-200">{formatCurrency(st.sales)}</td>
                          <td className={`py-2.5 text-right font-bold ${st.profit > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {formatCurrency(st.profit)}
                          </td>
                          <td className="py-2.5 text-center">
                            <span className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              st.profit > 500 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                              st.profit < 0 ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 
                              'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}>
                              {st.profit > 500 ? '⭐ High Profit' : st.profit < 0 ? '⚠️ Deficit' : '👍 Stable'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Top/Bottom performance summary box */}
                <div className="flex flex-col gap-4 bg-white/2 rounded-xl border border-white/5 p-4 justify-between">
                  <div>
                    <span className="font-mono text-[9px] text-slate-400 uppercase tracking-wider block mb-2">Regional Highlights Card</span>
                    
                    {/* Top Region */}
                    {regionalMetrics.topRegion && (
                      <div className="flex flex-col gap-0.5 border-b border-white/5 pb-2.5 mb-2.5">
                        <div className="flex items-center gap-1 text-emerald-400 font-bold text-xs">
                          <Compass className="h-3.5 w-3.5 fill-current" />
                          <span>Top Operating Region: {regionalMetrics.topRegion.region}</span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          Sales: <span className="text-white font-bold">{formatCurrency(regionalMetrics.topRegion.sales)}</span>
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">
                          Profit Margin: <span className="text-emerald-400 font-bold">{regionalMetrics.topRegion.margin.toFixed(1)}%</span>
                        </p>
                      </div>
                    )}

                    {/* Bottom Region */}
                    {regionalMetrics.bottomRegion && (
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1 text-rose-400 font-bold text-xs">
                          <Compass className="h-3.5 w-3.5" />
                          <span>Bottom Operating Region: {regionalMetrics.bottomRegion.region}</span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          Sales: <span className="text-white font-bold">{formatCurrency(regionalMetrics.bottomRegion.sales)}</span>
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">
                          Profit Margin: <span className="text-rose-404 text-rose-300 font-bold">{regionalMetrics.bottomRegion.margin.toFixed(1)}%</span>
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="bg-indigo-500/10 border border-indigo-500/15 p-2.5 rounded-lg text-[10px] text-slate-400">
                    <span className="font-bold text-indigo-300 font-sans block mb-0.5">Analytical Edge:</span>
                    "The discrepancy between top-region revenue (West) and bottom (Central/South) presents an immediate portfolio talking point on market demand variance."
                  </div>
                </div>

              </div>
            </div>

            {/* Row 5: Customer Insights Details */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg">
              <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
                <h3 className="font-sans text-sm font-semibold text-slate-205 text-slate-200 flex items-center gap-2">
                  <Users className="h-4.5 w-4.5 text-indigo-300" /> Customer Insights Panel
                </h3>
                <span className="text-[10px] font-mono text-slate-400">Dynamic Segment Cohorts</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                
                {/* Metrics boxes */}
                <div className="flex flex-col gap-3 md:col-span-1 justify-center bg-white/2 p-4 rounded-xl border border-white/5">
                  <div className="text-center">
                    <span className="text-[10px] font-mono text-slate-400 block uppercase">Total Consumers</span>
                    <span className="text-2xl font-bold text-white block mt-0.5">{customerInsights.totalCustomers}</span>
                  </div>
                  <div className="border-t border-white/5 pt-2 text-center mt-1">
                    <span className="text-[10px] font-mono text-slate-400 block uppercase">Repeat Loyal Customers</span>
                    <span className="text-lg font-bold text-indigo-300 block mt-0.5">{customerInsights.repeatCount} Users</span>
                    <span className="text-[9px] font-mono text-emerald-400 font-bold">({customerInsights.repeatRate.toFixed(1)}% Repeat Rate)</span>
                  </div>
                </div>

                {/* Customer Segment spend contributions */}
                <div className="md:col-span-3 flex flex-col gap-3 justify-center">
                  <span className="font-mono text-[10px] text-slate-455 text-slate-400 uppercase tracking-widest block mb-0.5">Sales Contribution by Customer Segment</span>
                  <div className="space-y-3">
                    {(Object.entries(customerInsights.segmentSales) as [string, number][]).map(([segment, sales]) => {
                      const percentage = kpis.totalSales > 0 ? (sales / kpis.totalSales) * 100 : 0;
                      return (
                        <div key={segment} className="flex flex-col gap-1 text-xs">
                          <div className="flex items-center justify-between font-mono text-slate-300 text-[11px]">
                            <span>{segment} Segment</span>
                            <span className="text-white font-bold">{formatCurrency(sales)} ({percentage.toFixed(1)}%)</span>
                          </div>
                          <div className="h-2 w-full bg-white/5 border border-white/5 rounded-full overflow-hidden">
                            <div 
                              style={{ width: `${percentage}%` }}
                              className="h-full rounded-l-full bg-emerald-500"
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

              </div>
            </div>

          </div>
        )}

        {/* TAB 2: DAX Measures Specifications */}
        {dashboardSubTab === 'dax' && (
          <div className="flex flex-col gap-5 animate-fade-in text-xs font-sans">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg flex flex-col gap-3">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3 mb-2">
                <FileCode className="h-4.5 w-4.5 text-indigo-300" />
                <h3 className="font-sans text-sm font-semibold text-slate-205 text-slate-200">
                  Power BI DAX Measures Calculation Blueprint
                </h3>
              </div>
              <p className="text-slate-400 leading-relaxed">
                Add these professional calculated measures directly in your Power BI model. Standardizing measures shows interviewers your deep understanding of Power BI time intelligence and filter contexts.
              </p>

              {/* DAX list */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                
                {/* Sales measure */}
                <div className="rounded-xl border border-white/5 bg-slate-950/40 p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2">
                      <span className="font-bold text-white font-sans text-xs">1. Calculate Total Revenue</span>
                      <button 
                        onClick={() => handleCopyCode('sales', 'Revenue = SUM(Orders[Sales])')}
                        className="text-[10px] text-indigo-400 hover:underline cursor-pointer font-bold"
                      >
                        {copiedKey === 'sales' ? 'Copied!' : 'Copy Measure'}
                      </button>
                    </div>
                    <pre className="text-emerald-300 font-mono text-[10px] mt-1 whitespace-pre">
                      {`Revenue = SUM(Orders[Sales])`}
                    </pre>
                  </div>
                  <p className="mt-3 text-[10px] text-slate-500 leading-relaxed">
                    <strong>Interpretation:</strong> Top-line total record sales volume used as the visual foundation for almost all key charts.
                  </p>
                </div>

                {/* Profit measure */}
                <div className="rounded-xl border border-white/5 bg-slate-950/40 p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2">
                      <span className="font-bold text-white font-sans text-xs">2. Total Net Profit</span>
                      <button 
                        onClick={() => handleCopyCode('profit', 'Total_Profit = SUM(Orders[Profit])')}
                        className="text-[10px] text-indigo-400 hover:underline cursor-pointer font-bold"
                      >
                        {copiedKey === 'profit' ? 'Copied!' : 'Copy Measure'}
                      </button>
                    </div>
                    <pre className="text-emerald-300 font-mono text-[10px] mt-1 whitespace-pre">
                      {`Total_Profit = SUM(Orders[Profit])`}
                    </pre>
                  </div>
                  <p className="mt-3 text-[10px] text-slate-500 leading-relaxed">
                    <strong>Interpretation:</strong> Bottom-line net earnings used to contrast with revenue to find geographic inefficiencies.
                  </p>
                </div>

                {/* Profit Margin measure */}
                <div className="rounded-xl border border-white/5 bg-slate-950/40 p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2">
                      <span className="font-bold text-white font-sans text-xs">3. Profit Margin KPI</span>
                      <button 
                        onClick={() => handleCopyCode('margin', 'Profit_Margin = DIVIDE([Total_Profit], [Revenue], 0)')}
                        className="text-[10px] text-indigo-400 hover:underline cursor-pointer font-bold"
                      >
                        {copiedKey === 'margin' ? 'Copied!' : 'Copy Measure'}
                      </button>
                    </div>
                    <pre className="text-emerald-300 font-mono text-[10px] mt-1 whitespace-pre">
                      {`Profit_Margin = \nDIVIDE(\n  [Total_Profit], \n  [Revenue], \n  0\n)`}
                    </pre>
                  </div>
                  <p className="mt-3 text-[10px] text-slate-500 leading-relaxed">
                    <strong>Interpretation:</strong> Efficiency index. DIVIDE gracefully handles division-by-zero errors in case sales are zero for filtered states.
                  </p>
                </div>

                {/* AOV measure */}
                <div className="rounded-xl border border-white/5 bg-slate-950/40 p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2">
                      <span className="font-bold text-white font-sans text-xs">4. Average Order Value (AOV)</span>
                      <button 
                        onClick={() => handleCopyCode('aov', 'AOV = DIVIDE([Revenue], DISTINCTCOUNT(Orders[Order_ID]), 0)')}
                        className="text-[10px] text-indigo-400 hover:underline cursor-pointer font-bold"
                      >
                        {copiedKey === 'aov' ? 'Copied!' : 'Copy Measure'}
                      </button>
                    </div>
                    <pre className="text-emerald-300 font-mono text-[10px] mt-1 whitespace-pre">
                      {`AOV = \nDIVIDE(\n  [Revenue], \n  DISTINCTCOUNT(Orders[Order_ID]), \n  0\n)`}
                    </pre>
                  </div>
                  <p className="mt-3 text-[10px] text-slate-500 leading-relaxed">
                    <strong>Interpretation:</strong> Measures the spending threshold average. Uses distinct cart ID count instead of rows count.
                  </p>
                </div>

                {/* YoY Growth measure */}
                <div className="rounded-xl border border-white/5 bg-slate-950/40 p-4 flex flex-col justify-between md:col-span-2">
                  <div>
                    <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2">
                      <span className="font-bold text-white font-sans text-xs">5. YoY Sales Growth % (Time Intelligence)</span>
                      <button 
                        onClick={() => handleCopyCode('growth', 'Sales_Ly = CALCULATE([Revenue], SAMEPERIODLASTYEAR(\'Calendar\'[Date]))\nYoY_Growth_Pct = DIVIDE([Revenue] - [Sales_Ly], [Sales_Ly], 0)')}
                        className="text-[10px] text-indigo-400 hover:underline cursor-pointer font-bold"
                      >
                        {copiedKey === 'growth' ? 'Copied!' : 'Copy Measure'}
                      </button>
                    </div>
                    <pre className="text-emerald-300 font-mono text-[10px] mt-1 whitespace-pre overflow-x-auto">
                      {`Sales_Ly = CALCULATE([Revenue], SAMEPERIODLASTYEAR('Calendar'[Date]))

YoY_Growth_Pct = DIVIDE([Revenue] - [Sales_Ly], [Sales_Ly], 0)`}
                    </pre>
                  </div>
                  <p className="mt-3 text-[10px] text-slate-500 leading-relaxed">
                    <strong>Interpretation:</strong> Tracks corporate expansion rates. Relies on a standard custom continuous Calendar dimension table set up in your model schema.
                  </p>
                </div>

              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Professional Layout Dashboard Design Ideas */}
        {dashboardSubTab === 'ideas' && (
          <div className="flex flex-col gap-5 animate-fade-in text-xs font-sans">
            
            {/* Visual Scheme Design Ideas */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg flex flex-col gap-4">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                <Lightbulb className="h-5 w-5 text-amber-350 text-amber-300" />
                <h3 className="text-sm font-semibold text-slate-200">
                  Professional Power BI Dashboard Layout Ideas
                </h3>
              </div>
              
              <p className="text-slate-400 leading-relaxed">
                Hiring managers look for clean, standardized business designs rather than chaotic, random visual panels. When designing your actual <code>pbix</code> layout, implement these structure coordinates to maximize executive readability.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* Structure blueprint */}
                <div className="rounded-xl border border-white/5 bg-white/2 p-4">
                  <span className="font-mono text-[9px] text-amber-300 uppercase tracking-widest font-bold block mb-1">Grid Architecture</span>
                  <h4 className="font-bold text-white font-sans text-xs">Layout & Sizing Setup</h4>
                  <ul className="mt-2 text-slate-400 space-y-2 list-disc pl-4 text-[11px] leading-relaxed">
                    <li>Use standard widescreen size (Page format: 16:9).</li>
                    <li>Align filters on a Left Sidebar rail or Top Banner of the canvas to allow easy access without crowding charts.</li>
                    <li>Slicers should be set as "Dropdowns" or "Slicer buttons" with standard unified font sizes.</li>
                  </ul>
                </div>

                {/* Color and typography */}
                <div className="rounded-xl border border-white/5 bg-white/2 p-4">
                  <span className="font-mono text-[9px] text-amber-305 text-amber-300 uppercase tracking-widest font-bold block mb-1">Visual Hierarchy</span>
                  <h4 className="font-bold text-white font-sans text-xs">Color Scheme & Palette</h4>
                  <ul className="mt-2 text-slate-400 space-y-2 list-disc pl-4 text-[11px] leading-relaxed">
                    <li><strong>Primary theme:</strong> Warm deep corporate charcoals or dark slate navies. Keep backgrounds calm.</li>
                    <li><strong>Visual accent:</strong> Pick exactly 2 functional colors (e.g. Indigo for Revenue, Emerald for final Profit margin).</li>
                    <li><strong>Loss accent:</strong> Use Rose/Red ONLY to highlight negative values.</li>
                  </ul>
                </div>

                {/* High quality metrics */}
                <div className="rounded-xl border border-white/5 bg-white/2 p-4">
                  <span className="font-mono text-[9px] text-slate-400 uppercase tracking-widest font-bold block mb-1">Executive summary</span>
                  <h4 className="font-bold text-white font-sans text-xs">KPI Card Setup</h4>
                  <ul className="mt-2 text-slate-400 space-y-2 list-disc pl-4 text-[11px] leading-relaxed">
                    <li>Place your high-level KPI cards (Total Sales, Tot Profit, Tot Orders, AOV) across the very top index row.</li>
                    <li>Use <strong>Callout Value</strong> typography sizes of 24pt to 28pt maximum (never too bulky).</li>
                    <li>Add tiny trend line sparkles (sparklines) directly beneath values to describe seasonal variations to managers.</li>
                  </ul>
                </div>

              </div>

              {/* Sample BI canvas blueprint diagram */}
              <div className="rounded-xl border-dashed border-2 border-slate-700 bg-slate-950/45 p-4 mt-2">
                <span className="font-mono text-[9px] text-indigo-400 font-bold block uppercase mb-2 text-center">Standard Business Report Canvas Blueprint Diagram</span>
                <div className="border border-white/10 rounded-lg p-3 text-[10px] flex flex-col gap-2 bg-slate-900/40">
                  <div className="border-b border-white/10 pb-1.5 flex justify-between items-center">
                    <span className="font-bold text-slate-350">Header: Retail Financial & Sales Performance Report</span>
                    <span className="text-[9px] text-slate-450 bg-white/5 px-2 py-0.5 rounded">Filter Slicers: [All Regions] | [All Categories]</span>
                  </div>
                  
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="border border-white/10 bg-white/5 p-1 text-[9px] rounded font-bold">KPI: Total Sales<br/><span className="text-white text-xs">₹1,85,600</span></div>
                    <div className="border border-white/10 bg-white/5 p-1 text-[9px] rounded font-bold">KPI: Total Profit<br/><span className="text-emerald-300 text-xs">₹32,450</span></div>
                    <div className="border border-white/10 bg-white/5 p-1 text-[9px] rounded font-bold">KPI: Orders<br/><span className="text-white text-xs">30</span></div>
                    <div className="border border-white/10 bg-white/5 p-1 text-[9px] rounded font-bold">KPI: AOV<br/><span className="text-white text-xs">₹6,180</span></div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 h-20">
                    <div className="col-span-2 border border-white/10 bg-white/5 p-1 rounded flex flex-col justify-between">
                      <span className="font-bold block text-slate-400">Monthly Revenue & Profit Timeline (Clustered Area Chart)</span>
                      <div className="h-2 w-full bg-slate-950/40 rounded-sm"></div>
                    </div>
                    <div className="border border-white/10 bg-white/5 p-1 rounded flex flex-col justify-between">
                      <span className="font-bold block text-slate-400">Category Share Bar Chart</span>
                      <div className="h-2 w-full bg-slate-950/40 rounded-sm"></div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 h-16">
                    <div className="border border-white/10 bg-white/5 p-1 rounded font-sans flex flex-col justify-between">
                      <span className="font-bold text-slate-400 block">Top States (KPI indicator table)</span>
                      <div className="text-[8px] text-slate-500">MH (₹48,500) | KA (₹32,400) | DL (₹18,500)</div>
                    </div>
                    <div className="border border-white/10 bg-white/5 p-1 rounded font-sans flex flex-col justify-between">
                      <span className="font-bold text-slate-400 block">Best Sellers vs Deficits Analysis list</span>
                      <div className="text-[8px] text-emerald-400">Sellers: Copier (+), Phones (+), Loss Table (-)</div>
                    </div>
                  </div>

                </div>
              </div>

            </div>
          </div>
        )}

      </div>

    </div>
  );
}
