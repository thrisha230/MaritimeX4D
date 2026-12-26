-- Passenger Safety Supabase PostgreSQL indexes matching Alembic revision 20261014_0004.

CREATE INDEX IF NOT EXISTS ix_ps_videos_status ON ps_videos(status);
CREATE INDEX IF NOT EXISTS ix_ps_videos_uploaded_by ON ps_videos(uploaded_by);
CREATE INDEX IF NOT EXISTS ix_ps_videos_camera_code ON ps_videos(camera_code);
CREATE INDEX IF NOT EXISTS ix_ps_videos_created_at ON ps_videos(created_at);

CREATE INDEX IF NOT EXISTS ix_ps_detections_video_id ON ps_detections(video_id);
CREATE INDEX IF NOT EXISTS ix_ps_detections_detector ON ps_detections(detector);
CREATE INDEX IF NOT EXISTS ix_ps_detections_class_name ON ps_detections(class_name);
CREATE INDEX IF NOT EXISTS ix_ps_detections_timestamp_seconds ON ps_detections(timestamp_seconds);
CREATE INDEX IF NOT EXISTS ix_ps_detections_track_id ON ps_detections(track_id);

CREATE INDEX IF NOT EXISTS ix_ps_person_tracks_video_id ON ps_person_tracks(video_id);
CREATE INDEX IF NOT EXISTS ix_ps_person_tracks_life_jacket_status ON ps_person_tracks(life_jacket_status);
CREATE UNIQUE INDEX IF NOT EXISTS ix_ps_track_video_track_frame
    ON ps_person_tracks(video_id, track_id, frame_number);

CREATE INDEX IF NOT EXISTS ix_ps_incidents_video_id ON ps_incidents(video_id);
CREATE INDEX IF NOT EXISTS ix_ps_incidents_incident_type ON ps_incidents(incident_type);
CREATE INDEX IF NOT EXISTS ix_ps_incidents_severity ON ps_incidents(severity);
CREATE INDEX IF NOT EXISTS ix_ps_incidents_camera_code ON ps_incidents(camera_code);
CREATE INDEX IF NOT EXISTS ix_ps_incidents_zone_code ON ps_incidents(zone_code);
CREATE INDEX IF NOT EXISTS ix_ps_incidents_status ON ps_incidents(status);
CREATE INDEX IF NOT EXISTS ix_ps_incidents_created_at ON ps_incidents(created_at);

CREATE INDEX IF NOT EXISTS ix_ps_alerts_incident_id ON ps_alerts(incident_id);
CREATE INDEX IF NOT EXISTS ix_ps_alerts_alert_type ON ps_alerts(alert_type);
CREATE INDEX IF NOT EXISTS ix_ps_alerts_severity ON ps_alerts(severity);
CREATE INDEX IF NOT EXISTS ix_ps_alerts_acknowledged ON ps_alerts(acknowledged);
CREATE INDEX IF NOT EXISTS ix_ps_alerts_created_at ON ps_alerts(created_at);

CREATE INDEX IF NOT EXISTS ix_ps_vessel_layouts_vessel_code ON ps_vessel_layouts(vessel_code);
CREATE INDEX IF NOT EXISTS ix_ps_vessel_layouts_deck_code ON ps_vessel_layouts(deck_code);
CREATE INDEX IF NOT EXISTS ix_ps_vessel_layouts_active ON ps_vessel_layouts(active);

CREATE INDEX IF NOT EXISTS ix_ps_evacuation_routes_layout_id ON ps_evacuation_routes(layout_id);
CREATE INDEX IF NOT EXISTS ix_ps_evacuation_routes_created_at ON ps_evacuation_routes(created_at);

CREATE INDEX IF NOT EXISTS ix_ps_evacuation_events_layout_id ON ps_evacuation_events(layout_id);
CREATE INDEX IF NOT EXISTS ix_ps_evacuation_events_route_id ON ps_evacuation_events(route_id);
CREATE INDEX IF NOT EXISTS ix_ps_evacuation_events_incident_id ON ps_evacuation_events(incident_id);
CREATE INDEX IF NOT EXISTS ix_ps_evacuation_events_created_at ON ps_evacuation_events(created_at);
