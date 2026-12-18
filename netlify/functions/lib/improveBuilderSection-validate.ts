interface ImprovedResult {
  improvedText: string;
  wordCount: number;
  changes: string[];
}

export function validateOutput(raw: string): ImprovedResult {
  let parsed: any;

  try {
    parsed = JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]);
      } catch {
        parsed = { improvedText: raw, changes: ["Content was rewritten"] };
      }
    } else {
      parsed = { improvedText: raw, changes: ["Content was rewritten"] };
    }
  }

  const improvedText = (parsed.improvedText || parsed.text || raw).trim();
  const changes = Array.isArray(parsed.changes)
    ? parsed.changes.map(String)
    : ["Content was rewritten"];

  return {
    improvedText,
    wordCount: improvedText.split(/\s+/).filter(Boolean).length,
    changes,
  };
}
