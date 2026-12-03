export async function checkAiAvailability(): Promise<boolean> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return false;
    const data = (await res.json()) as { available?: boolean };
    return Boolean(data.available);
  } catch {
    return false;
  }
}

export async function explainInSimpleWords(topic: string, context: string): Promise<string> {
  const res = await fetch('/api/ai/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, context }),
  });
  const data = (await res.json()) as { text?: string; error?: string };
  if (!res.ok || !data.text) {
    throw new Error(data.error || 'Could not get plain-English explanation.');
  }
  return data.text;
}

export async function improveCaptionWithAi(params: {
  platform: string;
  format: string;
  topic: string;
  audience: string;
  draft: string;
}): Promise<string> {
  const res = await fetch('/api/ai/improve-caption', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as { text?: string; error?: string };
  if (!res.ok || !data.text) {
    throw new Error(data.error || 'Could not improve caption.');
  }
  return data.text;
}
