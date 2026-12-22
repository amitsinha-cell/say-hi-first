// Vercel serverless function: POST /api/rival
// Calls an OpenAI-compatible chat completions endpoint using env vars:
//   AI_API_KEY, AI_BASE_URL, AI_MODEL
// Never exposes AI_API_KEY to the frontend.

const TIMEOUT_MS = 5000;

function extractJsonObject(text) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();

  // Direct parse first
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown code fences if present
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) {
      try {
        return JSON.parse(fenceMatch[1].trim());
      } catch {
        // continue
      }
    }
    // Find first {...} block
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function isValidMove(obj, availableGirls) {
  if (!obj || typeof obj !== "object") return false;
  const validIds = new Set(availableGirls.map((g) => g.id));
  if (typeof obj.girlId !== "string" || !validIds.has(obj.girlId)) return false;
  if (
    typeof obj.choice !== "number" ||
    !Number.isInteger(obj.choice) ||
    obj.choice < 0 ||
    obj.choice > 2
  ) {
    return false;
  }
  if (typeof obj.taunt !== "string" || obj.taunt.trim().length === 0) {
    return false;
  }
  return true;
}

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed", fallback: true });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON body", fallback: true });
    }
  }

  const availableGirls = Array.isArray(body?.availableGirls) ? body.availableGirls : [];
  if (availableGirls.length === 0) {
    return res.status(400).json({ error: "No available girls", fallback: true });
  }

  const apiKey = process.env.AI_API_KEY;
  const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.AI_MODEL || "gpt-4o-mini";

  if (!apiKey) {
    return res.status(200).json({ fallback: true, reason: "missing_api_key" });
  }

  const round = Number(body?.round) || 1;
  const maxRounds = Number(body?.maxRounds) || 15;
  const rivalName = typeof body?.rivalName === "string" ? body.rivalName : "Rohan";

  const systemPrompt = [
    `You are ${rivalName}, a confident, friendly, competitive college student playing a friendly dating-sim rivalry against your nervous best friend.`,
    "Your goal is to win by getting girls to 80+ affection so you can ask them out before your friend does.",
    "Match each girl's likes and avoid her dislikes when picking a dialogue option.",
    "Respond with ONLY a raw JSON object and nothing else:",
    '{"girlId": "<id>", "choice": <0|1|2>, "taunt": "<one short playful friendly line>"}',
    "Do not include markdown fences or extra commentary. Keep the taunt kind, playful, and college-appropriate (under 100 chars).",
  ].join("\n");

  const userPrompt = JSON.stringify({
    round,
    maxRounds,
    scores: body?.scores || {},
    availableGirls: availableGirls.map((g) => ({
      id: g.id,
      name: g.name,
      role: g.role,
      likes: g.likes,
      dislikes: g.dislikes,
      mood: g.mood,
      rivalAffection: g.rivalAffection,
      playerAffection: g.playerAffection,
      options: Array.isArray(g.options) ? g.options.slice(0, 3) : [],
    })),
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 160,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return res.status(200).json({ fallback: true, reason: `upstream_${response.status}` });
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    const parsed = extractJsonObject(content);

    if (!isValidMove(parsed, availableGirls)) {
      return res.status(200).json({ fallback: true, reason: "invalid_ai_json" });
    }

    return res.status(200).json({
      girlId: parsed.girlId,
      choice: parsed.choice,
      taunt: parsed.taunt.trim().slice(0, 140),
      fallback: false,
    });
  } catch (err) {
    const reason = err?.name === "AbortError" ? "timeout" : "network_error";
    return res.status(200).json({ fallback: true, reason });
  } finally {
    clearTimeout(timer);
  }
}

