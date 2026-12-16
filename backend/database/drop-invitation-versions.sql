-- Disable invitation caching before rollback.
DROP TRIGGER IF EXISTS iv_invite_insert;
DROP TRIGGER IF EXISTS iv_invite_update;
DROP TRIGGER IF EXISTS iv_invite_delete;
DROP TRIGGER IF EXISTS iv_move;
DROP TRIGGER IF EXISTS iv_membership;
DROP TRIGGER IF EXISTS iv_renew;
DROP TRIGGER IF EXISTS iv_withdraw;
DROP TRIGGER IF EXISTS iv_remove_users;
DROP TRIGGER IF EXISTS iv_remove_job_listings;
DROP TRIGGER IF EXISTS iv_remove_job_applications;
DROP TRIGGER IF EXISTS iv_employer;
DROP TRIGGER IF EXISTS iv_listing;
DROP TRIGGER IF EXISTS iv_conversion;
DROP TRIGGER IF EXISTS iv_change_application;
DROP TABLE IF EXISTS invitation_versions;
