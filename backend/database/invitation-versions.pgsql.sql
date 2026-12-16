-- PostgreSQL 16. Pause writers and disable invitation caching before install.
BEGIN;
CREATE TABLE invitation_versions (
    owner_id bigint NOT NULL,
    part bigint NOT NULL,
    revision uuid NOT NULL DEFAULT gen_random_uuid(),
    PRIMARY KEY (owner_id, part)
);
INSERT INTO invitation_versions(owner_id, part) VALUES (0, 0);
INSERT INTO invitation_versions(owner_id, part)
SELECT DISTINCT owner_id, 1 + id / 10000 FROM talent_memberships;

CREATE FUNCTION iv_refresh_all() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE invitation_versions SET revision = gen_random_uuid() WHERE owner_id = 0 AND part = 0;
    RETURN NULL;
END $$;

CREATE FUNCTION iv_refresh_range() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    member_key bigint;
    workspace bigint;
BEGIN
    IF TG_TABLE_NAME = 'talent_memberships' THEN
        member_key := OLD.id;
        workspace := OLD.owner_id;
    ELSE
        member_key := CASE WHEN TG_OP = 'DELETE' THEN OLD.membership_id ELSE NEW.membership_id END;
        SELECT owner_id INTO workspace FROM talent_memberships WHERE id = member_key;
    END IF;
    -- A cascaded invitation delete is covered by the membership trigger.
    IF workspace IS NOT NULL THEN
        INSERT INTO invitation_versions(owner_id, part) VALUES (workspace, 1 + member_key / 10000)
        ON CONFLICT (owner_id, part) DO UPDATE SET revision = gen_random_uuid();
    END IF;
    RETURN NULL;
END $$;

CREATE TRIGGER iv_invite AFTER INSERT OR UPDATE OR DELETE ON talent_invitations
FOR EACH ROW EXECUTE FUNCTION iv_refresh_range();
CREATE TRIGGER iv_move AFTER UPDATE ON talent_invitations FOR EACH ROW
WHEN (OLD.membership_id IS DISTINCT FROM NEW.membership_id) EXECUTE FUNCTION iv_refresh_all();
CREATE TRIGGER iv_membership AFTER UPDATE ON talent_memberships FOR EACH ROW
WHEN ((OLD.id, OLD.owner_id, OLD.candidate_id) IS DISTINCT FROM (NEW.id, NEW.owner_id, NEW.candidate_id))
EXECUTE FUNCTION iv_refresh_all();
CREATE TRIGGER iv_withdraw AFTER DELETE OR UPDATE OF expires_at ON talent_memberships
FOR EACH ROW EXECUTE FUNCTION iv_refresh_range();
CREATE TRIGGER iv_employer AFTER UPDATE OF role, suspended_at ON users
FOR EACH ROW WHEN (OLD.role = 'employer' OR NEW.role = 'employer') EXECUTE FUNCTION iv_refresh_all();
CREATE TRIGGER iv_listing AFTER UPDATE OF status, employer_id, application_deadline, moderation_hidden_at ON job_listings
FOR EACH ROW EXECUTE FUNCTION iv_refresh_all();
CREATE FUNCTION iv_conversion_insert() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (SELECT FROM talent_memberships m JOIN talent_invitations i ON i.membership_id = m.id
               WHERE m.candidate_id = NEW.applicant_id AND i.listing_id = NEW.job_listing_id) THEN
        UPDATE invitation_versions SET revision = gen_random_uuid() WHERE owner_id = 0 AND part = 0;
    END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER iv_insert AFTER INSERT ON job_applications FOR EACH ROW EXECUTE FUNCTION iv_conversion_insert();
CREATE TRIGGER iv_conversion AFTER UPDATE OF applicant_id, job_listing_id, created_at ON job_applications
FOR EACH ROW EXECUTE FUNCTION iv_refresh_all();
CREATE TRIGGER iv_remove_users AFTER DELETE ON users FOR EACH STATEMENT EXECUTE FUNCTION iv_refresh_all();
CREATE TRIGGER iv_remove_jobs AFTER DELETE ON job_listings FOR EACH STATEMENT EXECUTE FUNCTION iv_refresh_all();
CREATE TRIGGER iv_remove_apps AFTER DELETE ON job_applications FOR EACH STATEMENT EXECUTE FUNCTION iv_refresh_all();
COMMIT;
