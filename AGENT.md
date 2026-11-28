# AGENT.md

## Product

BoardReceipt stops unsupported HOA invoices before payment and records why.

## Track

Open Track.

## Runtime and stack

- Node.js 24 LTS
- Next.js 16 App Router
- React 19
- TypeScript
- PostgreSQL and Drizzle ORM
- Better Auth
- OpenAI GPT-6.1 Terra for extraction only
- Treg, Keenable, and Solari for external evidence

## Agent design

The model extracts structured facts with source anchors. It has no tools and no action authority. Deterministic TypeScript owns matching, policy, decisions, permissions, and audit.

## Permissions

The only permitted side effects are sandbox ledger and outbox changes. Production payment, email, filing, delete, and deploy tools are absent.
