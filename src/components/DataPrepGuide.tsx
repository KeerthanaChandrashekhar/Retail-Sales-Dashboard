import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { 
  FileSpreadsheet, 
  Settings2, 
  MapPin, 
  CheckSquare, 
  AlertTriangle, 
  Compass, 
  Upload, 
  CheckCircle,
  FolderOpen,
  ExternalLink,
  RefreshCw,
  Trash2,
  Calendar,
  Sparkles,
  Play
} from 'lucide-react';
import { OrderItem } from '../types';

interface DataPrepGuideProps {
  dataset: OrderItem[];
  onUpdateDataset: (newRows: any[], fileName: string) => void;
  isCustomData: boolean;
  sourceFileName: string;
  onResetDataset: () => void;
}

export default function DataPrepGuide({ 
  dataset, 
  onUpdateDataset, 
  isCustomData, 
  sourceFileName, 
  onResetDataset 
}: DataPrepGuideProps) {
  const [uploadedFileName, setUploadedFileName] = useState<string>("");
  const [rawUploadedRows, setRawUploadedRows] = useState<any[] | null>(null);
  const [cleanedUploadedRows, setCleanedUploadedRows] = useState<any[] | null>(null);
  const [isCleaned, setIsCleaned] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [excelFormulaTab, setExcelFormulaTab] = useState<'xl_trim' | 'xl_date' | 'xl_cohort'>('xl_trim');
  const [dragActive, setDragActive] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // File parsing via XLSX library for excel spreadsheets & CSVs
  const parseExcelOrCSV = (file: File) => {
    setErrorMessage(null);
    const reader = new FileReader();
    
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonRows = XLSX.utils.sheet_to_json(sheet);

        if (jsonRows.length === 0) {
          setErrorMessage("The uploaded sheet is empty. Please select an Excel file containing retail data rows.");
          return;
        }

        setUploadedFileName(file.name);
        setRawUploadedRows(jsonRows);
        setCleanedUploadedRows(null);
        setIsCleaned(false);
      } catch (err: any) {
        setErrorMessage("Excel Parser Error: Could not parse sheets. Ensure the file format is standard xls, xlsx or csv. " + err.message);
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) parseExcelOrCSV(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file) parseExcelOrCSV(file);
  };

  // Run the selected Excel Formula on our raw uploaded grid preview dynamically
  const handleApplyFormula = () => {
    if (!rawUploadedRows) return;

    const transformed = rawUploadedRows.map(row => {
      const cloned = { ...row };

      if (excelFormulaTab === 'xl_trim') {
        // Evaluate PROPER(TRIM(...)) formula dynamically on ALL string/text values in the sheet row
        Object.keys(cloned).forEach(key => {
          const val = cloned[key];
          if (typeof val === 'string') {
            let s = val.trim().replace(/\s+/g, ' ');
            // PROPER case simulation (capitalizes each word)
            cloned[key] = s.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
          }
        });
      }

      if (excelFormulaTab === 'xl_date') {
        // Evaluate DATE Standardizer dynamically on any date/timestamp columns
        Object.keys(cloned).forEach(key => {
          const val = cloned[key];
          if (typeof val === 'string' || typeof val === 'number') {
            const dateStr = String(val).trim();
            // Handle MM/DD/YYYY, YYYY/MM/DD, etc.
            if (dateStr.includes('/')) {
              const p = dateStr.split('/');
              if (p.length === 3) {
                const year = p[2].length === 2 ? `20${p[2]}` : p[2];
                const month = p[0].padStart(2, '0');
                const day = p[1].padStart(2, '0');
                cloned[key] = `${year}-${month}-${day}`;
              }
            } else if (/^\d{8}$/.test(dateStr)) {
              // Convert YYYYMMDD
              cloned[key] = `${dateStr.substring(0,4)}-${dateStr.substring(4,6)}-${dateStr.substring(6,8)}`;
            }
          }
        });
      }

      if (excelFormulaTab === 'xl_cohort') {
        // Pre-Calculate TEXT(date_val, "YYYY-MM") on any detectable date columns
        Object.keys(cloned).forEach(key => {
          const val = cloned[key];
          if (typeof val === 'string' && (val.includes('-') || val.includes('/'))) {
            const cleanD = val.replace(/\//g, '-');
            if (cleanD.length >= 7 && /^\d{4}-\d{2}/.test(cleanD)) {
              cloned[key + '_month'] = cleanD.substring(0, 7);
            }
          }
        });
      }

      // Automatically clean currency symbols or grouping separators from numeric columns
      Object.keys(cloned).forEach(key => {
        const val = cloned[key];
        if (typeof val === 'string' && /^\s*[₹$€£]/i.test(val)) {
          const parsed = parseFloat(val.replace(/[^0-9.-]/g, ''));
          if (!isNaN(parsed)) {
            cloned[key] = parsed;
          }
        }
      });

      return cloned;
    });

    setCleanedUploadedRows(transformed);
    setIsCleaned(true);
  };

  const handlePushData = () => {
    const finalDataSet = cleanedUploadedRows || rawUploadedRows;
    if (finalDataSet && finalDataSet.length > 0) {
      onUpdateDataset(finalDataSet, uploadedFileName);
    }
  };

  const activePreviewSet = cleanedUploadedRows || rawUploadedRows || dataset.slice(0, 10);

  // Dynamically inspect column headers from raw dataset keys
  const dynamicColumns = React.useMemo(() => {
    if (activePreviewSet && activePreviewSet.length > 0) {
      const keys = new Set<string>();
      activePreviewSet.slice(0, 3).forEach(row => {
        if (row && typeof row === 'object') {
          Object.keys(row).forEach(k => {
            if (typeof row[k] !== 'object' && k !== 'id') {
              keys.add(k);
            }
          });
        }
      });
      const list = Array.from(keys);
      if (list.length > 0) {
        return list.slice(0, 8); // show first 8 variables beautifully
      }
    }
    return ['order_id', 'order_date', 'customer_name', 'sales', 'profit', 'region'];
  }, [activePreviewSet]);

  const formatCellValue = (val: any, colKey: string) => {
    if (val === null || val === undefined) return "NULL";
    if (typeof val === 'number') {
      const lower = colKey.toLowerCase();
      if (lower.includes('sales') || lower.includes('profit') || lower.includes('revenue') || lower.includes('yield')) {
        return `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      }
      return val.toLocaleString('en-IN');
    }
    return String(val);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      
      {/* LEFT: File Upload Box & Excel Interactive Playground */}
      <div className="lg:col-span-8 flex flex-col gap-6">
        
        {/* Dynamic Excel & CSV Connector */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-emerald-300" />
              <div>
                <h3 className="font-sans text-sm font-bold text-slate-100">
                  Spreadsheet Data Connector Hub
                </h3>
                <p className="text-[11px] text-slate-400">
                  Upload an Excel (.xlsx, .xls) or CSV dataset to query, run formulas, and visualize instantly.
                </p>
              </div>
            </div>

            {isCustomData && (
              <button 
                onClick={onResetDataset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 hover:border-white/20 bg-white/2 hover:bg-white/5 text-[11px] font-sans font-bold text-slate-350 hover:text-white transition duration-200"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                Reset Model Data
              </button>
            )}
          </div>

          {/* Drag & Drop uploader container */}
          <div 
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 text-center transition-all ${
              dragActive 
                ? 'border-emerald-400 bg-emerald-500/5' 
                : 'border-white/10 hover:border-white/20 bg-white/2'
            }`}
          >
            <input 
              ref={fileInputRef}
              type="file" 
              accept=".xlsx,.xls,.csv" 
              className="hidden" 
              onChange={handleFileChange}
            />

            <Upload className={`h-8 w-8 ${uploadedFileName ? 'text-emerald-300 animate-bounce' : 'text-slate-400'} mb-3`} />
            
            {uploadedFileName ? (
              <div className="space-y-1 select-none">
                <p className="font-sans text-xs font-bold text-slate-200">
                  Spreadsheet Loaded: <span className="text-emerald-300 font-mono text-[11px] underline bg-slate-950/40 px-2 py-1 rounded">{uploadedFileName}</span>
                </p>
                <p className="font-sans text-[10px] text-slate-400">
                  Parsed ({rawUploadedRows?.length || 0} rows found). Use the formula toolbox below to clean or inspect.
                </p>
              </div>
            ) : (
              <div className="space-y-1 select-none">
                <p className="font-sans text-xs font-bold text-slate-200">
                  Drag and drop your Excel / CSV file here, or{" "}
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="text-emerald-300 hover:underline font-bold"
                  >
                    browse files
                  </button>
                </p>
                <p className="font-sans text-[10px] text-slate-500">
                  Supports .xlsx, .xls, and .csv data spreadsheets (e.g. Kaggle stores, sales sheets)
                </p>
              </div>
            )}
          </div>

          {errorMessage && (
            <div className="p-3 rounded-lg border border-rose-500/20 bg-rose-500/5 text-rose-300 font-sans text-xs flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-450 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Excel Formula Playground */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg flex flex-col gap-4">
          <div className="flex items-center gap-1.5 border-b border-white/10 pb-3">
            <Settings2 className="h-5 w-5 text-indigo-300" />
            <div>
              <h3 className="font-sans text-sm font-bold text-slate-100">
                Excel Interactive Formula Sandbox
              </h3>
              <p className="text-[11px] text-slate-400">
                Test and execute Excel cleaning formulas directly on your data columns! Select a tool and execute on rows.
              </p>
            </div>
          </div>

          {/* Excel tabs */}
          <div className="flex border-b border-white/10 text-xs font-mono font-bold">
            <button 
              onClick={() => setExcelFormulaTab('xl_trim')}
              className={`flex-1 pb-2 border-b-2 text-center transition flex justify-center items-center gap-1.5 ${
                excelFormulaTab === 'xl_trim' ? 'border-green-400 text-white bg-green-500/5' : 'border-transparent text-slate-500 hover:text-slate-350'
              }`}
            >
              =PROPER(TRIM())
            </button>
            <button 
              onClick={() => setExcelFormulaTab('xl_date')}
              className={`flex-1 pb-2 border-b-2 text-center transition flex justify-center items-center gap-1.5 ${
                excelFormulaTab === 'xl_date' ? 'border-green-400 text-white bg-green-500/5' : 'border-transparent text-slate-500 hover:text-slate-350'
              }`}
            >
              =DATE_CONVERT()
            </button>
            <button 
              onClick={() => setExcelFormulaTab('xl_cohort')}
              className={`flex-1 pb-2 border-b-2 text-center transition flex justify-center items-center gap-1.5 ${
                excelFormulaTab === 'xl_cohort' ? 'border-green-400 text-white bg-green-500/5' : 'border-transparent text-slate-500 hover:text-slate-350'
              }`}
            >
              =TEXT(val, "YYYY-MM")
            </button>
          </div>

          {/* Tab Explanation Details */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-8 space-y-2 text-xs text-slate-350 font-sans">
              {excelFormulaTab === 'xl_trim' && (
                <div>
                  <h4 className="font-bold text-white mb-1">Standardize Text Case & Remove Whitespace Deficits</h4>
                  <p className="leading-relaxed text-[11px]">
                    Accidental double spaces or irregular capitalization can corrupt aggregation columns in SQL/Power BI. In Excel, write 
                    <code className="text-emerald-300 bg-slate-950/40 px-1.5 py-0.5 rounded font-mono ml-1 text-[10px] border border-white/5 font-bold">=PROPER(TRIM(A2))</code> to clean titles.
                  </p>
                  <p className="text-[10px] text-slate-405 text-slate-400 mt-1 italic">
                    Action: Trims trailing spaces and capitalizes start characters inside Category, Segment, and Customer Names.
                  </p>
                </div>
              )}

              {excelFormulaTab === 'xl_date' && (
                <div>
                  <h4 className="font-bold text-white mb-1">Chronological Formatting: Text-to-Date Extractor</h4>
                  <p className="leading-relaxed text-[11px]">
                    Irregular dates (such as MM/DD/YY, or compact 8-digit text YYYYMMDD) breaks timeline charts. This cleanser parses slash blocks or integers and outputs standard <code className="text-emerald-300 font-mono font-bold">YYYY-MM-DD</code> ISO strings.
                  </p>
                  <p className="text-[10px] text-slate-405 text-slate-400 mt-1 italic">
                    Action: Scans order_date values to re-index timelines.
                  </p>
                </div>
              )}

              {excelFormulaTab === 'xl_cohort' && (
                <div>
                  <h4 className="font-bold text-white mb-1">Sub-Monthly Slicing: Cohort Period Indexer</h4>
                  <p className="leading-relaxed text-[11px]">
                    To analyze historical buying retention cohorts, you need a high-level monthly block. This formula converts transactional dates into Year-Month slices using 
                    <code className="text-emerald-300 bg-slate-950/40 px-1.5 py-0.5 rounded font-mono ml-1 text-[10px] border border-white/5 font-bold">=TEXT(B2, "YYYY-MM")</code>.
                  </p>
                  <p className="text-[10px] text-slate-405 text-slate-400 mt-1 italic">
                    Action: Creates a calculated 'sales_month' dimension.
                  </p>
                </div>
              )}
            </div>

            <div className="md:col-span-4 flex flex-col gap-2 shrink-0">
              <button
                onClick={handleApplyFormula}
                disabled={!rawUploadedRows}
                className={`w-full flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl text-xs font-sans font-bold text-white transition cursor-pointer ${
                  rawUploadedRows 
                    ? 'bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-500/10' 
                    : 'bg-indigo-650/40 opacity-40 cursor-default'
                }`}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Run Formula on Grid
              </button>
              
              {!rawUploadedRows && (
                <span className="text-[9px] font-mono text-center text-slate-500 block">
                  *Upload an Excel spreadsheet first
                </span>
              )}
            </div>
          </div>

          {/* Real-time live Excel Cell Grid Preview */}
          <div className="mt-2 flex flex-col gap-1.5 border border-white/10 rounded-xl overflow-hidden bg-slate-950/45">
            <div className="bg-white/5 px-4 py-2 border-b border-white/5 flex items-center justify-between font-mono text-[10px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                EXCEL SPREADSHEET CELL GRID: {uploadedFileName ? "LIVE PREVIEW" : "DEMO SAMPLE PREVIEW"}
              </span>
              <span>Showing first 10 rows</span>
            </div>

            <div className="overflow-x-auto p-2">
              <table className="w-full text-left font-mono text-[10px] border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 bg-white/2">
                    <th className="py-1 px-2 border-r border-white/5 font-bold text-slate-500 bg-white/5 select-none text-center w-8">#</th>
                    {dynamicColumns.map((col, cIdx) => (
                      <th key={col} className="py-1.5 px-3 border-r border-white/10 font-bold text-slate-300 bg-white/5">
                        {String.fromCharCode(65 + cIdx)} ({col})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {activePreviewSet.slice(0, 10).map((row: any, idx: number) => {
                    return (
                      <tr 
                        key={idx} 
                        className={`hover:bg-white/5 transition duration-150 ${
                          isCleaned ? "bg-emerald-500/5 border-emerald-500/10" : ""
                        }`}
                      >
                        <td className="py-1 px-2 border-r border-white/5 bg-white/5 text-slate-500 text-center select-none font-bold">{idx + 2}</td>
                        {dynamicColumns.map((col) => {
                          const val = row[col];
                          const isSpecialCleaned = isCleaned && (excelFormulaTab === 'xl_trim' || excelFormulaTab === 'xl_date');
                          return (
                            <td 
                              key={col} 
                              className={`py-1.5 px-3 border-r border-white/10 text-slate-200 ${
                                isSpecialCleaned ? 'text-emerald-300 font-medium' : ''
                              }`}
                            >
                              {formatCellValue(val, col)}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Action Button: Inject cleaned rows into model */}
          {(rawUploadedRows || isCleaned) && (
            <div className="flex flex-col md:flex-row gap-3 items-center justify-between bg-white/5 p-4 rounded-xl border border-white/10 mt-2">
              <div className="text-xs font-sans text-slate-300 space-y-0.5">
                <span className="font-bold text-white block">Ready for analysis!</span>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Inject this cleaned dataset into the active engine. It will immediately populate the SQL ANSI Sandbox and Power BI report visuals!
                </p>
                {uploadedFileName && !isCleaned && (
                  <p className="text-[10px] text-amber-300 italic">
                    💡 Tip: Try running the `=PROPER(TRIM())` formula first to preview cleaning!
                  </p>
                )}
              </div>

              <button
                onClick={handlePushData}
                className="w-full md:w-auto shrink-0 flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-505 hover:bg-indigo-500 text-white font-sans text-xs font-bold px-5 py-2.5 rounded-xl shadow-lg transition duration-200 cursor-pointer"
              >
                <CheckSquare className="h-4 w-4" />
                Inject Data into SQL & Power BI Canvas
              </button>
            </div>
          )}

        </div>

      </div>

      {/* RIGHT: High-speed guide & Recommended Registries */}
      <div className="lg:col-span-4 flex flex-col gap-6">
        
        {/* Recommended Datasets & Source links */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <Compass className="h-5 w-5 text-indigo-300" />
            <h3 className="font-sans text-xs font-bold tracking-wider text-slate-200 uppercase">
              Recommended Excel Datasets
            </h3>
          </div>
          
          <div className="flex flex-col gap-3 text-xs font-sans">
            
            <div className="rounded-xl bg-white/5 p-4 border border-indigo-505 border-indigo-500/10">
              <span className="font-mono text-[9px] text-indigo-350 text-indigo-300 font-bold block uppercase">DEFAULT SOURCE (Recommended)</span>
              <h4 className="font-bold text-white mt-1">Indian Superstore Retail Sales</h4>
              <p className="text-slate-400 mt-1 lines-clamp-2 leading-relaxed text-[11px]">
                Features Indian state geographies (Maharashtra, Uttar Pradesh, Tamil Nadu, etc.), category lines (Furniture, Office Supplies, Technology), and local segments. Outstanding for demonstrating Indian market sales distributions.
              </p>
              <div className="mt-3 flex items-center justify-between">
                <a 
                  href="https://www.kaggle.com/datasets/rohitsahoo/sales-forecasting" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-indigo-305 text-indigo-300 hover:text-indigo-200 transition"
                >
                  Visit Dataset <ExternalLink className="h-3 w-3" />
                </a>
                <span className="font-mono text-[9px] text-slate-500 font-medium">~10k rows</span>
              </div>
            </div>

            <div className="rounded-xl bg-white/5 p-4 border border-violet-500/10">
              <span className="font-mono text-[9px] text-violet-300 font-bold block uppercase">Option 2: Groceries Delivery</span>
              <h4 className="font-bold text-white mt-1">Blinkit / Instamart Sales</h4>
              <p className="text-slate-400 mt-1 lines-clamp-2 leading-relaxed text-[11px]">
                Features quick commerce items (Groceries, Dairy), outlet dimensions, and delivery parameters. Superb for logistical SKU mix structures.
              </p>
              <div className="mt-3 flex items-center justify-between">
                <a 
                  href="https://www.kaggle.com/search?q=blinkit+grocery" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-violet-300 hover:text-violet-200 transition"
                >
                  Search on Kaggle <ExternalLink className="h-3 w-3" />
                </a>
                <span className="font-mono text-[9px] text-slate-500 font-medium">~8k rows</span>
              </div>
            </div>

          </div>
        </div>

        {/* Guided Project Pipeline Checklist */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md shadow-lg flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <CheckSquare className="h-4 w-4 text-emerald-300" />
            <h3 className="font-sans text-xs font-bold tracking-wider text-slate-200 uppercase">
              How Excel feeds your BI Skills
            </h3>
          </div>

          <div className="space-y-4 font-sans text-[11px] leading-relaxed text-slate-450 text-slate-400">
            <div className="flex gap-3">
              <div className="font-mono text-emerald-300 font-bold bg-emerald-500/10 h-5 w-5 rounded-full shrink-0 flex items-center justify-center">1</div>
              <div>
                <dt className="font-bold text-slate-200">Stage 1: Acquire Raw Spreadsheets</dt>
                <dd className="mt-1">Download standard sales registers in `.csv` or `.xlsx` format. Public Kaggle directories represent perfect business records.</dd>
              </div>
            </div>

            <div className="flex gap-3">
              <div className="font-mono text-emerald-300 font-bold bg-emerald-500/10 h-5 w-5 rounded-full shrink-0 flex items-center justify-center">2</div>
              <div>
                <dt className="font-bold text-slate-200">Stage 2: Excel Cleaning Operations</dt>
                <dd className="mt-1">Apply TRIM, PROPER, and text date-converts in your sheet to remove double-spaces and unify regional cells chronologically.</dd>
              </div>
            </div>

            <div className="flex gap-3">
              <div className="font-mono text-emerald-300 font-bold bg-emerald-500/10 h-5 w-5 rounded-full shrink-0 flex items-center justify-center">3</div>
              <div>
                <dt className="font-bold text-slate-200">Stage 3: Load to Power BI</dt>
                <dd className="mt-1">In Power BI, load your cleaned excel spreadsheet facts to create the visuals, charts, slices, and calculate custom metrics using DAX measures.</dd>
              </div>
            </div>

            <div className="flex gap-3">
              <div className="font-mono text-emerald-300 font-bold bg-emerald-500/10 h-5 w-5 rounded-full shrink-0 flex items-center justify-center">4</div>
              <div>
                <dt className="font-bold text-slate-200">Stage 4: Program Validation on SQL</dt>
                <dd className="mt-1">Load the matching CSV into local SQL schemas to run query checks (sums on sales, averages on quantities) and confirm decimal-perfect parity.</dd>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
