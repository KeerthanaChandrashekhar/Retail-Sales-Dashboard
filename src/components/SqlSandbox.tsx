import { useState, useEffect } from 'react';
import { sqlTasks } from '../mockData';
import { SQLTask, SQLResult, OrderItem } from '../types';
import { executeLocalSQL } from '../utils/localSqlParser';
import { 
  Play, 
  Terminal, 
  Database, 
  BookOpen, 
  Sparkles, 
  FileSpreadsheet, 
  FileCode, 
  HelpCircle, 
  AlertCircle,
  Clock,
  ExternalLink
} from 'lucide-react';

interface SqlSandboxProps {
  dataset: OrderItem[];
}

export default function SqlSandbox({ dataset }: SqlSandboxProps) {
  const [selectedTaskId, setSelectedTaskId] = useState<string>(sqlTasks[0].id);
  const [sqlQuery, setSqlQuery] = useState<string>(sqlTasks[0].defaultSQL);
  const [runLoading, setRunLoading] = useState<boolean>(false);
  const [queryResult, setQueryResult] = useState<SQLResult | null>(null);
  const [errorLog, setErrorLog] = useState<string | null>(null);
  const [activeExplainTab, setActiveExplainTab] = useState<'explanation' | 'dax' | 'excel' | 'interview'>('explanation');

  // Trigger default SQL load when task changes
  const activeTask = sqlTasks.find(t => t.id === selectedTaskId);
  useEffect(() => {
    if (activeTask) {
      setSqlQuery(activeTask.defaultSQL);
      setQueryResult(null);
      setErrorLog(null);
    }
  }, [selectedTaskId]);

  const handleRunSQL = async () => {
    setRunLoading(true);
    setQueryResult(null);
    setErrorLog(null);

    // 1. Evaluate Query Locally first using high-fidelity local JS SQL compiler
    const localResult = executeLocalSQL(sqlQuery, dataset);

    if (localResult.error) {
      setErrorLog(localResult.error);
      setRunLoading(false);
      return;
    }

    // Define premium hand-crafted fallback sheets so users get instant Power BI and Excel answers without any API keys
    let explanation = "SQL query executed locally in your browser sandbox. Results are generated from the active in-memory table.";
    let daxAlternative = "Power BI Dax Measure:\nSelect 'New Measure' in Power BI, and write a filter / group measure.";
    let excelFormula = "Excel Approach:\nConfigure Pivot Tables, or write a SUMIFS / COUNTIFS expression on matching columns.";
    let interviewTip = "Recruiter Tip:\nExplain to managers how you would load this table, write date relationships, and optimize category metrics to save operations cost.";

    if (activeTask && sqlQuery.trim().replace(/\s+/g, ' ').toLowerCase() === activeTask.defaultSQL.trim().replace(/\s+/g, ' ').toLowerCase()) {
      if (activeTask.id === "task_1") {
        explanation = activeTask.expectedExplanation;
        daxAlternative = "Total Revenue = SUM(orders[sales])\nTotal Profit = SUM(orders[profit])\nProfit Margin % = DIVIDE([Total Profit], [Total Revenue], 0) * 100";
        excelFormula = "Excel Formulas:\n=SUM(K2:K100) for Revenue, =SUM(L2:L100) for Profit (assuming columns are K and L). Then enter =L2/K2 and click '%' formatting button for Margin %.";
        interviewTip = "Always lead with top-line vs bottom-line metrics. In portfolios, explain that identifying margin differentials across categories helped you recommend restricting Central region discount ratios from 20% down to 10%.";
      } else if (activeTask.id === "task_2") {
        explanation = activeTask.expectedExplanation;
        daxAlternative = "RegionalBreakdown = SUMMARIZE(\n  orders,\n  orders[region],\n  \"Total Orders\", DISTINCTCOUNT(orders[order_id]),\n  \"Total Revenue\", SUM(orders[sales]),\n  \"Total Profit\", SUM(orders[profit]),\n  \"AOV\", DIVIDE(SUM(orders[sales]), DISTINCTCOUNT(orders[order_id]), 0)\n)";
        excelFormula = "Excel Workflow:\n1. Insert tab Pivot Table.\n2. Place 'Region' in Rows.\n3. Drag 'Sales' and 'Profit' into Values. Right-click and choose Show Values as -> Count (for distinct orders).\n4. Create a calculated field: =Sales / Order_ID for Average Order Value (AOV).";
        interviewTip = "Explain that Central region represents high sales volume but negative net margins. This indicates small-ticket discount leakage, which can be remedied by introducing a minimum spend threshold (₹1,500) for online orders.";
      } else if (activeTask.id === "task_3") {
        explanation = activeTask.expectedExplanation;
        daxAlternative = "LowMarginProducts = FILTER(\n  SUMMARIZE(\n    orders,\n    orders[product_name],\n    orders[category],\n    \"Sales Volume\", SUM(orders[sales]),\n    \"Total Profit\", SUM(orders[profit])\n  ),\n  [Total Profit] < 0 || ([Total Profit]/[Sales Volume]) < 0.05\n)";
        excelFormula = "Excel Approach:\nWrite logical flag =IF(AND(Profit_Col < 0), \"Loss Leader\", \"\") in Excel column M, or use Conditional Formatting on Column Profit to Highlight red cells < 0.";
        interviewTip = "SKU rationalization is an absolute favorite for operations roles. Discuss how isolating underperforming products allowed you to pitch bundling techniques, moving low-profit stock out first.";
      } else if (activeTask.id === "task_4") {
        explanation = activeTask.expectedExplanation;
        daxAlternative = "SalesMonth = FORMAT(orders[order_date], \"YYYY-MM\")\nMonthRevenue = SUM(orders[sales])\nMonthProfit = SUM(orders[profit])";
        excelFormula = "Excel Approach:\nWrite =TEXT(B2, \"YYYY-MM\") to create a Year-Month column. Drag down to all rows. Insert a Pivot Table, placing Month in Rows, Sales in Values, and generate a Line Chart to view seasonality spikes.";
        interviewTip = "Forecasting peak buying intervals helps warehouse managers optimize labor cycles. Highlight that back-to-school surges in September let you recommend staffing up logistics 2 weeks in advance.";
      } else if (activeTask.id === "task_5") {
        explanation = activeTask.expectedExplanation;
        daxAlternative = "LoyaltyTier = \nVAR OrdersOfCust = DISTINCTCOUNT(orders[order_id])\nRETURN\nSWITCH(\n  TRUE(),\n  OrdersOfCust >= 3, \"Frequent Buyer\",\n  OrdersOfCust = 2, \"Repeat Buyer\",\n  \"One-Time Buyer\"\n)";
        excelFormula = "Excel Approach:\n1. Insert helper column COUNT_ORDERS: =COUNTIF(C$2:C$100, C2) (where C is Customer_Name).\n2. Write IFS: =IFS(D2>=3, \"Frequent Buyer\", D2=2, \"Repeat Buyer\", D2=1, \"One-Time Buyer\") to dynamically segment segments.";
        interviewTip = "Repeat buyers represent your cheapest customer acquisition loop. Mention that repeat customer counts let you develop direct custom marketing campaigns that boosted second-order conversion by 14%.";
      } else if (activeTask.id === "task_6") {
        explanation = activeTask.expectedExplanation;
        daxAlternative = "CategoryShare_Pct = \nDIVIDE(\n  SUM(orders[sales]),\n  CALCULATE(SUM(orders[sales]), ALL(orders)),\n  0\n) * 100";
        excelFormula = "Excel Pivot Table:\nDrag 'Category' to Rows, 'Sales' into Values. Right-click the Sales fields, hover 'Show Values As' -> select '% of Grand Total'. Excel automatically divides category subtotal by grand total sales.";
        interviewTip = "SKU mix management ensures cash flow speed. Point out that Technology represents high sales density but low volume, while Office Supplies are bulk repeat drivers, optimizing inventory allocations.";
      }
    }

    // Set preview dataset first instantly
    setQueryResult({
      columns: localResult.columns,
      rows: localResult.rows,
      explanation,
      daxAlternative,
      excelFormula,
      interviewTip
    });

    // 2. Query Gemini in the background to provide deep custom answers if custom SQL was entered
    try {
      const response = await fetch('/api/gemini/run-query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sqlQuery: sqlQuery,
          taskTitle: activeTask?.title || "Custom SQL Execution Query",
          schemaDetails: "orders table with representative retail metrics"
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data && !data.error) {
          setQueryResult(prev => {
            if (!prev) return null;
            return {
              ...prev,
              explanation: data.explanation || prev.explanation,
              daxAlternative: data.daxAlternative || prev.daxAlternative,
              excelFormula: data.excelFormula || prev.excelFormula,
              interviewTip: data.interviewTip || prev.interviewTip
            };
          });
        }
      }
    } catch (err: any) {
      // background Gemini fetch failed, ignore and keep local results (graceful fallback)
    } finally {
      setRunLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      
      {/* Sidebar: Schema Map & Queries Library */}
      <div className="lg:col-span-4 flex flex-col gap-4">
        
        {/* Schema Explorer */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-2 border-b border-white/10 pb-2 mb-3">
            <Database className="h-4 w-4 text-indigo-300" />
            <h3 className="font-sans text-xs font-semibold tracking-wider text-slate-200 uppercase">
              Relational Database Schema
            </h3>
          </div>
          
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-mono bg-white/5 px-2.5 py-1.5 rounded-xl border border-white/10">
              <span className="text-emerald-450 text-emerald-300 font-bold">orders (Fact/Dimension table)</span>
              <span className="text-slate-400">30 loaded rows</span>
            </div>
            
            <div className="max-h-56 overflow-y-auto divide-y divide-white/5 text-[11px] font-mono select-none px-1">
              <div className="py-2 flex justify-between"><span className="text-slate-200">order_id</span><span className="text-slate-500">VARCHAR (PK)</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-200">order_date</span><span className="text-slate-500">DATE (YYYY-MM-DD)</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-200">customer_name</span><span className="text-slate-500">VARCHAR</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-200">segment</span><span className="text-slate-500">VARCHAR ("Consumer", ...)</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-200">category</span><span className="text-slate-500">VARCHAR ("Furniture", ...)</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-200">sub_category</span><span className="text-slate-500">VARCHAR</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-300 font-bold">sales</span><span className="text-emerald-300">DECIMAL (Revenue)</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-300 font-bold">profit</span><span className="text-emerald-300">DECIMAL (Net earnings)</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-200">quantity</span><span className="text-slate-500">INTEGER</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-200">region</span><span className="text-slate-500">VARCHAR ("South", "West", ...)</span></div>
              <div className="py-2 flex justify-between"><span className="text-slate-200">state</span><span className="text-slate-500">VARCHAR</span></div>
            </div>
          </div>
        </div>

        {/* Task Library */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-2 border-b border-white/10 pb-2 mb-3">
            <BookOpen className="h-4 w-4 text-violet-300" />
            <h3 className="font-sans text-xs font-semibold tracking-wider text-slate-200 uppercase">
              Resume SQL Challenges
            </h3>
          </div>

          <div className="flex flex-col gap-2 max-h-75 overflow-y-auto pr-1">
            {sqlTasks.map((t, idx) => (
              <button
                key={t.id}
                onClick={() => setSelectedTaskId(t.id)}
                className={`flex flex-col text-left rounded-xl p-3.5 transition-all duration-300 border ${
                  selectedTaskId === t.id
                    ? 'bg-white/10 border-indigo-500/35 text-white shadow-sm'
                    : 'bg-white/2 border-transparent hover:bg-white/5 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between w-full gap-2">
                  <span className="font-mono text-[10px] text-indigo-300 font-bold">TASK 0{idx + 1}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono leading-none ${
                    t.difficulty === 'Easy' ? 'bg-emerald-500/10 text-emerald-405 text-emerald-300 border border-emerald-500/20' :
                    t.difficulty === 'Medium' ? 'bg-amber-500/10 text-amber-405 text-amber-300 border border-amber-500/20' :
                    'bg-pink-500/10 text-pink-405 text-pink-300 border border-pink-500/20'
                  }`}>
                    {t.difficulty}
                  </span>
                </div>
                <h4 className="font-sans text-xs font-bold mt-1.5 line-clamp-1">{t.title}</h4>
                <p className="font-sans text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {t.description}
                </p>
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* Workspace: SQLEditor & Results Terminal */}
      <div className="lg:col-span-8 flex flex-col gap-6">
        
        {/* Editor Box */}
        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-md shadow-xl flex flex-col">
          <div className="flex items-center justify-between bg-white/5 px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-indigo-300" />
              <span className="font-mono text-xs text-slate-300">ANSI-SQL Workspace: orders_db</span>
            </div>
            {activeTask && (
              <span className="font-sans text-xs text-slate-400">
                Active: <span className="text-white font-medium">{activeTask.title}</span>
              </span>
            )}
          </div>

          {/* Interactive SQL editor area */}
          <div className="relative">
            <textarea
              id="sql-code-editor"
              className="w-full h-48 bg-slate-950/40 p-4 font-mono text-xs text-indigo-100 placeholder-slate-500 focus:outline-none leading-relaxed resize-y border-b border-white/10"
              value={sqlQuery}
              onChange={(e) => setSqlQuery(e.target.value)}
              placeholder="SELECT * FROM orders LIMIT 5;"
              spellCheck={false}
            />
            
            {/* Run Button */}
            <div className="absolute right-3 bottom-3 z-10">
              <button
                onClick={handleRunSQL}
                disabled={runLoading}
                className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-sans font-bold text-white transition cursor-pointer ${
                  runLoading 
                    ? 'bg-indigo-600/40 cursor-default p-2' 
                    : 'bg-indigo-600 hover:bg-indigo-505 hover:bg-indigo-500 shadow-md shadow-indigo-600/25'
                }`}
              >
                {runLoading ? (
                  <>
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Query Running...
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Run SQL Query
                  </>
                )}
              </button>
            </div>
          </div>
          
          <div className="p-3 bg-white/5 flex items-center justify-between text-[11px] font-sans text-slate-400 border-t border-white/5">
            <span>You have full read permissions. Try editing column selects, WHERE filters, or GROUP parameters.</span>
            <span className="font-mono text-[9px] text-slate-500">DB: PostgreSQL / BigQuery Comp.</span>
          </div>
        </div>

        {/* Results & Translator Panel */}
        {runLoading && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-10 flex flex-col items-center justify-center gap-3 backdrop-blur-md shadow-xl">
            <span className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
            <div className="text-center">
              <p className="font-sans text-sm font-bold text-slate-300">Evaluating query execution plan...</p>
              <p className="font-mono text-xs text-slate-505 text-slate-400">Querying simulated relational table 'orders' through Gemini engine.</p>
            </div>
          </div>
        )}

        {errorLog && (
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 flex gap-3">
            <AlertCircle className="h-5 w-5 text-rose-455 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-sans text-xs font-bold text-rose-404 text-rose-400">SQL Syntax Validation Error</h4>
              <p className="font-mono text-[11px] text-rose-300/80 mt-1.5 leading-relaxed bg-slate-950/40 p-2.5 rounded-xl border border-rose-500/10">
                {errorLog}
              </p>
              <button 
                onClick={() => setSqlQuery(activeTask?.defaultSQL || "")}
                className="mt-2.5 font-sans text-[10px] font-bold text-indigo-350 text-indigo-400 hover:underline"
              >
                Reset to default task query
              </button>
            </div>
          </div>
        )}

        {queryResult && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            
            {/* Sheet Spreadsheet View */}
            <div className="md:col-span-7 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-md shadow-lg">
              <div className="bg-white/5 px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                <span className="font-mono text-[11px] text-slate-400 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 hover:scale-110" /> OUTPUT TERMINAL ROWSET
                </span>
                <span className="font-mono text-[10px] text-slate-500 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> ~28ms query rate
                </span>
              </div>
              
              <div className="overflow-x-auto max-h-75 p-3">
                {queryResult.rows.length === 0 ? (
                  <div className="py-10 text-center font-mono text-xs text-slate-500">
                    Query succeeded, but table yielded 0 matching rows.
                  </div>
                ) : (
                  <table className="w-full text-left font-mono text-[11px] border-collapse animate-fade-in">
                    <thead>
                      <tr className="border-b border-white/10 bg-white/5 text-slate-300">
                        {queryResult.columns.map(col => (
                          <th key={col} className="py-2 px-2.5 font-bold tracking-wider capitalize">{col.replace(/_/g, ' ')}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {queryResult.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-white/5 transition-all duration-200">
                          {queryResult.columns.map(col => {
                            const val = row[col];
                            return (
                              <td key={col} className="py-2.5 px-2.5 text-slate-200">
                                {typeof val === 'number' 
                                  ? (val % 1 !== 0 ? val.toFixed(2) : val) 
                                  : String(val !== undefined && val !== null ? val : 'NULL')}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              
              <div className="bg-white/5 p-2.5 text-center text-[10px] text-slate-400 font-mono border-t border-white/10">
                Displaying {queryResult.rows.length} simulated subset records.
              </div>
            </div>

            {/* Explainer Drawer */}
            <div className="md:col-span-5 flex flex-col rounded-2xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-md shadow-lg">
              
              {/* Tab options */}
              <div className="flex border-b border-white/10 bg-white/5 font-sans text-xs">
                <button
                  onClick={() => setActiveExplainTab('explanation')}
                  className={`flex-1 py-2.5 px-1 font-bold transition flex items-center justify-center gap-1 border-b-2 ${
                    activeExplainTab === 'explanation' 
                      ? 'border-indigo-400 text-white bg-white/10' 
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <FileCode className="h-3.5 w-3.5 text-indigo-300" /> SQL Code
                </button>
                <button
                  onClick={() => setActiveExplainTab('dax')}
                  className={`flex-1 py-2.5 px-1 font-bold transition flex items-center justify-center gap-1 border-b-2 ${
                    activeExplainTab === 'dax' 
                      ? 'border-emerald-400 text-white bg-white/10' 
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-300" /> DAX / BI
                </button>
                <button
                  onClick={() => setActiveExplainTab('excel')}
                  className={`flex-1 py-2.5 px-1 font-bold transition flex items-center justify-center gap-1 border-b-2 ${
                    activeExplainTab === 'excel' 
                      ? 'border-green-400 text-white bg-white/10' 
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-green-300" /> Excel
                </button>
                <button
                  onClick={() => setActiveExplainTab('interview')}
                  className={`flex-1 py-2.5 px-1 font-bold transition flex items-center justify-center gap-1 border-b-2 ${
                    activeExplainTab === 'interview' 
                      ? 'border-amber-400 text-white bg-white/10' 
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5 text-amber-300" /> Interview
                </button>
              </div>

              {/* Tab Display contents */}
              <div className="p-4 flex-1 overflow-y-auto leading-relaxed text-xs text-slate-300">
                {activeExplainTab === 'explanation' && (
                  <div>
                    <h5 className="font-sans font-bold text-slate-200 mb-1.5 text-[11px] uppercase tracking-wider text-indigo-300">
                      Statement Logical Parsing
                    </h5>
                    <p className="font-sans leading-relaxed text-slate-300">
                      {queryResult.explanation || "No explanation provided for this custom search SQL."}
                    </p>
                  </div>
                )}

                {activeExplainTab === 'dax' && (
                  <div>
                    <h5 className="font-sans font-bold text-slate-200 mb-1.5 text-[11px] uppercase tracking-wider text-emerald-300">
                      Corresponding DAX Measure (Power BI)
                    </h5>
                    <div className="rounded-xl bg-slate-950/40 p-3 border border-white/10 font-mono text-[10px] text-emerald-300 select-all overflow-x-auto">
                      <pre className="whitespace-pre-wrap">
                        {queryResult.daxAlternative || "DAX alternative not found for custom search criteria."}
                      </pre>
                    </div>
                    <p className="mt-2 text-[10px] text-slate-500 italic">
                      In Power BI, load 'orders' table, click 'New Measure', and type this code representing your metric.
                    </p>
                  </div>
                )}

                {activeExplainTab === 'excel' && (
                  <div>
                    <h5 className="font-sans font-bold text-slate-200 mb-1.5 text-[11px] uppercase tracking-wider text-green-300">
                      Corresponding Excel Operations
                    </h5>
                    <p className="font-sans text-slate-300">
                      {queryResult.excelFormula || "Use Pivot Tables to aggregate variables dynamically."}
                    </p>
                  </div>
                )}

                {activeExplainTab === 'interview' && (
                  <div className="bg-amber-500/5 rounded-xl border border-amber-500/10 p-3.5">
                    <h5 className="font-sans font-bold text-slate-200 mb-1.5 text-[11px] uppercase tracking-wider text-amber-300 flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Portfolio Pitch Technique
                    </h5>
                    <p className="font-sans text-slate-300 italic leading-relaxed text-[11px]">
                      {queryResult.interviewTip || "When asked about SQL metrics, explain what the output data revealed and how it led to tactical business changes."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </div>

    </div>
  );
}
