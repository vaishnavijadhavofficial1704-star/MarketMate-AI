import { Sentiment, SentimentLexicon } from '../types/marketing';

export const DEFAULT_LEXICON: SentimentLexicon = {
  positive: [
    'great',
    'love',
    'helpful',
    'awesome',
    'clear',
    'fast',
    'amazing',
    'useful',
    'clean',
    'impressed',
    'recommend',
    'thanks',
    'solved',
    'smooth',
    'best',
    'easy',
    'insightful',
    'excellent',
    'saved',
    'brilliant',
  ],
  neutral: [
    'okay',
    'question',
    'curious',
    'when',
    'price',
    'pricing',
    'how',
    'demo',
    'link',
    'info',
    'details',
    'update',
    'compare',
    'version',
  ],
  negative: [
    'slow',
    'bug',
    'broken',
    'confusing',
    'expensive',
    'bad',
    'worst',
    'error',
    'crash',
    'spam',
    'hard',
    'unclear',
    'missing',
    'delayed',
    'poor',
    'disappointed',
    'issue',
    'problem',
    'hate',
    'lag',
  ],
};

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'that',
  'this',
  'with',
  'you',
  'your',
  'are',
  'was',
  'were',
  'have',
  'has',
  'had',
  'from',
  'they',
  'will',
  'what',
  'when',
  'where',
  'how',
  'why',
  'can',
  'could',
  'would',
  'about',
  'into',
  'very',
  'just',
  'more',
  'also',
  'than',
  'then',
  'them',
  'our',
  'out',
  'not',
  'but',
  'all',
  'any',
  'one',
  'two',
  'its',
  'it',
  'on',
  'in',
  'to',
  'of',
  'is',
  'a',
  'an',
  'we',
  'i',
]);

export function classifyComment(
  text: string,
  lexicon: SentimentLexicon
): { sentiment: Sentiment; matchedKeywords: string[] } {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const posSet = new Set(lexicon.positive.map((w) => w.toLowerCase().trim()).filter(Boolean));
  const negSet = new Set(lexicon.negative.map((w) => w.toLowerCase().trim()).filter(Boolean));
  const neuSet = new Set(lexicon.neutral.map((w) => w.toLowerCase().trim()).filter(Boolean));

  let posScore = 0;
  let negScore = 0;
  const matched: string[] = [];

  for (const token of tokens) {
    if (posSet.has(token)) {
      posScore += 1;
      if (!matched.includes(token)) matched.push(token);
    } else if (negSet.has(token)) {
      negScore += 1;
      if (!matched.includes(token)) matched.push(token);
    } else if (neuSet.has(token)) {
      if (!matched.includes(token)) matched.push(token);
    }
  }

  let sentiment: Sentiment = 'Neutral';
  if (posScore > negScore) sentiment = 'Positive';
  else if (negScore > posScore) sentiment = 'Negative';

  return {
    sentiment,
    matchedKeywords: matched.slice(0, 30),
  };
}

export function getTopRecurringWords(texts: string[], limit = 12): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const t of texts) {
    const words = t
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
    for (const w of words) {
      counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
