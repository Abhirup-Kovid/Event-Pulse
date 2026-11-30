# EventPulse — Real-Time Event Operations & Incident Response System

**Hackathon:** SOATechExpress  
**Problem Statement:** `TX-MGT-02` — Integrated Event Operations Management and Real-Time Incident Response System for Large-Scale Institutional Events

## Overview
EventPulse replaces fragmented WhatsApp groups, paper checklists, and verbal coordination with a unified real-time command center for large-scale institutional and cultural events across Odisha (convocations, state sports meets, government summits, and public festivals).

## Core Modules
- **Live Command Center & Crowd Telemetry:** Real-time sector-by-sector crowd density heatmaps with automated threshold alerts and crowd-relief routing.
- **AI Incident Triage:** Converts unstructured volunteer messages into structured priority tickets (`P1`–`P3`) with automated unit dispatch and live SLA countdown timers.
- **Field Volunteer SOS Interface:** Mobile-first one-tap emergency reporting synced directly to the central ops queue.
- **Vendor & Venue Readiness Tracker:** Live checklist verification for stage setup, medical posts, barricades, and logistics deliveries.
- **Post-Event Accountability Audit Log:** Immutable timestamps (Reported → Dispatched → Resolved) with SLA compliance metrics and one-click CSV export.

## Tech Stack
- **Frontend:** React / HTML5, Tailwind CSS, JavaScript
- **Backend & Real-Time Sync:** Firebase / REST APIs
- **AI Triage:** LLM-powered unstructured text classification & priority extraction
