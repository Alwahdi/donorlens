import { z } from 'zod';

export const createAppUpdateSchema = z.object({
    version: z.string().min(1).max(50),
    title: z.string().min(1).max(255),
    content: z.string().min(1),
    type: z.enum(['feature', 'improvement', 'fix', 'announcement']).default('feature'),
    status: z.enum(['draft', 'published']).default('draft'),
});

export const updateAppUpdateSchema = createAppUpdateSchema.partial();
