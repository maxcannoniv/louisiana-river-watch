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
INSERT INTO tri_releases(doc_ctrl_num,year,trifd,frs_id,facility_name,city,parish,chemical,unit,fugitive_air,stack_air,water,onsite_total,parent_co) VALUES
 ('1320219123181',2020,'70057NNCRBHWY31','110018861793','ST CHARLES OPERATIONS (TAFT/STAR) UNION CARBIDE CORP','HAHNVILLE','ST CHARLES','1,4-Dioxane','Pounds',106,1220,1107,2433,'DOW INC'),
 ('1321220240790',2021,'70057NNCRBHWY31','110018861793','ST CHARLES OPERATIONS (TAFT/STAR) UNION CARBIDE CORP','HAHNVILLE','ST CHARLES','1,4-Dioxane','Pounds',81,6982,846,7909,'DOW INC'),
 ('1322220809089',2022,'70057NNCRBHWY31','110018861793','ST CHARLES OPERATIONS (TAFT/STAR) UNION CARBIDE CORP','HAHNVILLE','ST CHARLES','1,4-Dioxane','Pounds',107,8604,1120,9831,'DOW INC'),
 ('1324000000099',2024,'70000TESTFACIL','110000000001','TEST TERMINAL LLC','GRAMERCY','ST JAMES','Benzene','Pounds',12000,800,0,12800,null)
ON CONFLICT DO NOTHING;
-- A drinking water system with ECHO listings and no TRI reports (gets a /sites page).
INSERT INTO echo_facilities(registry_id,name,street,city,parish,programs) VALUES
 ('110070000777','SOUTHGATE MHP WATER SYSTEM','100 SOUTHGATE DR','SAINT JAMES','ST JAMES','SDWA')
ON CONFLICT DO NOTHING;
INSERT INTO echo_actions(id,registry_id,kind,statute,lead_agency,action_type,action_date,penalty,enf_identifier) VALUES
 ('bb01','110070000777','notice','SDWA','State','State Public Notification requested','2021-10-12',null,null),
 ('bb02','110070000777','formal','SDWA','State','State Compliance Order','2023-03-02',0,'WS-23-001')
ON CONFLICT DO NOTHING;
