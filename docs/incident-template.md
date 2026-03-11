# Incident Report: [TITLE]

**Date:** YYYY-MM-DD
**Duration:** HH:MM - HH:MM UTC (X minutes)
**Severity:** P1 (Critical) / P2 (Major) / P3 (Minor)
**Status:** Resolved / Monitoring
**Author:** [Name]

---

## Summary

One paragraph describing what happened, the user impact, and the resolution.

## Timeline (all times UTC)

| Time | Event |
|---|---|
| HH:MM | Alert fired: [alert name] |
| HH:MM | On-call acknowledged |
| HH:MM | Root cause identified |
| HH:MM | Mitigation applied |
| HH:MM | Service restored |
| HH:MM | Alert resolved |

## Impact

- **Users affected:** [number or percentage]
- **Duration of impact:** [minutes]
- **Features affected:** [list affected functionality]
- **Data loss:** Yes / No (describe if yes)
- **Financial impact:** [if applicable, e.g., failed donations]

## Root Cause

Describe the technical root cause. Be specific about what failed and why.

## Detection

- How was the incident detected? (Alert / User report / Manual observation)
- Was detection timely? If not, what can improve it?
- Time from incident start to detection: X minutes

## Resolution

Step-by-step actions taken to resolve the incident.

1. [Action taken]
2. [Action taken]
3. [Action taken]

## What Went Well

- [e.g., Alert fired within expected threshold]
- [e.g., Runbook was accurate and helpful]
- [e.g., Rollback was quick]

## What Went Wrong

- [e.g., Detection was delayed by X minutes]
- [e.g., Runbook was missing step Y]
- [e.g., No on-call acknowledged for 10 minutes]

## Action Items

| Priority | Action | Owner | Due Date | Status |
|---|---|---|---|---|
| P1 | [Fix root cause] | [Name] | YYYY-MM-DD | Open |
| P2 | [Improve monitoring] | [Name] | YYYY-MM-DD | Open |
| P3 | [Update runbook] | [Name] | YYYY-MM-DD | Open |

## Lessons Learned

Broader takeaways for the team. What should change about our systems, processes, or culture?

---

## Appendix

### Relevant Metrics/Graphs

[Paste or link to Grafana dashboards, Prometheus queries, or screenshots]

### Sentry Issues

[Link to relevant Sentry issues]

### Related PRs

[Link to fix PRs]
