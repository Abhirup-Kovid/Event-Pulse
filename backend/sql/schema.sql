DROP TABLE IF EXISTS audit_logs, incidents, vendors, tasks, zones CASCADE;

CREATE TABLE zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  capacity INT NOT NULL,
  occupancy_pct INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'GREEN',
  is_ready BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  priority TEXT NOT NULL DEFAULT 'P2',
  due_time TEXT NOT NULL,
  assigned_to TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  service_type TEXT NOT NULL,
  expected_time TEXT NOT NULL,
  actual_delivery_time TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'PENDING',
  contact TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE incidents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'NEW',
  zone_id TEXT REFERENCES zones(id) ON DELETE SET NULL,
  assigned_unit TEXT,
  recommended_action TEXT,
  sla_target_seconds INT NOT NULL DEFAULT 300,
  reporter_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
);

CREATE TABLE audit_logs (
  id SERIAL PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
