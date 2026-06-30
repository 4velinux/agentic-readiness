# Workstream: Database & API

## Goal

Implement database schema and API routes for scans, pages, scores, findings, reports, and payments.

## Core Tables

- users
- scans
- pages
- scores
- findings
- reports
- payments

## API Routes

### POST /api/scans

Creates a new scan.

Input:
- url
- email optional
- tier optional

Output:
- scan_id
- status

### GET /api/scans/:id

Returns scan status and teaser report if available.

### GET /api/reports/:scanId

Returns report based on unlock status.

### POST /api/checkout

Creates Stripe checkout session.

### POST /api/stripe/webhook

Handles payment confirmation.

## Acceptance Criteria

- All routes validate input.
- Scan status is persisted.
- Errors are stored.
- Payment unlock works.
