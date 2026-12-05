-- RoadSafe AI schema. Safe to run repeatedly: existing tables are left untouched.
-- Run with:  npm run setup   (this also adds any new columns to existing tables)

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'officer',
    assigned_district VARCHAR(120) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS accidents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    accident_index VARCHAR(20) NOT NULL UNIQUE,
    accident_severity VARCHAR(10) NOT NULL,
    accident_date DATE NULL,
    accident_time TIME NULL,
    recorded_day_of_week TINYINT NULL,
    accident_year SMALLINT GENERATED ALWAYS AS (YEAR(accident_date)) STORED,
    accident_month TINYINT GENERATED ALWAYS AS (MONTH(accident_date)) STORED,
    accident_hour TINYINT GENERATED ALWAYS AS (HOUR(accident_time)) STORED,
    latitude DECIMAL(10,6) NULL,
    longitude DECIMAL(10,6) NULL,
    location_easting_osgr INT NULL,
    location_northing_osgr INT NULL,
    district VARCHAR(120) NULL,
    highway_authority VARCHAR(120) NULL,
    police_force VARCHAR(120) NULL,
    lsoa_of_accident_location VARCHAR(20) NULL,
    in_scotland VARCHAR(5) NULL,
    number_of_casualties INT NULL,
    number_of_vehicles INT NULL,
    speed_limit INT NULL,
    road_type VARCHAR(60) NULL,
    urban_or_rural_area VARCHAR(30) NULL,
    first_road_class VARCHAR(30) NULL,
    first_road_number INT NULL,
    second_road_class VARCHAR(30) NULL,
    second_road_number INT NULL,
    junction_detail VARCHAR(80) NULL,
    junction_control VARCHAR(80) NULL,
    weather_conditions VARCHAR(80) NULL,
    light_conditions VARCHAR(80) NULL,
    road_surface_conditions VARCHAR(80) NULL,
    special_conditions_at_site VARCHAR(80) NULL,
    carriageway_hazards VARCHAR(80) NULL,
    pedestrian_crossing_human_control VARCHAR(80) NULL,
    pedestrian_crossing_physical_facilities VARCHAR(80) NULL,
    did_police_officer_attend_scene VARCHAR(80) NULL,
    imported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS investigations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    officer_id INT NOT NULL,
    district VARCHAR(120) NOT NULL,
    hotspot_grid_lat DECIMAL(10,6) NULL,
    hotspot_grid_lng DECIMAL(10,6) NULL,
    road_or_junction VARCHAR(255) NULL,
    visit_date DATE NULL,
    observations TEXT NULL,
    proposed_actions TEXT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draft',
    admin_comments TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS investigation_photos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    investigation_id INT NOT NULL,
    file_path VARCHAR(255) NULL,
    mime_type VARCHAR(80) NULL,
    photo_data LONGBLOB NULL,
    caption VARCHAR(255) NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS investigation_recommendations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    investigation_id INT NOT NULL,
    intervention_type VARCHAR(120) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS intervention_actions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    investigation_id INT NOT NULL,
    recommendation_id INT NULL,
    action_title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    responsible_department VARCHAR(120) NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'medium',
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    target_date DATE NULL,
    completed_at DATETIME NULL,
    admin_comments TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Model-based suggestions reviewed by the officer
CREATE TABLE IF NOT EXISTS safety_suggestions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    investigation_id INT NOT NULL,
    scenario VARCHAR(40) NOT NULL,
    title VARCHAR(160) NOT NULL,
    affected_records INT NOT NULL,
    total_records INT NOT NULL,
    risk_before DOUBLE NOT NULL,
    risk_after DOUBLE NOT NULL,
    risk_drop DOUBLE NOT NULL,
    drop_percent DOUBLE NOT NULL,
    decision VARCHAR(12) NOT NULL DEFAULT 'pending',
    officer_text TEXT NULL,
    reviewed_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_suggestion (investigation_id, scenario),
    KEY idx_suggestion_inv (investigation_id)
);
