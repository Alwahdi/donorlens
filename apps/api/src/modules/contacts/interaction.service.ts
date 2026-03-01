import { InteractionRepository, interactionRepository } from './interaction.repository.js';
import { NotFoundError, ForbiddenError } from '../../infrastructure/errors/index.js';
import type { CreateInteractionDto, InteractionFiltersDto } from './interaction.validation.js';

export class InteractionService {
  constructor(private readonly repository: InteractionRepository = interactionRepository) {}

  async listInteractions(
    organizationId: string,
    contactId: string,
    filters: InteractionFiltersDto
  ) {
    return this.repository.findByContact(organizationId, contactId, filters);
  }

  async createInteraction(
    organizationId: string,
    contactId: string,
    data: CreateInteractionDto,
    userId: string
  ) {
    return this.repository.create({
      organization_id: organizationId,
      contact_id: contactId,
      type: data.type,
      subject: data.subject,
      description: data.description ?? null,
      occurred_at: data.occurredAt,
      follow_up_date: data.followUpDate ?? null,
      follow_up_note: data.followUpNote,
      metadata: data.metadata,
      created_by: userId,
    });
  }

  async deleteInteraction(
    organizationId: string,
    contactId: string,
    interactionId: string
  ) {
    const interaction = await this.repository.findById(interactionId);
    if (!interaction) {
      throw new NotFoundError('Interaction not found', 'INTERACTION_NOT_FOUND');
    }

    const orgId = (interaction as any).organizationId ?? (interaction as any).organization_id;
    const cId = (interaction as any).contactId ?? (interaction as any).contact_id;

    if (orgId !== organizationId || cId !== contactId) {
      throw new ForbiddenError('Access denied', 'INTERACTION_ACCESS_DENIED');
    }

    await this.repository.delete(interactionId);
  }

  async getUpcomingFollowUpCount(organizationId: string, contactId: string): Promise<number> {
    return this.repository.countUpcomingFollowUps(organizationId, contactId);
  }
}

export const interactionService = new InteractionService();
