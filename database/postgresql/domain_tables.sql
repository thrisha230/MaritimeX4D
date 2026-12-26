-- PostgreSQL-only normalized task tables added by Alembic revision 20261007_0002.
-- Run after initial_schema.sql when reviewing or provisioning without Alembic.

BEGIN;

CREATE TABLE IF NOT EXISTS mx_eta_predictions (
    inference_id varchar(36) PRIMARY KEY REFERENCES mx_logistics_inference_records(id) ON DELETE CASCADE,
    vessel_id varchar(100) NOT NULL,
    predicted_transit_hours double precision NOT NULL,
    predicted_eta timestamptz NOT NULL,
    CONSTRAINT ck_mx_eta_transit_nonnegative CHECK (predicted_transit_hours >= 0)
);

CREATE TABLE IF NOT EXISTS mx_historical_delay_predictions (
    inference_id varchar(36) PRIMARY KEY REFERENCES mx_logistics_inference_records(id) ON DELETE CASCADE,
    vessel_id varchar(100) NOT NULL,
    predicted_delay_hours double precision NOT NULL,
    interpretation text NOT NULL,
    CONSTRAINT ck_mx_historical_delay_nonnegative CHECK (predicted_delay_hours >= 0)
);

CREATE TABLE IF NOT EXISTS mx_congestion_predictions (
    inference_id varchar(36) PRIMARY KEY REFERENCES mx_logistics_inference_records(id) ON DELETE CASCADE,
    port_id varchar(100) NOT NULL,
    congestion_class varchar(50) NOT NULL,
    confidence double precision,
    vessels_waiting double precision NOT NULL,
    occupancy_pct double precision NOT NULL,
    queue_pressure double precision NOT NULL,
    recommended_action text NOT NULL,
    CONSTRAINT ck_mx_congestion_confidence CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
    CONSTRAINT ck_mx_congestion_occupancy CHECK (occupancy_pct BETWEEN 0 AND 100)
);

CREATE TABLE IF NOT EXISTS mx_delay_actions (
    inference_id varchar(36) PRIMARY KEY REFERENCES mx_logistics_inference_records(id) ON DELETE CASCADE,
    vessel_id varchar(100),
    action_class varchar(30) NOT NULL,
    rule_score integer NOT NULL,
    queue_pressure double precision NOT NULL,
    relevant_factors jsonb NOT NULL,
    recommended_action text NOT NULL,
    CONSTRAINT ck_mx_delay_action_score_nonnegative CHECK (rule_score >= 0)
);

CREATE TABLE IF NOT EXISTS mx_berth_allocations (
    inference_id varchar(36) PRIMARY KEY REFERENCES mx_logistics_inference_records(id) ON DELETE CASCADE,
    port_id varchar(100) NOT NULL,
    feasible boolean NOT NULL,
    recommended_berth varchar(100),
    alternatives jsonb NOT NULL,
    constraint_checks jsonb NOT NULL,
    explanation text NOT NULL
);

CREATE TABLE IF NOT EXISTS mx_collision_assessments (
    inference_id varchar(36) PRIMARY KEY REFERENCES mx_logistics_inference_records(id) ON DELETE CASCADE,
    own_vessel_id varchar(100) NOT NULL,
    target_vessel_id varchar(100) NOT NULL,
    separation_nm double precision NOT NULL,
    cpa_nm double precision NOT NULL,
    tcpa_minutes double precision,
    relative_speed_knots double precision NOT NULL,
    risk_category varchar(20) NOT NULL,
    encounter_state varchar(40) NOT NULL,
    CONSTRAINT ck_mx_collision_separation_nonnegative CHECK (separation_nm >= 0),
    CONSTRAINT ck_mx_collision_cpa_nonnegative CHECK (cpa_nm >= 0),
    CONSTRAINT ck_mx_collision_risk CHECK (risk_category IN ('LOW','MEDIUM','HIGH','CRITICAL'))
);

CREATE TABLE IF NOT EXISTS mx_collision_avoidance_results (
    inference_id varchar(36) PRIMARY KEY REFERENCES mx_logistics_inference_records(id) ON DELETE CASCADE,
    own_vessel_id varchar(100) NOT NULL,
    target_vessel_id varchar(100) NOT NULL,
    original_course_degrees double precision NOT NULL,
    original_speed_knots double precision NOT NULL,
    original_cpa_nm double precision NOT NULL,
    original_tcpa_minutes double precision,
    original_risk varchar(20) NOT NULL,
    recommended_course_degrees double precision NOT NULL,
    recommended_speed_knots double precision NOT NULL,
    new_cpa_nm double precision NOT NULL,
    new_tcpa_minutes double precision,
    new_risk varchar(20) NOT NULL,
    recommended_maneuver jsonb NOT NULL,
    alternatives jsonb NOT NULL,
    explanation text NOT NULL,
    CONSTRAINT ck_mx_avoidance_cpa_nonnegative CHECK (original_cpa_nm >= 0 AND new_cpa_nm >= 0),
    CONSTRAINT ck_mx_avoidance_original_risk CHECK (original_risk IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    CONSTRAINT ck_mx_avoidance_new_risk CHECK (new_risk IN ('LOW','MEDIUM','HIGH','CRITICAL'))
);

CREATE TABLE IF NOT EXISTS mx_route_optimizations (
    inference_id varchar(36) PRIMARY KEY REFERENCES mx_logistics_inference_records(id) ON DELETE CASCADE,
    vessel_id varchar(100),
    origin varchar(100) NOT NULL,
    destination varchar(100) NOT NULL,
    routes jsonb NOT NULL,
    best_weights jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS mx_decision_support_results (
    inference_id varchar(36) PRIMARY KEY REFERENCES mx_logistics_inference_records(id) ON DELETE CASCADE,
    vessel_id varchar(100) NOT NULL,
    port_id varchar(100) NOT NULL,
    origin varchar(100) NOT NULL,
    destination varchar(100) NOT NULL,
    recommendations jsonb NOT NULL,
    component_status jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS mx_person_detection_events (
    event_id varchar(36) PRIMARY KEY REFERENCES mx_safety_events(id) ON DELETE CASCADE,
    detection_count integer NOT NULL,
    image_width integer NOT NULL,
    image_height integer NOT NULL,
    confidence_threshold double precision NOT NULL,
    detections jsonb NOT NULL,
    CONSTRAINT ck_mx_person_detection_count CHECK (detection_count >= 0),
    CONSTRAINT ck_mx_person_image_size CHECK (image_width > 0 AND image_height > 0),
    CONSTRAINT ck_mx_person_confidence CHECK (confidence_threshold BETWEEN 0 AND 1)
);

CREATE TABLE IF NOT EXISTS mx_fire_smoke_events (
    event_id varchar(36) PRIMARY KEY REFERENCES mx_safety_events(id) ON DELETE CASCADE,
    hazard_detected boolean NOT NULL,
    detection_count integer NOT NULL,
    image_width integer NOT NULL,
    image_height integer NOT NULL,
    confidence_threshold double precision NOT NULL,
    detections jsonb NOT NULL,
    CONSTRAINT ck_mx_fire_smoke_detection_count CHECK (detection_count >= 0),
    CONSTRAINT ck_mx_fire_smoke_image_size CHECK (image_width > 0 AND image_height > 0),
    CONSTRAINT ck_mx_fire_smoke_confidence CHECK (confidence_threshold BETWEEN 0 AND 1)
);

CREATE TABLE IF NOT EXISTS mx_life_jacket_events (
    event_id varchar(36) PRIMARY KEY REFERENCES mx_safety_events(id) ON DELETE CASCADE,
    detection_count integer NOT NULL,
    compliant_count integer NOT NULL,
    noncompliant_count integer NOT NULL,
    image_width integer NOT NULL,
    image_height integer NOT NULL,
    confidence_threshold double precision NOT NULL,
    detections jsonb NOT NULL,
    CONSTRAINT ck_mx_life_jacket_counts CHECK (detection_count >= 0 AND compliant_count >= 0 AND noncompliant_count >= 0),
    CONSTRAINT ck_mx_life_jacket_image_size CHECK (image_width > 0 AND image_height > 0),
    CONSTRAINT ck_mx_life_jacket_confidence CHECK (confidence_threshold BETWEEN 0 AND 1)
);

CREATE TABLE IF NOT EXISTS mx_safety_risk_assessments (
    event_id varchar(36) PRIMARY KEY REFERENCES mx_safety_events(id) ON DELETE CASCADE,
    task_type varchar(30) NOT NULL,
    risk_class varchar(80),
    risk_score double precision,
    confidence double precision,
    feature_order jsonb NOT NULL,
    input_features jsonb NOT NULL,
    CONSTRAINT ck_mx_safety_risk_task_type CHECK (task_type IN ('classification','regression')),
    CONSTRAINT ck_mx_safety_risk_confidence CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1)
);

COMMENT ON TABLE mx_eta_predictions IS 'Queryable ETA prediction fields linked to a Logistics audit record.';
COMMENT ON TABLE mx_historical_delay_predictions IS 'Queryable historical-delay fields linked to a Logistics audit record.';
COMMENT ON TABLE mx_congestion_predictions IS 'Port congestion class, probability and operational evidence.';
COMMENT ON TABLE mx_delay_actions IS 'Deterministic delay-action decisions and activated rule factors.';
COMMENT ON TABLE mx_berth_allocations IS 'Berth feasibility, selected berth and evaluated alternatives.';
COMMENT ON TABLE mx_collision_assessments IS 'CPA/TCPA collision assessment for an own/target vessel pair.';
COMMENT ON TABLE mx_collision_avoidance_results IS 'Evaluated collision-avoidance maneuver and alternatives.';
COMMENT ON TABLE mx_route_optimizations IS 'Shortest, safest and weighted-best route results.';
COMMENT ON TABLE mx_decision_support_results IS 'Combined Logistics component status and recommendations.';
COMMENT ON TABLE mx_person_detection_events IS 'Normalized person-detection evidence linked to a Safety event.';
COMMENT ON TABLE mx_fire_smoke_events IS 'Normalized fire/smoke detection evidence linked to a Safety event.';
COMMENT ON TABLE mx_life_jacket_events IS 'Normalized life-jacket compliance evidence linked to a Safety event.';
COMMENT ON TABLE mx_safety_risk_assessments IS 'Classification or regression Safety-risk result and exact inputs.';

COMMIT;
