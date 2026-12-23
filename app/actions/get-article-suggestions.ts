
'use server';

import { GoogleGenAI, Type } from "@google/genai";

// Use environment variable for API Key. 
// Note: In Next.js, process.env is available in Server Actions.
const apiKey = process.env.API_KEY || process.env.GOOGLE_API_KEY;

const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export const getArticleSuggestions = async (topic: string) => {
  if (!ai) {
    // console.warn("Google GenAI API Key is missing.");
    return null;
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash-exp", // Updated model name if needed, or stick to what was used
      contents: [
        {
          role: 'user',
          parts: [{ text: `Generate 5 unique article titles and short engaging excerpts for the topic: ${topic}.` }]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              excerpt: { type: Type.STRING },
              category: { type: Type.STRING },
              readTime: { type: Type.STRING }
            },
            required: ["title", "excerpt", "category", "readTime"]
          }
        }
      }
    });

    const text = response.text;
    if (text) {
        return JSON.parse(text);
    }
    return null;
    
  } catch (error) {
    // console.error("Gemini suggestion error:", error);
    return null;
  }
};
