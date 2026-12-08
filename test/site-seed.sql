-- Sample ECHO rows for local site checks (fictional IDs, run after `bun run smoke`).
INSERT INTO echo_facilities(registry_id,name,street,city,parish,programs,formal_action_count,total_penalties) VALUES
 ('110018861793','UNION CARBIDE CORP - ST CHARLES OPERATIONS','355 HWY 3142','HAHNVILLE','ST CHARLES','CAA/CWA/RCRA/TRI',6,384800)
ON CONFLICT DO NOTHING;
INSERT INTO echo_actions(id,registry_id,kind,statute,lead_agency,action_type,action_date,penalty,enf_identifier) VALUES
 ('aa01','110018861793','formal','CAA','State','State Administrative Order','2026-01-15',0,'AE-CN-25-003'),
 ('aa02','110018861793','notice','CAA','EPA','Notice of Violation','2025-07-17',null,'06-200279056'),
 ('aa03','110018861793','formal','CAA','EPA','CAA 113D1 Action For Penalty','2024-09-16',168000,null)
ON CONFLICT DO NOTHING;
UPDATE tri_releases SET frs_id='110018861793';
INSERT INTO collector_runs(source,status,finished_at,detail) VALUES ('tri','ok',now(),'test');
