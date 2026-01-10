import { VertexAI } from "@google-cloud/vertexai";
import { NextResponse } from "next/server";

// Initialize Vertex AI
// Note: This requires GOOGLE_APPLICATION_CREDENTIALS environment variable to be set
// or running in an environment with default credentials (like Cloud Run or local gcloud auth)
const vertexAI = new VertexAI({
  project: process.env.GOOGLE_CLOUD_PROJECT || process.env.GCP_PROJECT_ID || 'your-project-id',
  location: process.env.GOOGLE_CLOUD_LOCATION || process.env.GCP_LOCATION || 'us-central1',
});

const modelName = process.env.GOOGLE_CLOUD_MODEL || "gemini-1.5-flash";
const model = vertexAI.getGenerativeModel({ model: modelName });

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();

    // Check for project ID configuration
    const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCP_PROJECT_ID;
    const location = process.env.GOOGLE_CLOUD_LOCATION || process.env.GCP_LOCATION;

    console.log("AI Request Debug:");
    console.log("- Project ID:", projectId ? `${projectId.substring(0, 4)}...` : "NOT SET");
    console.log("- Location:", location || "NOT SET (using default)");
    console.log("- Model:", modelName);
    console.log("- Credentials:", process.env.GOOGLE_APPLICATION_CREDENTIALS ? "SET" : "NOT SET");

    if (!projectId) {
      console.warn("Project ID not set, using default or potentially failing.");
    }

    const systemPrompt = `
You are a diagram generator. Based on the user's description, generate a JSON representation of a diagram.
The diagram consists of shapes and connectors.

Available shape types:
- rectangle (Process)
- rounded-rect (Process)
- capsule (Start/End)
- circle (Connector)
- triangle
- diamond (Decision)
- parallelogram (Input/Output)
- database

Available connector types:
- curve
- u-shape

The JSON structure should be:
{
  "shapes": [
    {
      "id": "string",
      "type": "rectangle" | "rounded-rect" | "capsule" | "circle" | "triangle" | "diamond" | "parallelogram" | "database",
      "text": "string",
      "x": number,
      "y": number,
      "width": number,
      "height": number,
      "fill": "hex_color",
      "stroke": "hex_color"
    }
  ],
  "connectors": [
    {
      "sourceId": "string",
      "targetId": "string",
      "sourcePort": { "x": number, "y": number }, // relative to shape center, e.g. {x: 0, y: 0.5} for bottom
      "targetPort": { "x": number, "y": number }, // relative to shape center, e.g. {x: 0, y: -0.5} for top
      "type": "curve" | "u-shape",
      "label": "string",
      "strokeColor": "hex_color"
    }
  ]
}

Guidelines:
- Space out the shapes logically (e.g., top to bottom or left to right).
- Use coordinates in the range x: 100-1000 and y: 100-800.
- Use appropriate shapes: 'capsule' for Start/End, 'diamond' for decisions, 'rectangle' or 'rounded-rect' for processes.
- Ports are: Top {x:0, y:-0.5}, Bottom {x:0, y:0.5}, Left {x:-0.5, y:0}, Right {x:0.5, y:0}.
- Colors should be professional and harmonious (e.g., light blues, greens, oranges).
- Return ONLY the JSON.
`;

    const request = {
      contents: [
        {
          role: 'user',
          parts: [
            { text: systemPrompt },
            { text: prompt }
          ]
        }
      ],
    };

    const result = await model.generateContent(request);
    const response = await result.response;
    let text = response.candidates?.[0].content.parts[0].text;

    if (!text) {
      throw new Error("No content generated");
    }

    // Extract JSON if it's wrapped in code blocks
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      text = jsonMatch[0];
    }

    try {
      const diagramData = JSON.parse(text);
      return NextResponse.json(diagramData);
    } catch (parseError) {
      console.error("JSON Parse Error:", text);
      return NextResponse.json({ error: "AI generated invalid JSON", details: text }, { status: 500 });
    }
  } catch (error: any) {
    console.error("AI generation error:", error);
    return NextResponse.json({
      error: "Failed to generate diagram",
      message: error.message || "Unknown error"
    }, { status: 500 });
  }
}
