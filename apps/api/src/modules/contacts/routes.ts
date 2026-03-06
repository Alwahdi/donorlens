import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { contactService } from './service.js';
import { createContactSchema, updateContactSchema, contactFiltersSchema } from './validation.js';
import { validateEmail, emailValidationMessage } from '../../infrastructure/validation/email.js';
import { interactionService } from './interaction.service.js';
import {
  createInteractionSchema,
  interactionFiltersSchema,
} from './interaction.validation.js';

/**
 * Contact / Donor Routes
 */
export async function contactRoutes(app: FastifyInstance) {
  const basePath = '/api/contacts';

  // ===========================================================================
  // List Contacts
  // ===========================================================================
  app.get(
    basePath,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CONTACT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = contactFiltersSchema.parse(request.query);

      const result = await contactService.listContacts(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ===========================================================================
  // Get Single Contact
  // ===========================================================================
  app.get(
    `${basePath}/:id`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CONTACT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const contact = await contactService.getContact(organizationId, id);

      const upcomingFollowUps = await interactionService.getUpcomingFollowUpCount(
        organizationId,
        id
      );

      return sendSuccess(reply, { ...contact, upcomingFollowUps });
    }
  );

  // ===========================================================================
  // Create Contact
  // ===========================================================================
  app.post(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_CREATE),
        requireIdempotencyKey(),
        auditLog('contact', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createContactSchema.parse(request.body);

      if (data.email && data.email !== '') {
        const emailCheck = await validateEmail(data.email);
        if (!emailCheck.valid) {
          return reply.status(422).send({
            error: 'Invalid email',
            message: emailValidationMessage(emailCheck.reason),
            code: 'INVALID_EMAIL',
          });
        }
      }

      const contact = await contactService.createContact(organizationId, data, userId);
      reply.header('Location', `${basePath}/${contact.id}`);
      return sendCreated(reply, contact);
    }
  );

  // ===========================================================================
  // Update Contact
  // ===========================================================================
  app.put(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_UPDATE),
        auditLog('contact', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updateContactSchema.parse(request.body);

      const contact = await contactService.updateContact(organizationId, id, data, userId);
      return sendSuccess(reply, contact);
    }
  );

  // ===========================================================================
  // Delete Contact (soft delete)
  // ===========================================================================
  app.delete(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_DELETE),
        auditLog('contact', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };

      await contactService.deleteContact(organizationId, id, userId);
      return reply.code(204).send();
    }
  );

  // ===========================================================================
  // List Interactions for a Contact
  // ===========================================================================
  app.get(
    `${basePath}/:id/interactions`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CONTACT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const filters = interactionFiltersSchema.parse(request.query);

      const result = await interactionService.listInteractions(organizationId, id, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ===========================================================================
  // Create Interaction for a Contact
  // ===========================================================================
  app.post(
    `${basePath}/:id/interactions`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_UPDATE),
        requireIdempotencyKey(),
        auditLog('contact', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = createInteractionSchema.parse(request.body);

      const interaction = await interactionService.createInteraction(
        organizationId,
        id,
        data,
        userId
      );
      reply.header('Location', `${basePath}/${id}/interactions/${interaction.id}`);
      return sendCreated(reply, interaction);
    }
  );

  // ===========================================================================
  // Delete Interaction
  // ===========================================================================
  app.delete(
    `${basePath}/:id/interactions/:interactionId`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_UPDATE),
        auditLog('contact', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id, interactionId } = request.params as { id: string; interactionId: string };

      await interactionService.deleteInteraction(organizationId, id, interactionId);
      return reply.code(204).send();
    }
  );
}
