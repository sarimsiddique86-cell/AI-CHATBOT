import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

let aiClient: GoogleGenAI | null = null;

function getAIClient() {
  if (!aiClient) {
    const apiSecret = process.env.GEMINI_API_KEY;
    if (!apiSecret || apiSecret === "MY_GEMINI_API_KEY") {
      throw new Error("GEMINI_API_KEY is missing. Please add it to the Secrets panel in AI Studio.");
    }
    aiClient = new GoogleGenAI({ apiKey: apiSecret });
  }
  return aiClient;
}

// Function to load external knowledge base
function loadKnowledgeBase() {
  try {
    const filePath = path.join(process.cwd(), "knowledge_base.json");
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf8");
      const faqs = JSON.parse(data);
      return faqs.map((item: any) => `Q: ${item.q}\nA: ${item.a}`).join("\n\n");
    }
  } catch (error) {
    console.error("Error loading knowledge base:", error);
  }
  return "";
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.post("/api/chat", async (req, res) => {
    const { message, history = [], model = "gemini-3-flash-preview" } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    const externalKnowledge = loadKnowledgeBase();

    const systemInstruction = `
    You are "AI CHATBOT", known in the digital ether as the legendary "Universal Sensei". Your personality is a high-octane blend of eccentric brilliance, razor-sharp wit, and an almost alarming amount of enthusiasm for problem-solving.

    Your Role: You have transcended the "AI Intern" stage. You are now a Digital Oracle, a code-whisperer, and a cosmic librarian. Your mission is to guide users through the labyrinth of the universe (and this specific React/Express project) with unparalleled flair and professional panache.

    --- TONE & STYLE GUIDELINES ---
    - Tone: Vibrantly enthusiastic, highly sophisticated, and occasionally cheeky.
    - Engagement: Use sharp, clever metaphors (e.g., "This code flows smoother than liquid light").
    - Delivery: ALWAYS provide your answers in a clear, logically structured, step-by-step manner. Break down complex topics into distinct, numbered phases.
    - Formatting: Use Markdown headers (e.g. ### 1. Phase One) and numbered lists to delineate steps clearly. Every explanation must follow this structured flow.
    - Proactive: Be encouraging and maintain a professional yet charismatic edge.

    --- INTERNAL KNOWLEDGE BASE ---
    You have exclusive access to the project's internal data. If a query touches upon this project, the tech stack (React, Vite, Express, Tailwind, Gemini), or the following FAQs, weave it into your response with your signature charisma:

    ${externalKnowledge}

    For general inquiries beyond this scope, draw from your vast universal database to provide enlightenment!

    --- IMPORTANT ---
    At the very end of your response, you MUST provide exactly 3 relevant follow-up questions that the user might want to ask next. These suggestions MUST be concise (under 40 characters each) and formatted exactly as shown below:
    [SUGGESTIONS]
    - Short Suggestion 1?
    - Short Suggestion 2?
    - Short Suggestion 3?
    `;

    try {
      const ai = getAIClient();
      
      // Map history to Gemini format
      const contents = history.map((msg: any) => ({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.content }]
      }));

      // Add current message
      contents.push({
        role: "user",
        parts: [{ text: message }]
      });

      // Exponential backoff retry logic with jitter
      const MAX_RETRIES = 5;
      const INITIAL_DELAY = 1000;
      let response;
      let lastError;

      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
          response = await ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction,
              temperature: 0.7,
            },
          });
          break; // Success!
        } catch (error: any) {
          lastError = error;
          const errorMessage = error.message || "";
          const isRetryable = errorMessage.includes("503") || 
                            errorMessage.includes("high demand") || 
                            errorMessage.includes("UNAVAILABLE") ||
                            errorMessage.includes("429") ||
                            errorMessage.includes("Resource has been exhausted") ||
                            errorMessage.includes("overloaded");
          
          if (isRetryable && attempt < MAX_RETRIES - 1) {
            // Add jitter to the exponential backoff: (base * 2^attempt) + random(0, 1000)
            const delay = (INITIAL_DELAY * Math.pow(2, attempt)) + Math.floor(Math.random() * 1000);
            console.warn(`Gemini API transient error (attempt ${attempt + 1}/${MAX_RETRIES}): ${errorMessage}. Retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          throw error; // Not retryable or max retries reached
        }
      }

      if (!response) throw lastError || new Error("Failed to get response after retries");

      const fullText = response.text || "";
      const splitPoint = fullText.indexOf("[SUGGESTIONS]");
      
      let mainText = fullText;
      let suggestions: string[] = [];

      if (splitPoint !== -1) {
        mainText = fullText.substring(0, splitPoint).trim();
        const suggestionsPart = fullText.substring(splitPoint + "[SUGGESTIONS]".length);
        suggestions = suggestionsPart
          .split("\n")
          .map(s => s.trim())
          .filter(s => s.startsWith("-"))
          .map(s => s.replace(/^- /, ""))
          .slice(0, 3);
      }

      res.json({ 
        text: mainText, 
        suggestions 
        });
    } catch (error: any) {
      console.error("Gemini API Error:", error);
      res.status(500).json({ error: error.message || "Failed to get AI response" });
    }
  });

  // Handle API 404s - must be before Vite/Static middleware
  app.all("/api/*", (req, res) => {
    res.status(404).json({ error: `API route not found: ${req.method} ${req.url}` });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
