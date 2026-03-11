import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { logger } from '../../infrastructure/observability/logger.js';
import * as prefRepo from './repositories/preference.repository.js';

export interface VoiceProfile {
  tone: 'professional' | 'warm' | 'casual' | 'formal';
  formality: number;
  avgSentenceLength: number;
  emojiUsage: number;
  brandPhrases: string[];
  sampleGreeting: string;
  sampleClosing: string;
}

const FORMAL_GREETINGS = /\b(dear|respected|esteemed|sincerely|regards|faithfully)\b/gi;
const CASUAL_GREETINGS = /\b(hey|hi there|thanks!|cheers|best|xo)\b/gi;
const EMOJI_PATTERN =
  /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;

function countMatches(text: string, pattern: RegExp): number {
  return (text.match(pattern) || []).length;
}

function extractSentences(text: string): string[] {
  return text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function extractPhrases(texts: string[]): string[] {
  const phraseCounts = new Map<string, number>();

  for (const text of texts) {
    const words = text
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(Boolean);
    for (let n = 2; n <= 3; n++) {
      for (let i = 0; i <= words.length - n; i++) {
        const phrase = words.slice(i, i + n).join(' ');
        phraseCounts.set(phrase, (phraseCounts.get(phrase) ?? 0) + 1);
      }
    }
  }

  return Array.from(phraseCounts.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([phrase]) => phrase);
}

function extractGreeting(texts: string[]): string {
  for (const text of texts) {
    const firstLine = text.split('\n')[0]?.trim() ?? '';
    if (firstLine.length > 0 && firstLine.length < 100) return firstLine;
  }
  return '';
}

function extractClosing(texts: string[]): string {
  for (const text of texts) {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const lastLine = lines[lines.length - 1] ?? '';
    if (lastLine.length > 0 && lastLine.length < 100) return lastLine;
  }
  return '';
}

function classifyTone(formality: number): VoiceProfile['tone'] {
  if (formality >= 0.7) return 'formal';
  if (formality >= 0.5) return 'professional';
  if (formality >= 0.3) return 'warm';
  return 'casual';
}

export async function analyzeOrgVoice(organizationId: string): Promise<VoiceProfile> {
  const rows: any[] = await (db.selectFrom('communications' as any) as any)
    .where('organization_id', '=', organizationId)
    .where('body', 'is not', null)
    .orderBy('created_at', 'desc')
    .limit(50)
    .select(['body', 'subject'])
    .execute()
    .catch(() => []);

  const bodies: string[] = rows.map((r: any) => r.body ?? '').filter((b: string) => b.length > 0);

  if (bodies.length === 0) {
    const defaultProfile: VoiceProfile = {
      tone: 'professional',
      formality: 0.5,
      avgSentenceLength: 15,
      emojiUsage: 0,
      brandPhrases: [],
      sampleGreeting: '',
      sampleClosing: '',
    };

    await prefRepo.upsertPreference(
      organizationId,
      'voice_profile',
      defaultProfile as any,
      'analysis',
      0.3
    );

    return defaultProfile;
  }

  const allText = bodies.join(' ');

  const formalCount = countMatches(allText, FORMAL_GREETINGS);
  const casualCount = countMatches(allText, CASUAL_GREETINGS);
  const totalIndicators = formalCount + casualCount || 1;
  const formality = Math.round((formalCount / totalIndicators) * 100) / 100;

  const sentences = bodies.flatMap(extractSentences);
  const totalWords = sentences.reduce((sum, s) => sum + s.split(/\s+/).length, 0);
  const avgSentenceLength = sentences.length > 0 ? Math.round(totalWords / sentences.length) : 15;

  const emojiCount = countMatches(allText, EMOJI_PATTERN);
  const emojiUsage = Math.min(1, Math.round((emojiCount / bodies.length) * 100) / 100);

  const brandPhrases = extractPhrases(bodies);
  const sampleGreeting = extractGreeting(bodies);
  const sampleClosing = extractClosing(bodies);
  const tone = classifyTone(formality);

  const profile: VoiceProfile = {
    tone,
    formality,
    avgSentenceLength,
    emojiUsage,
    brandPhrases,
    sampleGreeting,
    sampleClosing,
  };

  await prefRepo.upsertPreference(organizationId, 'voice_profile', profile as any, 'analysis', 0.7);

  logger.info(
    { organizationId, tone, formality, communicationsAnalyzed: bodies.length },
    'Voice profile analyzed'
  );

  return profile;
}
