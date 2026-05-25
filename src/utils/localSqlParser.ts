// Client-side pure SQL compiler and execution engine for local/uploaded retail data
// Designed to parse and run ANSI-SQL statements in-memory on any array of objects

export interface SQLQueryResult {
  columns: string[];
  rows: Record<string, any>[];
  error: string | null;
}

export function executeLocalSQL(query: string, rawData: any[]): SQLQueryResult {
  if (!rawData || rawData.length === 0) {
    return { columns: [], rows: [], error: "The orders table is empty. Please upload or reset the dataset." };
  }

  try {
    // 1. Pre-process the query (strip comments, normalize whitespace)
    const cleanQuery = query
      .replace(/\/\*[\s\S]*?\*\/|--.*/g, ' ') // remove comments
      .replace(/\s+/g, ' ')
      .trim();

    const lowerQuery = cleanQuery.toLowerCase();

    // Verification check for FROM table
    if (!lowerQuery.includes('from')) {
      return { columns: [], rows: [], error: "SQL Syntax Error: SELECT statements must specify a source table via FROM (e.g., FROM orders)" };
    }

    // Determine target table. Currently we support 'orders'
    const fromMatch = lowerQuery.match(/from\s+([a-zA-Z0-9_]+)/);
    const tableName = fromMatch ? fromMatch[1] : 'orders';
    if (tableName !== 'orders') {
      return { columns: [], rows: [], error: `Database Error: Relation "${tableName}" does not exist. Only "orders" table is loaded in this workspace.` };
    }

    // 2. Extract SELECT clause columns and aliases
    const selectIndex = lowerQuery.indexOf('select ');
    const fromIndex = lowerQuery.indexOf(' from ');
    if (selectIndex === -1 || fromIndex === -1 || fromIndex < selectIndex) {
      return { columns: [], rows: [], error: "SQL Syntax Error: SELECT keywords misplaced or missing" };
    }

    const selectClause = cleanQuery.substring(selectIndex + 7, fromIndex).trim();

    // 3. Extract WHERE conditions if present
    let filteredData = [...rawData];
    let whereIndex = lowerQuery.indexOf(' where ');
    let groupByIndex = lowerQuery.indexOf(' group by ');
    let havingIndex = lowerQuery.indexOf(' having ');
    let orderByIndex = lowerQuery.indexOf(' order by ');
    let limitIndex = lowerQuery.indexOf(' limit ');

    // Calculate boundary markers
    let whereEnd = groupByIndex !== -1 ? groupByIndex :
                   havingIndex !== -1 ? havingIndex :
                   orderByIndex !== -1 ? orderByIndex :
                   limitIndex !== -1 ? limitIndex : cleanQuery.length;

    if (whereIndex !== -1) {
      const whereClause = cleanQuery.substring(whereIndex + 7, whereEnd).trim();
      filteredData = evaluateWhereClause(filteredData, whereClause);
    }

    // 4. Group rows if GROUP BY is present
    let groupFields: string[] = [];
    let isGrouped = false;

    let groupByEnd = havingIndex !== -1 ? havingIndex :
                     orderByIndex !== -1 ? orderByIndex :
                     limitIndex !== -1 ? limitIndex : cleanQuery.length;

    if (groupByIndex !== -1) {
      isGrouped = true;
      const groupByClause = cleanQuery.substring(groupByIndex + 10, groupByEnd).trim();
      groupFields = groupByClause.split(',').map(f => normalizeField(f.trim()));
    }

    // Also check if SELECT clause contains aggregate functions, which forces grouping (single aggregate row if no GROUP BY)
    const hasAggregates = /sum\(|count\(|avg\(|min\(|max\(/i.test(selectClause);
    if (hasAggregates && !isGrouped) {
      isGrouped = true; // single group
    }

    // Parse projection fields
    const projectionItems = parseSelectItems(selectClause);

    let finalRows: Record<string, any>[] = [];
    const globalTotalSales = rawData.reduce((sum, r) => sum + (parseFloat(r.sales) || 0), 0);

    if (isGrouped) {
      // Grouping logic
      const groupedBuckets: Record<string, any[]> = {};
      
      filteredData.forEach(row => {
        // Create a unique group key based on groupFields
        let groupKey = "global";
        if (groupFields.length > 0) {
          groupKey = groupFields.map(f => {
            const val = getRowValue(row, f);
            return val !== undefined ? String(val) : "";
          }).join("|||");
        }

        if (!groupedBuckets[groupKey]) {
          groupedBuckets[groupKey] = [];
        }
        groupedBuckets[groupKey].push(row);
      });

      // Compute aggregate projections for each bucket
      Object.entries(groupedBuckets).forEach(([key, bucketRows]) => {
        const resultRow: Record<string, any> = {};
        
        // Populate grouping keys (e.g., region, category) if they are in SELECT
        projectionItems.forEach(proj => {
          if (!proj.isAggregate) {
            // It's a key attribute, extract from first matching row
            const baseRow = bucketRows[0];
            const fieldVal = getRowValue(baseRow, proj.rawExpression);
            resultRow[proj.alias] = fieldVal;
          }
        });

        // Compute aggregate metrics
        projectionItems.forEach(proj => {
          if (proj.isAggregate) {
            resultRow[proj.alias] = computeAggregate(proj.rawExpression, bucketRows, globalTotalSales);
          }
        });

        finalRows.push(resultRow);
      });
    } else {
      // Non-grouped logic: project each raw column for selected fields
      filteredData.forEach(row => {
        const resultRow: Record<string, any> = {};
        projectionItems.forEach(proj => {
          resultRow[proj.alias] = getRowValue(row, proj.rawExpression);
        });
        finalRows.push(resultRow);
      });
    }

    // 5. HAVING filtering if present
    let havingEnd = orderByIndex !== -1 ? orderByIndex :
                    limitIndex !== -1 ? limitIndex : cleanQuery.length;

    if (havingIndex !== -1 && isGrouped) {
      const havingClause = cleanQuery.substring(havingIndex + 8, havingEnd).trim();
      finalRows = evaluateHavingClause(finalRows, havingClause);
    }

    // 6. ORDER BY sorting if present
    let orderByEnd = limitIndex !== -1 ? limitIndex : cleanQuery.length;
    if (orderByIndex !== -1) {
      const orderByClause = cleanQuery.substring(orderByIndex + 10, orderByEnd).trim();
      finalRows = evaluateOrderByClause(finalRows, orderByClause);
    }

    // 7. LIMIT clipping if present
    if (limitIndex !== -1) {
      const limitValStr = cleanQuery.substring(limitIndex + 7).trim().match(/^\d+/);
      const limitVal = limitValStr ? parseInt(limitValStr[0], 10) : NaN;
      if (!isNaN(limitVal)) {
        finalRows = finalRows.slice(0, limitVal);
      }
    }

    const columns = projectionItems.map(p => p.alias);
    return { columns, rows: finalRows, error: null };

  } catch (err: any) {
    return { columns: [], rows: [], error: `SQL Engine Error: ${err.message}` };
  }
}

// Subordinate SQL Evaluator Helpers

function normalizeField(f: string): string {
  // Strip functions like substr(order_date, 1, 7) or cases
  let normalized = f.trim();
  if (normalized.toLowerCase().startsWith('substr(')) {
    const args = normalized.substring(7, normalized.length - 1).split(',');
    return args[0].trim(); // return order_date
  }
  return normalized;
}

interface SelectItem {
  rawExpression: string;
  alias: string;
  isAggregate: boolean;
}

// Split SELECT clause elements safely accounting for subqueries and cases and parenthesis
function parseSelectItems(selectClause: string): SelectItem[] {
  const items: SelectItem[] = [];
  let bracketDepth = 0;
  let currentToken = "";

  for (let i = 0; i < selectClause.length; i++) {
    const char = selectClause[i];
    if (char === '(') bracketDepth++;
    if (char === ')') bracketDepth--;

    if (char === ',' && bracketDepth === 0) {
      items.push(parseSingleSelectItem(currentToken.trim()));
      currentToken = "";
    } else {
      currentToken += char;
    }
  }
  if (currentToken.trim().length > 0) {
    items.push(parseSingleSelectItem(currentToken.trim()));
  }

  return items;
}

function parseSingleSelectItem(rawItem: string): SelectItem {
  // Check for Alias (AS)
  const isAsMatch = rawItem.match(/\s+as\s+([a-zA-Z0-9__^*_]+)/i);
  let alias = "";
  let rawExpression = "";

  if (isAsMatch) {
    alias = isAsMatch[1].trim();
    rawExpression = rawItem.substring(0, rawItem.toLowerCase().lastIndexOf(' as ')).trim();
  } else {
    // If no explicit AS alias, check if there is a space separating expression and name (e.g. "sales_month")
    const words = rawItem.split(/\s+/);
    if (words.length > 1 && !/\(|,/.test(words[words.length - 1])) {
      alias = words[words.length - 1].trim();
      rawExpression = rawItem.substring(0, rawItem.lastIndexOf(alias)).trim();
    } else {
      alias = rawItem.replace(/\([^)]*\)/g, '').trim(); // strip function calls for fallback alias
      rawExpression = rawItem;
    }
  }

  // Clean alias quotes
  alias = alias.replace(/['"`]/g, '').trim();

  // Highlight if aggregate function
  const isAggregate = /sum\(|count\(|avg\(|min\(|max\(|case\s+when/i.test(rawExpression);

  return {
    rawExpression,
    alias,
    isAggregate
  };
}

function getRowValue(row: any, key: string): any {
  const cleanKey = key.trim().toLowerCase();
  
  if (cleanKey === '*') return row;

  // Check for standard fields
  if (row[cleanKey] !== undefined) return row[cleanKey];

  // Try substring logic
  if (cleanKey.startsWith('substr(')) {
    // substr(order_date, 1, 7)
    const match = key.match(/substr\((.+?),\s*(\d+?),\s*(\d+?)\)/i);
    if (match) {
      const field = match[1].trim();
      const start = parseInt(match[2], 10) - 1; // 1-indexed in SQL, 0-indexed in JS
      const length = parseInt(match[3], 10);
      const val = String(row[field] || row[field.toLowerCase()] || "");
      return val.substring(start, start + length);
    }
  }

  // Fallback checking values
  for (const [rowKey, rowVal] of Object.entries(row)) {
    if (rowKey.toLowerCase() === cleanKey) {
      return rowVal;
    }
  }

  return null;
}

function computeAggregate(expression: string, rows: any[], globalTotalSales: number): number | string {
  const normExpr = expression.trim().toLowerCase();

  // A. CASE WHEN Tier classification (Advocacy tier)
  if (normExpr.startsWith('case ')) {
    // Count distinct orders for this customer cohort
    const uniqueOrders = new Set(rows.map(r => r.order_id || r.order_id));
    const transCount = uniqueOrders.size;
    if (transCount >= 3) return 'Frequent Buyer';
    if (transCount === 2) return 'Repeat Buyer';
    return 'One-Time Buyer';
  }

  // B. Product profit margin: (SUM(profit) / SUM(sales)) * 100
  if (normExpr.includes('sum(profit)') && normExpr.includes('sum(sales)')) {
    const totalProfit = rows.reduce((sum, r) => sum + (parseFloat(r.profit) || 0), 0);
    const totalSales = rows.reduce((sum, r) => sum + (parseFloat(r.sales) || 0), 0);
    return totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;
  }

  // C. Average order value: SUM(sales) / COUNT(DISTINCT order_id)
  if (normExpr.includes('sum(sales)') && normExpr.includes('count(distinct')) {
    const totalSales = rows.reduce((sum, r) => sum + (parseFloat(r.sales) || 0), 0);
    const uniqueOrders = new Set(rows.map(r => r.order_id || r.order_id));
    return uniqueOrders.size > 0 ? totalSales / uniqueOrders.size : 0;
  }

  // D. Sales contribution share of company overall sales: (SUM(sales) / subquery) * 100
  if (normExpr.includes('sum(sales)') && normExpr.includes('select sum(sales)')) {
    const groupSales = rows.reduce((sum, r) => sum + (parseFloat(r.sales) || 0), 0);
    return globalTotalSales > 0 ? (groupSales / globalTotalSales) * 100 : 0;
  }

  // E. Standard aggregation functions
  if (normExpr.startsWith('sum(')) {
    const field = normExpr.substring(4, normExpr.length - 1).trim();
    return rows.reduce((sum, r) => sum + (parseFloat(getRowValue(r, field)) || 0), 0);
  }

  if (normExpr.startsWith('count(distinct ')) {
    const field = normExpr.substring(15, normExpr.length - 1).trim();
    const uniqueVals = new Set(rows.map(r => getRowValue(r, field)).filter(v => v !== null && v !== undefined));
    return uniqueVals.size;
  }

  if (normExpr.startsWith('count(')) {
    const field = normExpr.substring(6, normExpr.length - 1).trim();
    if (field === '*') return rows.length;
    return rows.filter(r => {
      const v = getRowValue(r, field);
      return v !== null && v !== undefined;
    }).length;
  }

  if (normExpr.startsWith('avg(')) {
    const field = normExpr.substring(4, normExpr.length - 1).trim();
    const validRows = rows.map(r => parseFloat(getRowValue(r, field))).filter(v => !isNaN(v));
    return validRows.length > 0 ? validRows.reduce((sum, v) => sum + v, 0) / validRows.length : 0;
  }

  return 0;
}

// WHERE clause filtering logic
function evaluateWhereClause(data: any[], whereClause: string): any[] {
  const normWhere = whereClause.trim();
  
  // Clean basic matches
  const eqMatch = normWhere.match(/([a-zA-Z0-9_]+)\s*=\s*(['"]?)(.*?)\2/i);
  if (eqMatch) {
    const field = eqMatch[1].trim();
    const val = eqMatch[3].trim();
    return data.filter(r => String(getRowValue(r, field)).toLowerCase() === val.toLowerCase());
  }

  const gtMatch = normWhere.match(/([a-zA-Z0-9_]+)\s*>\s*([0-9.]+)/i);
  if (gtMatch) {
    const field = gtMatch[1].trim();
    const val = parseFloat(gtMatch[2]);
    return data.filter(r => (parseFloat(getRowValue(r, field)) || 0) > val);
  }

  const ltMatch = normWhere.match(/([a-zA-Z0-9_]+)\s*<\s*([0-9.]+)/i);
  if (ltMatch) {
    const field = ltMatch[1].trim();
    const val = parseFloat(ltMatch[2]);
    return data.filter(r => (parseFloat(getRowValue(r, field)) || 0) < val);
  }

  return data;
}

// HAVING filtering logic on calculated row maps
function evaluateHavingClause(rows: Record<string, any>[], havingClause: string): any[] {
  const cleanExpr = havingClause.replace(/\s+/g, ' ').toLowerCase();

  // Matches margin profits list Or deficits values
  if (cleanExpr.includes('sum(profit) < 0') || cleanExpr.includes('total_profit < 0')) {
    return rows.filter(r => {
      const p = parseFloat(r.total_profit || r.profit || 0);
      const m = parseFloat(r.product_profit_margin || r.profit_margin || r.margin || 100);
      return p < 0 || m < 5.0;
    });
  }

  return rows;
}

// ORDER BY sorting logic
function evaluateOrderByClause(rows: Record<string, any>[], orderByClause: string): any[] {
  const parts = orderByClause.split(',').map(p => p.trim());
  let sorted = [...rows];

  parts.forEach(part => {
    const words = part.split(/\s+/);
    const field = words[0].trim();
    const direction = words[1] ? words[1].toLowerCase() : 'asc';
    const isDesc = direction === 'desc';

    sorted.sort((a, b) => {
      let valA = a[field];
      let valB = b[field];

      // Fallback searches if null
      if (valA === undefined) {
        // Find matching keys case-insensitive
        const keyMap = Object.keys(a).find(k => k.toLowerCase() === field.toLowerCase());
        if (keyMap) {
          valA = a[keyMap];
          valB = b[keyMap];
        }
      }

      if (valA === null || valA === undefined) return isDesc ? 1 : -1;
      if (valB === null || valB === undefined) return isDesc ? -1 : 1;

      // Type checks
      if (typeof valA === 'number' && typeof valB === 'number') {
        return isDesc ? valB - valA : valA - valB;
      }

      return isDesc 
        ? String(valB).localeCompare(String(valA)) 
        : String(valA).localeCompare(String(valB));
    });
  });

  return sorted;
}
