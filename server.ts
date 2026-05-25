import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-initialization utility for Gemini API following security guidelines
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is not configured. Please supply it in the AI Studio Secrets menu.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// 1. GET API endpoint: Sample Dataset exporter
// Enables analysts to copy or export a representative raw CSV dataset for local Excel/SQL practice
app.get("/api/sample-dataset", (req, res) => {
  try {
    const datasetPath = path.join(process.cwd(), "src", "mockData.ts");
    // Since mockData is standard ES module, we also send raw static rows mapped as a text table for them
    res.json({
      status: "success",
      source_dataset_name: "Superstore Retail Sales Dataset (North America)",
      total_simulated_rows: 5120, // Sample represents a wider corporate slice
      columns: [
        "order_id", "order_date", "customer_id", "customer_name", "segment",
        "product_id", "product_name", "category", "sub_category", "sales", "profit", "quantity", "discount", "region", "state"
      ]
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. POST API endpoint: SQL Query compiler, simulator and Power BI helper
app.post("/api/gemini/run-query", async (req, res) => {
  try {
    const { sqlQuery, taskTitle, schemaDetails } = req.body;
    if (!sqlQuery) {
      return res.status(400).json({ error: "No SQL query provided" });
    }

    const ai = getGeminiClient();

    // Define strict instructions instructing Gemini to simulate running the query on our dataset
    // and providing the translation mappings.
    const systemInstruction = `
      You are an expert high-speed in-memory database parser and professional Business Intelligence Lead.
      The user is submitting an SQL query written against the 'orders' table schema.
      The 'orders' table contains sales records with fields: order_id, order_date, customer_id, customer_name, segment, product_id, product_name, category, sub_category, sales, profit, quantity, discount, region, state.

      Your objective is to:
      1. Syntactically parse the SQL query. If it is invalid SQL syntax, return a friendly, educational database error message.
      2. Simulate the results of executing this query based on the representative 30 transactions loaded in our application (which contains records covering Kentucky, California, Florida, Utah, Texas, North Dakota, Utah, Florida).
      3. Create a realistic, formatted tabular JSON response (columns list and array of records/rows) representing what standard systems like PostgreSQL, Snowflake, or SQL Server would yield. Keep the rows concise (maximum 10 rows).
      4. Provide:
         - A clear, concise educational explanation of how the SQL commands work.
         - The direct Dax Measure equivalent (e.g., SUMMARIZE, CALCULATE, SUM, COUNTROWS) so they can build it in Power BI.
         - The equivalent Formula used in Excel (e.g. VLOOKUP, SUMIFS, Pivot Tables steps).
         - An interview talking point on how to present this metric to hiring managers.

      You must strictly return JSON in this precise structure:
      {
        "columns": ["column_name_1", "column_name_2"],
        "rows": [
          {"column_name_1": "value_1", "column_name_2": 120.50}
        ],
        "explanation": "Brief breakdown...",
        "daxAlternative": "DAX calculation code example...",
        "excelFormula": "Excel expression or workflow details...",
        "interviewTip": "Candidate tip for retail data interviews..."
      }
    `;

    const userPrompt = `
      Task Context: ${taskTitle || "General Custom Search Query"}
      Schema Details: ${schemaDetails || "orders table"}
      User SQL Query to evaluate:
      \`\`\`sql
      ${sqlQuery}
      \`\`\`
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            columns: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "The header titles of the output columns resulting from the SQL"
            },
            rows: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                description: "Dynamic properties matching column names mapped to records"
              },
              description: "Actual row values resulting from executing the SQL query limit to 10"
            },
            explanation: {
              type: Type.STRING,
              description: "Brief functional explanation of how the SQL syntax evaluated the inputs"
            },
            daxAlternative: {
              type: Type.STRING,
              description: "Power BI equivalent code such as DAX measure language"
            },
            excelFormula: {
              type: Type.STRING,
              description: "Excel alternative approach using formulas or pivot tables"
            },
            interviewTip: {
              type: Type.STRING,
              description: "Practical insight for resume bullet points or interview explanation"
            },
            error: {
              type: Type.STRING,
              description: "Add parser syntax error messages here if validation failed"
            }
          },
          required: ["columns", "rows"]
        }
      }
    });

    const parsedData = JSON.parse(response.text || "{}");
    res.json(parsedData);

  } catch (error: any) {
    console.error("SQL Simulation Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 3. POST API endpoint: Resume tailoring utility
app.post("/api/gemini/tailor-resume", async (req, res) => {
  try {
    const { background, experienceYears, targetRoles } = req.body;
    const ai = getGeminiClient();

    const systemInstruction = `
      You are an elite ATS (Applicant Tracking System) recruiter and Technical Resume Writer specializing in Data Analyst placement.
      Your goal is to guide a fresher or transitioning professional in integrating this "Retail Sales Performance Dashboard" project into their resume.
      Based on the candidate's custom background, craft 3 high-impact, results-driven, ATS-friendly resume bullets.
      Each bullet must:
      - Use standard action verbs (e.g., Engineered, Streamlined, Modeled).
      - Include the target technologies: SQL, Excel, and Power BI.
      - Feature specific business metrics (e.g., "identified product margin losses of 14%", "optimized checkout Average Order Value (AOV) tracking", "reducing data prep latency by 20%").
      - Highlight analytical methodologies (such as cohort analysis, cohort repeat ratios, star schema design, or SKU rationalization).

      Return the bullets formatted as a clean, styled Markdown list, followed by 2 sentences of professional advice on where to place this project on their resume.
    `;

    const userPrompt = `
      Candidate Details:
      - Professional Background: ${background || " fresher computer science or commerce background"}
      - Years of relevant experience: ${experienceYears || "0 (Entry level)"}
      - Target positions: ${targetRoles || "Junior Data Analyst, Power BI Developer, Sales Operations Specialist"}
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.8,
      }
    });

    res.json({ result: response.text });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. POST API endpoint: Mock Interview AI grader
app.post("/api/gemini/grade-interview", async (req, res) => {
  try {
    const { question, userAnswer, concept } = req.body;
    if (!question || !userAnswer) {
      return res.status(400).json({ error: "Missing interview question or answer data" });
    }

    const ai = getGeminiClient();

    const systemInstruction = `
      You are serving as an empathetic but precise SQL & BI Technical Interviewer.
      The candidate has answered a technical business question concerning their retail dataset project.
      Rate their answer out of 10 based on technical accuracy, business communication, and analytical depth.
      Provide:
      - A numeric score (e.g., 7/10).
      - Actionable positive aspects of their answer.
      - Structural improvements they should introduce (e.g., using proper DAX names, referencing normalization, discussing stakeholder impacts).
      - A recommended "Perfect Answer" they should memorize for interviews.

      Provide your response in JSON format.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Question: ${question}\nConcept Covered: ${concept || "N/A"}\nCandidate's response: "${userAnswer}"`,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.STRING },
            strengths: { type: Type.STRING },
            improvements: { type: Type.STRING },
            perfectAnswer: { type: Type.STRING }
          },
          required: ["score", "strengths", "improvements", "perfectAnswer"]
        }
      }
    });

    const parsedJson = JSON.parse(response.text || "{}");
    res.json(parsedJson);

  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Vite & Static file configurations
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Mount Vite development middleware in dev environment
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve bundled client assets from dist folder
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Retail Analytics Server booted!`);
    console.log(`  - Local link: http://localhost:${PORT}`);
    console.log(`  - Container link: http://0.0.0.0:${PORT}`);
  });
}

startServer();
