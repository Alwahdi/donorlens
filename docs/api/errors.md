# Error Responses

All API errors follow a consistent JSON envelope.

## Format

```json
{
  "error": {
    "message": "Human-readable error description",
    "code": "MACHINE_READABLE_CODE",
    "requestId": "req_abc123",
    "traceId": "trace_xyz789",
    "details": {}
  }
}
```

| Field | Type | Always Present | Description |
|---|---|---|---|
| `message` | string | Yes | Human-readable description |
| `code` | string | Yes | Machine-readable error code |
| `requestId` | string | Yes | Unique request identifier for support |
| `traceId` | string | Yes | Distributed trace ID |
| `details` | object | No | Additional context (validation errors, field-level info) |

## HTTP Status Codes

| Status | Code | Description |
|---|---|---|
| 400 | `BAD_REQUEST` | Malformed request syntax or invalid parameters |
| 401 | `AUTHENTICATION_REQUIRED` | Missing or invalid authentication |
| 401 | `TOKEN_EXPIRED` | JWT has expired |
| 403 | `FORBIDDEN` | Insufficient permissions |
| 403 | `CSRF_INVALID` | CSRF token mismatch |
| 403 | `ORG_NOT_VERIFIED` | Organization has not completed verification |
| 404 | `NOT_FOUND` | Resource does not exist or is not accessible |
| 409 | `CONFLICT` | Resource already exists or state conflict |
| 422 | `VALIDATION_ERROR` | Request body fails schema validation |
| 429 | `RATE_LIMIT_EXCEEDED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Unexpected server error |
| 503 | `SERVICE_UNAVAILABLE` | Dependency unavailable (database, external service) |

## Validation Errors (422)

Validation failures include field-level details:

```json
{
  "error": {
    "message": "Validation failed",
    "code": "VALIDATION_ERROR",
    "requestId": "req_abc123",
    "details": {
      "issues": [
        {
          "path": ["amount"],
          "message": "Expected number, received string"
        },
        {
          "path": ["email"],
          "message": "Invalid email"
        }
      ]
    }
  }
}
```

## Production vs Development

In production, `500 Internal Server Error` responses never expose stack traces or internal details. The `message` is always `"Internal server error"`. Use the `requestId` and `traceId` to correlate with server logs when contacting support.

In development, the actual error message is returned for easier debugging.

## Correlation Headers

Every response includes these headers for tracing:

| Header | Description |
|---|---|
| `x-correlation-id` | Correlation ID (pass your own via request header or one is generated) |
| `x-request-id` | Server-generated unique request ID |
| `x-trace-id` | Distributed trace ID |
