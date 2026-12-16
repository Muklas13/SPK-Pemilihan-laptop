CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. admins
CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  username VARCHAR(64) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. criteria
CREATE TABLE IF NOT EXISTS criteria (
  code VARCHAR(10) PRIMARY KEY,
  name VARCHAR(64) NOT NULL,
  attribute VARCHAR(10) NOT NULL CHECK (attribute IN ('cost', 'benefit')),
  unit VARCHAR(32) NOT NULL,
  conversion_version VARCHAR(32) NOT NULL DEFAULT 'v1.0'
);

-- 3. laptops
CREATE TABLE IF NOT EXISTS laptops (
  id SERIAL PRIMARY KEY,
  brand VARCHAR(64) NOT NULL,
  model VARCHAR(128) NOT NULL,
  sku VARCHAR(128) UNIQUE NOT NULL,
  price BIGINT NOT NULL CHECK (price > 0),
  ram_gb DECIMAL(10, 2) NOT NULL CHECK (ram_gb > 0),
  cpu_model VARCHAR(128) NOT NULL,
  cpu_score DECIMAL(12, 4) NOT NULL CHECK (cpu_score > 0),
  storage_type VARCHAR(32) NOT NULL,
  storage_gb DECIMAL(10, 2) NOT NULL CHECK (storage_gb > 0),
  gpu_model VARCHAR(128) NOT NULL,
  gpu_score DECIMAL(12, 4) NOT NULL CHECK (gpu_score > 0),
  battery_wh DECIMAL(10, 2) NOT NULL CHECK (battery_wh > 0),
  availability VARCHAR(64) NOT NULL DEFAULT 'Tersedia',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. laptop_sources
CREATE TABLE IF NOT EXISTS laptop_sources (
  id SERIAL PRIMARY KEY,
  laptop_id INTEGER NOT NULL REFERENCES laptops(id) ON DELETE CASCADE,
  kind VARCHAR(32) NOT NULL CHECK (kind IN ('spec', 'price', 'cpu', 'gpu')),
  url TEXT NOT NULL,
  collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  availability VARCHAR(64)
);

-- 5. profiles
CREATE TABLE IF NOT EXISTS profiles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. profile_versions
CREATE TABLE IF NOT EXISTS profile_versions (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  lambda_max DOUBLE PRECISION NOT NULL DEFAULT 0,
  ci DOUBLE PRECISION NOT NULL,
  cr DOUBLE PRECISION NOT NULL,
  is_valid BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, version)
);

-- 7. pair_comparisons
CREATE TABLE IF NOT EXISTS pair_comparisons (
  profile_version_id INTEGER NOT NULL REFERENCES profile_versions(id) ON DELETE CASCADE,
  criterion_i VARCHAR(10) NOT NULL REFERENCES criteria(code),
  criterion_j VARCHAR(10) NOT NULL REFERENCES criteria(code),
  value DOUBLE PRECISION NOT NULL CHECK (value > 0),
  PRIMARY KEY (profile_version_id, criterion_i, criterion_j),
  CHECK (criterion_i < criterion_j)
);

-- 8. criterion_weights
CREATE TABLE IF NOT EXISTS criterion_weights (
  profile_version_id INTEGER NOT NULL REFERENCES profile_versions(id) ON DELETE CASCADE,
  criterion_code VARCHAR(10) NOT NULL REFERENCES criteria(code),
  weight DOUBLE PRECISION NOT NULL CHECK (weight >= 0),
  PRIMARY KEY (profile_version_id, criterion_code)
);

-- 9. result_snapshots
CREATE TABLE IF NOT EXISTS result_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  budget BIGINT NOT NULL CHECK (budget > 0),
  profile_id INTEGER NOT NULL REFERENCES profiles(id),
  profile_version_id INTEGER NOT NULL REFERENCES profile_versions(id),
  profile_name TEXT NOT NULL,
  profile_version INTEGER NOT NULL,
  conversion_version VARCHAR(32) NOT NULL,
  weights JSONB NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. result_items
CREATE TABLE IF NOT EXISTS result_items (
  id SERIAL PRIMARY KEY,
  snapshot_id UUID NOT NULL REFERENCES result_snapshots(id) ON DELETE CASCADE,
  laptop_id INTEGER NOT NULL REFERENCES laptops(id),
  model TEXT,
  raw_values JSONB NOT NULL,
  normalized_values JSONB NOT NULL,
  contributions JSONB NOT NULL,
  score DOUBLE PRECISION NOT NULL,
  score_display TEXT NOT NULL,
  rank INTEGER NOT NULL
);

INSERT INTO criteria (code, name, attribute, unit, conversion_version) VALUES
('C1', 'Harga', 'cost', 'Rupiah', 'v1.0'),
('C2', 'RAM', 'benefit', 'GB', 'v1.0'),
('C3', 'Prosesor', 'benefit', 'CPU Mark', 'v1.0'),
('C4', 'Storage', 'benefit', 'SSD GB', 'v1.0'),
('C5', 'GPU', 'benefit', 'G3D Mark', 'v1.0'),
('C6', 'Baterai', 'benefit', 'Wh', 'v1.0')
ON CONFLICT (code) DO NOTHING;