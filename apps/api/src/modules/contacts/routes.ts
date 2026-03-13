import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import {
  sendSuccess,
  sendPaginated,
  sendCreated,
  sendNotFound,
} from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { contactService } from './service.js';
import { createContactSchema, updateContactSchema, contactFiltersSchema } from './validation.js';
import { validateEmail, emailValidationMessage } from '../../infrastructure/validation/email.js';
import { interactionService } from './interaction.service.js';
import { createInteractionSchema, interactionFiltersSchema } from './interaction.validation.js';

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
      schema: {
        description:
          'Retrieve a paginated list of contacts for the current organization. Supports filtering by donor status, tag, and free-text search.',
        tags: ['Contacts'],
        summary: 'List contacts',
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1, description: 'Page number' },
            limit: {
              type: 'integer',
              minimum: 1,
              maximum: 100,
              default: 20,
              description: 'Items per page',
            },
            search: { type: 'string', description: 'Free-text search across name and email' },
            donorStatus: {
              type: 'string',
              enum: ['active', 'lapsed', 'prospect', 'inactive'],
              description: 'Filter by donor status',
            },
            tag: { type: 'string', description: 'Filter by tag' },
          },
        },
        response: {
          200: {
            description: 'Paginated list of contacts',
            type: 'object',
            properties: {
              data: { type: 'array', items: { type: 'object', additionalProperties: true } },
              meta: {
                type: 'object',
                properties: {
                  total: { type: 'integer' },
                  page: { type: 'integer' },
                  limit: { type: 'integer' },
                  totalPages: { type: 'integer' },
                },
              },
            },
          },
        },
      },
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
      schema: {
        description: 'Retrieve a single contact by ID, including upcoming follow-up count.',
        tags: ['Contacts'],
        summary: 'Get contact',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid', description: 'Contact ID' } },
          required: ['id'],
        },
        response: {
          200: {
            description: 'Contact details',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          404: {
            description: 'Contact not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CONTACT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const contact = await contactService.getContact(organizationId, id);
      if (!contact) return sendNotFound(reply, 'Contact not found');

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
      schema: {
        description:
          'Create a new contact/donor. At least one of firstName, lastName, or email must be provided. Email is validated for deliverability.',
        tags: ['Contacts'],
        summary: 'Create contact',
        body: {
          type: 'object',
          properties: {
            firstName: { type: 'string', maxLength: 100 },
            lastName: { type: 'string', maxLength: 100 },
            email: { type: 'string', format: 'email', maxLength: 255 },
            phone: { type: 'string', maxLength: 50 },
            addressLine1: { type: 'string', maxLength: 255 },
            addressLine2: { type: 'string', maxLength: 255 },
            city: { type: 'string', maxLength: 100 },
            state: { type: 'string', maxLength: 50 },
            postalCode: { type: 'string', maxLength: 20 },
            country: { type: 'string', maxLength: 100 },
            donorStatus: {
              type: 'string',
              enum: ['active', 'lapsed', 'prospect', 'inactive'],
              default: 'prospect',
            },
            notes: { type: 'string', maxLength: 10000 },
            tags: { type: 'array', items: { type: 'string', maxLength: 100 } },
            customFields: { type: 'object', additionalProperties: true },
          },
        },
        response: {
          201: {
            description: 'Contact created',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          422: {
            description: 'Validation error (invalid email or missing required fields)',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description:
          'Update an existing contact. All fields are optional — only provided fields are modified.',
        tags: ['Contacts'],
        summary: 'Update contact',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          200: {
            description: 'Updated contact',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          404: {
            description: 'Contact not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description:
          'Soft-delete a contact. The record is marked as deleted but retained for audit purposes.',
        tags: ['Contacts'],
        summary: 'Delete contact',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          204: { description: 'Contact deleted', type: 'null' },
          404: {
            description: 'Contact not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description:
          'Retrieve paginated interactions (calls, emails, meetings, notes) for a specific contact.',
        tags: ['Contacts'],
        summary: 'List contact interactions',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid', description: 'Contact ID' } },
          required: ['id'],
        },
        response: {
          200: {
            description: 'Paginated list of interactions',
            type: 'object',
            properties: {
              data: { type: 'array', items: { type: 'object', additionalProperties: true } },
              meta: {
                type: 'object',
                properties: {
                  total: { type: 'integer' },
                  page: { type: 'integer' },
                  limit: { type: 'integer' },
                  totalPages: { type: 'integer' },
                },
              },
            },
          },
        },
      },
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
      schema: {
        description: 'Record a new interaction (call, email, meeting, or note) for a contact.',
        tags: ['Contacts'],
        summary: 'Create interaction',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid', description: 'Contact ID' } },
          required: ['id'],
        },
        response: {
          201: {
            description: 'Interaction created',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description: 'Delete an interaction record from a contact.',
        tags: ['Contacts'],
        summary: 'Delete interaction',
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', description: 'Contact ID' },
            interactionId: { type: 'string', format: 'uuid', description: 'Interaction ID' },
          },
          required: ['id', 'interactionId'],
        },
        response: {
          204: { description: 'Interaction deleted', type: 'null' },
        },
      },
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
