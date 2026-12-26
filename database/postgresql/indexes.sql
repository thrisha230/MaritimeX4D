-- PostgreSQL-only query indexes.
BEGIN;

-- Core lookup indexes.
CREATE INDEX IF NOT EXISTS ix_mx_model_registry_domain_task_active ON mx_model_registry(domain, task, active);
CREATE INDEX IF NOT EXISTS ix_mx_model_registry_domain ON mx_model_registry(domain);
CREATE INDEX IF NOT EXISTS ix_mx_model_registry_task ON mx_model_registry(task);
CREATE INDEX IF NOT EXISTS ix_mx_logistics_task_subject_created ON mx_logistics_inference_records(task, subject_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_mx_logistics_inference_records_task ON mx_logistics_inference_records(task);
CREATE INDEX IF NOT EXISTS ix_mx_logistics_inference_records_subject_id ON mx_logistics_inference_records(subject_id);
CREATE INDEX IF NOT EXISTS ix_mx_logistics_inference_records_created_at ON mx_logistics_inference_records(created_at);
CREATE INDEX IF NOT EXISTS ix_mx_safety_event_type_created ON mx_safety_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_mx_safety_events_camera_code ON mx_safety_events(camera_code);
CREATE INDEX IF NOT EXISTS ix_mx_safety_events_event_type ON mx_safety_events(event_type);
CREATE INDEX IF NOT EXISTS ix_mx_safety_events_created_at ON mx_safety_events(created_at);

-- Logistics domain indexes.
CREATE INDEX IF NOT EXISTS ix_mx_eta_predictions_vessel_id ON mx_eta_predictions(vessel_id);
CREATE INDEX IF NOT EXISTS ix_mx_eta_predictions_predicted_eta ON mx_eta_predictions(predicted_eta);
CREATE INDEX IF NOT EXISTS ix_mx_historical_delay_predictions_vessel_id ON mx_historical_delay_predictions(vessel_id);
CREATE INDEX IF NOT EXISTS ix_mx_congestion_predictions_port_id ON mx_congestion_predictions(port_id);
CREATE INDEX IF NOT EXISTS ix_mx_congestion_predictions_congestion_class ON mx_congestion_predictions(congestion_class);
CREATE INDEX IF NOT EXISTS ix_mx_delay_actions_vessel_id ON mx_delay_actions(vessel_id);
CREATE INDEX IF NOT EXISTS ix_mx_delay_actions_action_class ON mx_delay_actions(action_class);
CREATE INDEX IF NOT EXISTS ix_mx_berth_allocations_port_id ON mx_berth_allocations(port_id);
CREATE INDEX IF NOT EXISTS ix_mx_berth_allocations_feasible ON mx_berth_allocations(feasible);
CREATE INDEX IF NOT EXISTS ix_mx_berth_allocations_recommended_berth ON mx_berth_allocations(recommended_berth);
CREATE INDEX IF NOT EXISTS ix_mx_collision_assessments_own_vessel_id ON mx_collision_assessments(own_vessel_id);
CREATE INDEX IF NOT EXISTS ix_mx_collision_assessments_target_vessel_id ON mx_collision_assessments(target_vessel_id);
CREATE INDEX IF NOT EXISTS ix_mx_collision_assessments_cpa_nm ON mx_collision_assessments(cpa_nm);
CREATE INDEX IF NOT EXISTS ix_mx_collision_assessments_risk_category ON mx_collision_assessments(risk_category);
CREATE INDEX IF NOT EXISTS ix_mx_collision_avoidance_results_own_vessel_id ON mx_collision_avoidance_results(own_vessel_id);
CREATE INDEX IF NOT EXISTS ix_mx_collision_avoidance_results_target_vessel_id ON mx_collision_avoidance_results(target_vessel_id);
CREATE INDEX IF NOT EXISTS ix_mx_collision_avoidance_results_new_risk ON mx_collision_avoidance_results(new_risk);
CREATE INDEX IF NOT EXISTS ix_mx_route_optimizations_vessel_id ON mx_route_optimizations(vessel_id);
CREATE INDEX IF NOT EXISTS ix_mx_route_optimizations_origin ON mx_route_optimizations(origin);
CREATE INDEX IF NOT EXISTS ix_mx_route_optimizations_destination ON mx_route_optimizations(destination);
CREATE INDEX IF NOT EXISTS ix_mx_decision_support_results_vessel_id ON mx_decision_support_results(vessel_id);
CREATE INDEX IF NOT EXISTS ix_mx_decision_support_results_port_id ON mx_decision_support_results(port_id);

-- Passenger Safety domain indexes.
CREATE INDEX IF NOT EXISTS ix_mx_fire_smoke_events_hazard_detected ON mx_fire_smoke_events(hazard_detected);
CREATE INDEX IF NOT EXISTS ix_mx_safety_risk_assessments_task_type ON mx_safety_risk_assessments(task_type);
CREATE INDEX IF NOT EXISTS ix_mx_safety_risk_assessments_risk_class ON mx_safety_risk_assessments(risk_class);

COMMIT;
