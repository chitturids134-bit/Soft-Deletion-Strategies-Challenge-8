-- CorpFlow v2.0 Schema with tenant isolation and role-aware design

DROP TABLE IF EXISTS billing_details;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS tenants;

CREATE TABLE tenants (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'manager', 'user')),
    salary DECIMAL(10,2),
    manager_id INTEGER,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (tenant_id, id),
    UNIQUE (tenant_id, email),
    CONSTRAINT fk_users_manager_same_tenant
      FOREIGN KEY (tenant_id, manager_id) REFERENCES users(tenant_id, id)
      ON DELETE SET NULL
);

CREATE TABLE projects (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    owner_user_id INTEGER NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    status VARCHAR(20) DEFAULT 'active',
    budget DECIMAL(12,2),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (tenant_id, id),
    CONSTRAINT fk_projects_owner_same_tenant
      FOREIGN KEY (tenant_id, owner_user_id) REFERENCES users(tenant_id, id)
      ON DELETE RESTRICT
);

CREATE TABLE billing_details (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL,
    card_holder_name VARCHAR(100),
    card_last4 VARCHAR(4),
    expiry_date VARCHAR(5),
    billing_address TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT fk_billing_user_same_tenant
      FOREIGN KEY (tenant_id, user_id) REFERENCES users(tenant_id, id)
      ON DELETE CASCADE
);

-- Tenant-aware indexes for secure and scalable queries
CREATE INDEX idx_users_tenant_id ON users(tenant_id, id);
CREATE INDEX idx_users_tenant_email ON users(tenant_id, email);
CREATE INDEX idx_users_tenant_manager ON users(tenant_id, manager_id);
CREATE INDEX idx_projects_tenant_id ON projects(tenant_id, id);
CREATE INDEX idx_projects_tenant_owner ON projects(tenant_id, owner_user_id);
CREATE INDEX idx_billing_tenant_user ON billing_details(tenant_id, user_id);

-- Seed tenants
INSERT INTO tenants (id, name) VALUES
(1, 'Pouch.io'),
(2, 'Velocity');

-- Seed users
INSERT INTO users (id, tenant_id, full_name, email, password_hash, role, salary, manager_id) VALUES
(1, 1, 'Alice Johnson', 'alice@pouch.io', 'pbkdf2:sha256:600000$hasher$81726a', 'admin', 125000.00, NULL),
(2, 1, 'Bob Smith', 'bob@pouch.io', 'pbkdf2:sha256:600000$hasher$81726b', 'manager', 95000.00, 1),
(3, 1, 'Evan Lee', 'evan@pouch.io', 'pbkdf2:sha256:600000$hasher$81726e', 'user', 75000.00, 2),
(4, 2, 'Charlie Davis', 'charlie@velocity.com', 'pbkdf2:sha256:600000$hasher$81726c', 'admin', 140000.00, NULL),
(5, 2, 'David Miller', 'david@velocity.com', 'pbkdf2:sha256:600000$hasher$81726d', 'user', 72000.00, 4);

-- Keep sequence values in sync after explicit IDs
SELECT setval(pg_get_serial_sequence('tenants', 'id'), COALESCE((SELECT MAX(id) FROM tenants), 1), true);
SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1), true);

-- Seed projects
INSERT INTO projects (tenant_id, owner_user_id, name, description, status, budget) VALUES
(1, 2, 'Pouch Portal', 'Customer portal for Pouch.io', 'active', 50000.00),
(1, 3, 'Pouch Internal Ops', 'Internal workforce automations', 'active', 30000.00),
(2, 4, 'Velocity Engine', 'Back-end engine for Velocity', 'active', 120000.00),
(2, 5, 'Secret R&D', 'Tenant isolated research stream', 'inactive', 250000.00);

-- Seed billing details
INSERT INTO billing_details (tenant_id, user_id, card_holder_name, card_last4, expiry_date, billing_address) VALUES
(1, 1, 'Alice Johnson', '4242', '12/28', '123 Tech Lane, SF'),
(2, 4, 'Charlie Davis', '9182', '08/26', '789 Velocity Rd, NY');
