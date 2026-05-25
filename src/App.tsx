import { useState } from 'react';
import Header from './components/Header';
import DashboardSimulator from './components/DashboardSimulator';
import SqlSandbox from './components/SqlSandbox';
import DataPrepGuide from './components/DataPrepGuide';
import { mockOrders } from './mockData';
import { OrderItem } from './types';
import { 
  BarChart3, 
  Terminal, 
  FileSpreadsheet, 
  Award,
  RefreshCw,
  FileCode
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'sql' | 'prep'>('dashboard');
  const [dataset, setDataset] = useState<OrderItem[]>(mockOrders);
  const [isCustomData, setIsCustomData] = useState<boolean>(false);
  const [sourceFileName, setSourceFileName] = useState<string>("Indian Superstore Retail Sales Demo");

  const handleUpdateDataset = (newRows: any[], fileName: string) => {
    // Highly flexible helper to resolve fields case-insensitively with formatting support
    const getField = (obj: any, keys: string[], fallback: any) => {
      const objKeys = Object.keys(obj);
      for (const k of keys) {
        const normalizedK = k.toLowerCase().replace(/[\s_-]/g, "");
        const foundKey = objKeys.find(ok => ok.toLowerCase().replace(/[\s_-]/g, "") === normalizedK);
        if (foundKey !== undefined && obj[foundKey] !== undefined && obj[foundKey] !== null) {
          return obj[foundKey];
        }
      }
      return fallback;
    };

    const getFloat = (obj: any, keys: string[], fallback: number) => {
      const val = getField(obj, keys, null);
      if (val === null || val === undefined) return fallback;
      if (typeof val === 'number') return val;
      const parsed = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
      return isNaN(parsed) ? fallback : parsed;
    };

    const getInt = (obj: any, keys: string[], fallback: number) => {
      const val = getField(obj, keys, null);
      if (val === null || val === undefined) return fallback;
      if (typeof val === 'number') return Math.round(val);
      const parsed = parseInt(String(val).replace(/[^0-9-]/g, ''), 10);
      return isNaN(parsed) ? fallback : parsed;
    };

    // Standardize incoming data rows while preserving all original columns fully
    const mappedRows: OrderItem[] = newRows.map((r, i) => {
      const orderIdVal = getField(r, ["order_id", "order id", "orderid", "batch_id", "batch id", "batchid", "id", "id_order", "idorder"], null);
      const categoryVal = getField(r, ["category", "product_category", "product category", "defect_type", "defect type", "type", "class"], "General");
      const subCategoryVal = getField(r, ["sub_category", "sub-category", "sub category", "subcategory", "product_sub_category"], "General");
      const regionVal = getField(r, ["region", "geographic_region", "zone", "sales_region", "area"], "Global");
      const stateVal = getField(r, ["state", "province", "city", "location", "territory"], "Maharashtra");
      const segmentVal = getField(r, ["segment", "customer_segment", "customer segment", "segmentation", "group", "class"], "Consumer");

      return {
        ...r,
        order_id: orderIdVal ? String(orderIdVal) : `ORD-${2026}-${i + 1000}`,
        order_date: String(getField(r, ["order_date", "order date", "orderdate", "date", "timestamp", "dateTime", "datetime", "created_at"], "2026-05-01")),
        customer_id: String(getField(r, ["customer_id", "customer id", "customerid", "customer_code", "client_id", "clientId", "clientid"], `CUST-${i + 1}`)),
        customer_name: String(getField(r, ["customer_name", "customer name", "customername", "client_name", "client name", "clientname", "operator", "buyer_name"], "Default Asset")),
        segment: segmentVal as any,
        product_id: String(getField(r, ["product_id", "product id", "productid", "item_id", "item id", "itemid", "sku", "product_code"], `PROD-${i + 1}`)),
        product_name: String(getField(r, ["product_name", "product name", "productname", "product", "item_name", "item name", "itemname", "sku_description", "description"], "Manufacturing SKU")),
        category: String(categoryVal),
        sub_category: String(subCategoryVal),
        sales: getFloat(r, ["sales", "sales_volume", "yield", "revenue", "amount", "turnover", "total_sales", "sale_amount", "sale"], 0),
        profit: getFloat(r, ["profit", "net_profit", "net profit", "netProfit", "defect_count", "defects", "margin_value", "income", "profit_loss", "profit_amount"], 0),
        quantity: getInt(r, ["quantity", "qty", "quantity_ordered", "quantity ordered", "count", "num_items"], 1),
        discount: getFloat(r, ["discount", "discount_value", "discount rate", "discountPercentage", "disc"], 0),
        region: String(regionVal),
        state: String(stateVal),
      };
    });

    setDataset(mappedRows);
    setIsCustomData(true);
    setSourceFileName(fileName);
    setActiveTab('dashboard'); // auto navigate to dashboard to see results!
  };

  const handleResetDataset = () => {
    setDataset(mockOrders);
    setIsCustomData(false);
    setSourceFileName("Indian Superstore Retail Sales Demo");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased relative overflow-hidden">
      {/* Dynamic backdrop glow bubbles to reflect light through the frosted glass layers */}
      <div className="absolute top-1/10 left-1/4 w-[45rem] h-[45rem] bg-indigo-600/10 blur-[130px] rounded-full pointer-events-none -z-10" />
      <div className="absolute top-1/2 right-1/10 w-[35rem] h-[35rem] bg-violet-600/10 blur-[120px] rounded-[100px] pointer-events-none -z-10" />
      <div className="absolute bottom-1/10 left-1/10 w-[25rem] h-[25rem] bg-emerald-600/5 blur-[100px] rounded-full pointer-events-none -z-10" />

      {/* Universal header visual */}
      <Header />

      {/* Primary Workspace shell container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-8 relative z-10">
        
        {/* Navigation Tabs - styled like a real BI analytic deck */}
        <div id="navigation-tabs" className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
          
          <div className="flex flex-wrap gap-1.5 bg-white/5 backdrop-blur-md border border-white/10 p-1.5 rounded-2xl shadow-xl">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all duration-300 select-none cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-white/15 border border-white/20 text-indigo-300 shadow-[0_0_15px_rgba(255,255,255,0.08)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              Power BI Dashboard Simulator
            </button>

            <button
              onClick={() => setActiveTab('sql')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all duration-300 select-none cursor-pointer ${
                activeTab === 'sql'
                  ? 'bg-white/15 border border-white/20 text-indigo-300 shadow-[0_0_15px_rgba(255,255,255,0.08)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Terminal className="h-4 w-4" />
              Interactive SQL Sandbox
            </button>

            <button
              onClick={() => setActiveTab('prep')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all duration-300 select-none cursor-pointer ${
                activeTab === 'prep'
                  ? 'bg-white/15 border border-white/20 text-indigo-300 shadow-[0_0_15px_rgba(255,255,255,0.08)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Data Prep & Excel Hub
            </button>
          </div>

          <div className="flex items-center gap-3">
            {isCustomData && (
              <span className="text-[10px] font-mono px-3 py-1.5 rounded-xl bg-indigo-505 bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
                Active Model Data: {sourceFileName}
              </span>
            )}
            <div className="flex items-center gap-2 text-xs font-mono text-indigo-300 bg-white/5 backdrop-blur-md border border-white/10 px-4 py-2 rounded-2xl self-start md:self-auto">
              <Award className="h-4 w-4 text-amber-400 shrink-0" />
              <span>Retail Analytics Project Mode</span>
            </div>
          </div>

        </div>

        {/* Dynamic views loader */}
        <section id="workspace-viewport" className="min-h-125">
          {activeTab === 'dashboard' && <DashboardSimulator dataset={dataset} />}
          {activeTab === 'sql' && <SqlSandbox dataset={dataset} />}
          {activeTab === 'prep' && (
            <DataPrepGuide 
              dataset={dataset} 
              onUpdateDataset={handleUpdateDataset} 
              isCustomData={isCustomData} 
              sourceFileName={sourceFileName}
              onResetDataset={handleResetDataset}
            />
          )}
        </section>

      </main>

      {/* Elegant foot markers */}
      <footer className="border-t border-white/10 bg-white/5 backdrop-blur-xl px-6 py-6 mt-16 text-center z-10">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400 font-mono">
          <p>© 2026 Retail Performance Analytics Project Builder • Google AI Studio Build Environment.</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center whitespace-nowrap"><Award className="h-3.5 w-3.5 text-amber-400" /> Professional Portfolio standard</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
