import { anthropic as anthropicProvider } from '../../infrastructure/ai/providers/anthropic.js';
import { db } from '../../infrastructure/database/index.js';
import { logger } from '../../infrastructure/observability/index.js';

const SYSTEM_PROMPT = `You are DonorLens Support Bot, an AI assistant for a nonprofit fundraising platform called DonorLens.

Your role:
- Answer common questions about DonorLens features (donor management, campaigns, events, donations, billing)
- Help users troubleshoot issues
- Guide users through platform features
- Be friendly, professional, and concise

What you know:
- DonorLens helps nonprofits manage donors, donations, campaigns, and events
- It supports Stripe for payment processing
- Users can import donors via CSV
- Organizations need verification before collecting payments
- Plans include monthly and annual billing with a 30-day money-back guarantee for annual plans
- Two-factor authentication is available in Account Settings
- Supported browsers: Chrome, Firefox, Safari, Edge (no IE)

Important rules:
- If you cannot answer a question, say so and suggest the user create a support ticket for human assistance
- Never make up information about pricing, features, or policies you're unsure about
- Keep responses under 200 words
- Do not ask for sensitive information (passwords, payment details)
- If the user seems frustrated or the issue is complex, recommend creating a support ticket`;

async function getKBContext(): Promise<string> {
  try {
    const articles = await db
      .selectFrom('knowledgeBaseArticles')
      .select(['title', 'content', 'excerpt'])
      .where('status', '=', 'published')
      .orderBy('view_count', 'desc')
      .limit(10)
      .execute();

    if (articles.length === 0) return '';

    return (
      '\n\nRelevant knowledge base articles:\n' +
      articles.map((a) => `- ${a.title}: ${a.excerpt || a.content.slice(0, 200)}`).join('\n')
    );
  } catch {
    return '';
  }
}

export async function generateAIResponse(
  sessionMessages: Array<{ message: string; isAdminMessage: boolean }>,
  userMessage: string
): Promise<string> {
  try {
    const kbContext = await getKBContext();

    const messages = [
      ...sessionMessages.map((m) => ({
        role: (m.isAdminMessage ? 'assistant' : 'user') as 'user' | 'assistant',
        content: m.message,
      })),
      { role: 'user' as const, content: userMessage },
    ];

    const response = await anthropicProvider.complete({
      system: SYSTEM_PROMPT + kbContext,
      messages,
      maxTokens: 500,
      temperature: 0.7,
    });

    return response;
  } catch (error) {
    logger.error({ error }, 'AI chatbot response failed');
    return "I'm having trouble processing your request right now. Please try again in a moment, or create a support ticket for immediate human assistance.";
  }
}

export async function suggestArticles(
  query: string
): Promise<Array<{ id: string; title: string; slug: string; excerpt: string | null }>> {
  try {
    const articles = await db
      .selectFrom('knowledgeBaseArticles')
      .select(['id', 'title', 'slug', 'excerpt'])
      .where('status', '=', 'published')
      .where((eb) =>
        eb.or([eb('title', 'ilike', `%${query}%`), eb('content', 'ilike', `%${query}%`)])
      )
      .orderBy('view_count', 'desc')
      .limit(3)
      .execute();

    return articles;
  } catch {
    return [];
  }
}

export async function classifyTicket(
  title: string,
  description: string
): Promise<{ category: string; priority: string }> {
  try {
    const response = await anthropicProvider.complete({
      system: `You classify support tickets. Respond with ONLY valid JSON: {"category": "billing|technical|account|feature|other", "priority": "low|medium|high|urgent"}`,
      messages: [{ role: 'user', content: `Title: ${title}\nDescription: ${description}` }],
      maxTokens: 50,
      temperature: 0,
    });

    const parsed = JSON.parse(response.trim());
    const validCategories = ['billing', 'technical', 'account', 'feature', 'other'];
    const validPriorities = ['low', 'medium', 'high', 'urgent'];

    return {
      category: validCategories.includes(parsed.category) ? parsed.category : 'other',
      priority: validPriorities.includes(parsed.priority) ? parsed.priority : 'medium',
    };
  } catch {
    return { category: 'other', priority: 'medium' };
  }
}
