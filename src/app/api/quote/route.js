import { NextResponse } from "next/server";

const fallbackQuotes = [
  { content: "A little progress every day adds up.", author: "Learnix" },
  { content: "Practice turns what you know into what you can do.", author: "Learnix" },
  { content: "Take one idea and explain it in your own words.", author: "Learnix" },
];

export async function GET() {
  try {
    const response = await fetch("https://zenquotes.io/api/random", {
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (response.ok) {
      const quotes = await response.json();
      const quote = quotes?.[0];
      if (typeof quote?.q === "string" && typeof quote?.a === "string") {
        return NextResponse.json({ content: quote.q, author: quote.a });
      }
    }
  } catch {
    // Keep the homepage widget usable when the quote provider is unavailable.
  }
  return NextResponse.json(fallbackQuotes[Math.floor(Math.random() * fallbackQuotes.length)]);
}
