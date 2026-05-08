import Groq from "groq-sdk";
import { buildClassifierPrompt, SYSTEM_PROMPT } from "./prompts";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const MODEL = "llama-3.3-70b-versatile";

export type ClassifiedMessage = {
  intent: string;
  confidence: number;
  risk_level: "none" | "low" | "medium" | "high";
  extracted: {
    patient_name?: string | null;
    phone?: string | null;
    service?: string | null;
    preferred_date?: string | null;
    preferred_time?: string | null;
    appointment_id?: string | null;
  };
};

export async function classifyMessage(
  userMessage: string,
  history: { role: "user" | "assistant"; content: string }[] = []
): Promise<ClassifiedMessage> {
  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: buildClassifierPrompt() },
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: userMessage },
    ],
    response_format: { type: "json_object" },
    temperature: 0.1,
  });

  const content = completion.choices[0]?.message?.content ?? "{}";
  try {
    return JSON.parse(content);
  } catch {
    return {
      intent: "otro",
      confidence: 0,
      risk_level: "none",
      extracted: {},
    };
  }
}

export async function generateReply(
  userMessage: string,
  history: { role: "user" | "assistant"; content: string }[] = [],
  contextNotes?: string
): Promise<string> {
  const systemMessage =
    SYSTEM_PROMPT + (contextNotes ? `\n\nContexto actual: ${contextNotes}` : "");

  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: systemMessage },
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: userMessage },
    ],
    temperature: 0.6,
    max_tokens: 300,
  });

  return completion.choices[0]?.message?.content ?? "Disculpa, no te entendi.";
}
