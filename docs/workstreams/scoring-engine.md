# Workstream: Scoring Engine

## Goal

Create deterministic scoring functions that convert extracted data and AI analysis into explainable scores.

## Required Output

Score categories:
- Search Discoverability
- Agent Access
- Web Extract Readiness
- Structured Fact Capture
- LLM Understanding
- Originality & Voice
- Trust & Evidence
- Recommendation Readiness

## Score Object

Each score must include:
- category
- score
- max_score
- confidence
- explanation
- positive_signals
- negative_signals
- recommendations

## Severity

Finding severity:
- info
- low
- medium
- high
- critical

## Acceptance Criteria

- Total score must equal sum of weighted category scores.
- Every score must be explainable.
- Missing data must lower confidence.
- AI outputs should not overwrite deterministic facts.
