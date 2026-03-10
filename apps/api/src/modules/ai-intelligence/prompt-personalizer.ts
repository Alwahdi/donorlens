import * as prefRepo from './repositories/preference.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';

/**
 * Build a personalization addendum for the system prompt based on org preferences.
 */
export async function getPromptPersonalization(organizationId: string): Promise<string> {
  const cacheKey = `ai:personalization:${organizationId}`;

  return cache.getOrSet(
    cacheKey,
    async () => {
      const prefs = await prefRepo.getPreferences(organizationId);
      if (prefs.length === 0) return '';

      const lines: string[] = ['\n## [Organization Preferences — learned from feedback]'];

      for (const pref of prefs as any[]) {
        const key = pref.preferenceKey ?? pref.preference_key;
        const val =
          typeof pref.preferenceValue === 'string'
            ? JSON.parse(pref.preferenceValue)
            : (pref.preferenceValue ?? pref.preference_value);

        switch (key) {
          case 'verbosity':
            if (val.value === 'brief') {
              lines.push(
                '- Keep responses SHORT — under 100 words. Use bullet points. Skip pleasantries.'
              );
            } else if (val.value === 'detailed') {
              lines.push(
                '- Provide thorough, detailed explanations. Include context and background.'
              );
            }
            break;

          case 'prompt_modifier_accuracy':
          case 'prompt_modifier_helpful':
            lines.push(`- ${val.value}`);
            break;

          case 'tool_deprioritize': {
            const tools = val.tools as string[];
            if (tools.length > 0) {
              lines.push(
                `- Avoid over-relying on these tools (users gave poor feedback): ${tools.join(', ')}. Prefer alternative approaches when possible.`
              );
            }
            break;
          }

          case 'tool_prioritize': {
            const tools = val.tools as string[];
            if (tools.length > 0) {
              lines.push(
                `- Users respond well when you use: ${tools.join(', ')}. Prefer these tools when relevant.`
              );
            }
            break;
          }

          case 'tone':
            lines.push(`- Use a ${val.value} tone in all responses.`);
            break;
        }
      }

      return lines.length > 1 ? lines.join('\n') : '';
    },
    300
  ); // cache 5 min
}
