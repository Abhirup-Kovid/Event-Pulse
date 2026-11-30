INSERT INTO zones (id, name, capacity, occupancy_pct, status, is_ready, notes, updated_at) VALUES
  ('zone-auditorium', 'Main Auditorium', 5000, 72, 'YELLOW', TRUE, 'Graduate seating sections A-D; stage crew on site.', NOW()),
  ('zone-gate-b', 'Gate B Entrance', 2500, 88, 'RED', FALSE, 'Inflow exceeding outflow; secondary lane not yet opened.', NOW()),
  ('zone-food-court', 'North Food Court', 2000, 65, 'GREEN', TRUE, 'All vendor stalls operating.', NOW()),
  ('zone-vip', 'VIP Lounge', 500, 40, 'GREEN', TRUE, 'Chief guest arriving 10:30; security sweep complete.', NOW()),
  ('zone-parking', 'South Parking', 3000, 78, 'YELLOW', TRUE, 'Overflow lane marked; shuttle running.', NOW()),
  ('zone-medical', 'Central Medical Bay', 400, 25, 'GREEN', TRUE, 'Two ambulances on standby.', NOW());

INSERT INTO tasks (id, title, department, status, priority, due_time, assigned_to, updated_at) VALUES
  ('T-101', 'Set up main stage scaffolding', 'Infrastructure', 'COMPLETED', 'P1', '2026-11-30T08:00:00', 'Ravi Kumar', NOW()),
  ('T-102', 'Install perimeter barricades at Gate B', 'Security', 'COMPLETED', 'P2', '2026-11-30T09:00:00', 'Anita Patnaik', NOW()),
  ('T-103', 'Configure PA system and stage microphones', 'Technical', 'IN_PROGRESS', 'P1', '2026-11-30T10:00:00', 'Suresh Mohanty', NOW()),
  ('T-104', 'Deploy first-aid stations at Central Medical Bay', 'Medical', 'PENDING', 'P2', '2026-11-30T10:30:00', 'Dr. Priya Nayak', NOW()),
  ('T-105', 'Stage crowd-control barriers for graduate entry', 'Security', 'DELAYED', 'P1', '2026-11-30T09:45:00', 'Manoj Sahu', NOW());

INSERT INTO vendors (id, name, service_type, expected_time, actual_delivery_time, status, contact, updated_at) VALUES
  ('V-101', 'Shree Catering Services', 'Catering', '2026-11-30T08:00:00', '2026-11-30T08:12:00'::TIMESTAMPTZ, 'DELIVERED', '+91-94370-10001', NOW()),
  ('V-102', 'Odisha AV Solutions', 'AV Sound', '2026-11-30T09:00:00', '2026-11-30T08:55:00'::TIMESTAMPTZ, 'DELIVERED', '+91-94370-10002', NOW()),
  ('V-103', 'SafeGuard Barricades', 'Barricades', '2026-11-30T09:30:00', NULL, 'PENDING', '+91-94370-10003', NOW()),
  ('V-104', 'MediCare Supplies', 'Medical Supplies', '2026-11-30T09:00:00', NULL, 'DELAYED', '+91-94370-10004', NOW()),
  ('V-105', 'AquaPure Water', 'Drinking Water', '2026-11-30T08:30:00', NULL, 'PENDING', '+91-94370-10005', NOW());

INSERT INTO incidents (id, title, description, category, priority, status, zone_id, assigned_unit, recommended_action, sla_target_seconds, reporter_name, created_at, acknowledged_at, resolved_at) VALUES
  (
    'INC-101',
    'Crowd surge at Gate B entrance',
    'Attendees arriving faster than ticket checks can clear; queue spilling onto public road.',
    'CROWD',
    'P1',
    'NEW',
    'zone-gate-b',
    NULL,
    'Deploy additional crowd-control volunteers and open a secondary entry lane.',
    300,
    'Field Volunteer Raj',
    NOW() - INTERVAL '2 minutes',
    NULL,
    NULL
  ),
  (
    'INC-102',
    'Food court billing queue delay',
    'Single active billing counter at North Food Court causing long queues.',
    'LOGISTICS',
    'P2',
    'DISPATCHED',
    'zone-food-court',
    'LOGISTICS',
    'Open additional billing counters and redirect queue lines.',
    600,
    'Field Volunteer Meena',
    NOW() - INTERVAL '12 minutes',
    NOW() - INTERVAL '10 minutes',
    NULL
  ),
  (
    'INC-103',
    'Broken stage draping near auditorium left wing',
    'Drape panel fallen; no injuries; area secured.',
    'INFRASTRUCTURE',
    'P3',
    'RESOLVED',
    'zone-auditorium',
    'INFRASTRUCTURE',
    'Replace drape panel and re-check rigging.',
    1200,
    'Ops Commander',
    NOW() - INTERVAL '35 minutes',
    NOW() - INTERVAL '33 minutes',
    NOW() - INTERVAL '20 minutes'
  );

INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details, created_at) VALUES
  (
    'INCIDENT',
    'INC-101',
    'INCIDENT_CREATED',
    'FIELD_VOLUNTEER',
    'Field Volunteer Raj',
    'P1 CROWD incident reported at zone-gate-b: crowd surge at Gate B entrance.',
    NOW() - INTERVAL '2 minutes'
  ),
  (
    'INCIDENT',
    'INC-102',
    'INCIDENT_CREATED',
    'FIELD_VOLUNTEER',
    'Field Volunteer Meena',
    'P2 LOGISTICS incident reported at zone-food-court: food court billing queue delay.',
    NOW() - INTERVAL '12 minutes'
  ),
  (
    'INCIDENT',
    'INC-102',
    'INCIDENT_DISPATCHED',
    'COMMANDER',
    'Ops Commander',
    'Assigned unit LOGISTICS dispatched.',
    NOW() - INTERVAL '10 minutes'
  ),
  (
    'INCIDENT',
    'INC-103',
    'INCIDENT_RESOLVED',
    'COMMANDER',
    'Ops Commander',
    'Broken stage draping replaced; incident resolved.',
    NOW() - INTERVAL '20 minutes'
  );
