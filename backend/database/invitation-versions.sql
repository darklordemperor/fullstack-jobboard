-- MySQL 8, row-based replication. Apply with the cache disabled and writers paused.
-- Part zero is the generation for changes including foreign-key cascades.
CREATE TABLE invitation_versions (
 owner_id BIGINT UNSIGNED NOT NULL,
 part BIGINT UNSIGNED NOT NULL,
 revision CHAR(36) CHARACTER SET ascii NOT NULL,
 PRIMARY KEY(owner_id,part)
) ENGINE=InnoDB;
INSERT INTO invitation_versions VALUES (0,0,UUID());

DELIMITER //
CREATE TRIGGER iv_invite_insert AFTER INSERT ON talent_invitations FOR EACH ROW
INSERT INTO invitation_versions(owner_id,part,revision) VALUES ((SELECT owner_id FROM talent_memberships WHERE id=NEW.membership_id),1+(NEW.membership_id DIV 10000),UUID()) ON DUPLICATE KEY UPDATE revision=UUID()//

CREATE TRIGGER iv_invite_update AFTER UPDATE ON talent_invitations FOR EACH ROW
INSERT INTO invitation_versions(owner_id,part,revision) VALUES ((SELECT owner_id FROM talent_memberships WHERE id=NEW.membership_id),1+(NEW.membership_id DIV 10000),UUID()) ON DUPLICATE KEY UPDATE revision=UUID()//

CREATE TRIGGER iv_invite_delete AFTER DELETE ON talent_invitations FOR EACH ROW
INSERT INTO invitation_versions(owner_id,part,revision) VALUES ((SELECT owner_id FROM talent_memberships WHERE id=OLD.membership_id),1+(OLD.membership_id DIV 10000),UUID()) ON DUPLICATE KEY UPDATE revision=UUID()//

CREATE TRIGGER iv_move AFTER UPDATE ON talent_invitations FOR EACH ROW
BEGIN
 IF OLD.membership_id <> NEW.membership_id THEN
  UPDATE invitation_versions SET revision=UUID() WHERE owner_id=0 AND part=0;
 END IF;
END//

CREATE TRIGGER iv_membership AFTER UPDATE ON talent_memberships FOR EACH ROW
BEGIN
 IF OLD.owner_id <> NEW.owner_id OR OLD.candidate_id <> NEW.candidate_id OR OLD.id <> NEW.id THEN
  UPDATE invitation_versions SET revision=UUID() WHERE owner_id=0 AND part=0;
 END IF;
END//

CREATE TRIGGER iv_renew AFTER UPDATE ON talent_memberships FOR EACH ROW
BEGIN
 IF OLD.expires_at <> NEW.expires_at THEN
  INSERT INTO invitation_versions(owner_id,part,revision) VALUES (NEW.owner_id,1+(NEW.id DIV 10000),UUID()) ON DUPLICATE KEY UPDATE revision=UUID();
 END IF;
END//

CREATE TRIGGER iv_withdraw AFTER DELETE ON talent_memberships FOR EACH ROW
INSERT INTO invitation_versions(owner_id,part,revision) VALUES (OLD.owner_id,1+(OLD.id DIV 10000),UUID()) ON DUPLICATE KEY UPDATE revision=UUID()//

CREATE TRIGGER iv_remove_users AFTER DELETE ON users FOR EACH ROW
UPDATE invitation_versions SET revision=UUID() WHERE owner_id=0 AND part=0//

CREATE TRIGGER iv_remove_job_listings AFTER DELETE ON job_listings FOR EACH ROW
UPDATE invitation_versions SET revision=UUID() WHERE owner_id=0 AND part=0//

CREATE TRIGGER iv_remove_job_applications AFTER DELETE ON job_applications FOR EACH ROW
UPDATE invitation_versions SET revision=UUID() WHERE owner_id=0 AND part=0//

CREATE TRIGGER iv_employer AFTER UPDATE ON users FOR EACH ROW
BEGIN
 IF (NEW.role='employer' OR OLD.role='employer') AND (NOT (OLD.suspended_at <=> NEW.suspended_at) OR NEW.role<>OLD.role) THEN
  UPDATE invitation_versions SET revision=UUID() WHERE owner_id=0 AND part=0;
 END IF;
END//

CREATE TRIGGER iv_listing AFTER UPDATE ON job_listings FOR EACH ROW
BEGIN
 IF NOT (OLD.application_deadline <=> NEW.application_deadline) OR NOT (OLD.moderation_hidden_at <=> NEW.moderation_hidden_at) OR OLD.status <> NEW.status OR OLD.employer_id <> NEW.employer_id THEN
  UPDATE invitation_versions SET revision=UUID() WHERE owner_id=0 AND part=0;
 END IF;
END//

CREATE TRIGGER iv_conversion AFTER INSERT ON job_applications FOR EACH ROW
BEGIN
 IF EXISTS (SELECT 1 FROM talent_memberships m JOIN talent_invitations i ON i.membership_id=m.id WHERE m.candidate_id=NEW.applicant_id AND i.listing_id=NEW.job_listing_id) THEN
  UPDATE invitation_versions SET revision=UUID() WHERE owner_id=0 AND part=0;
 END IF;
END//

CREATE TRIGGER iv_change_application AFTER UPDATE ON job_applications FOR EACH ROW
BEGIN
 IF OLD.applicant_id <> NEW.applicant_id OR OLD.job_listing_id <> NEW.job_listing_id OR NOT (OLD.created_at <=> NEW.created_at) THEN
  UPDATE invitation_versions SET revision=UUID() WHERE owner_id=0 AND part=0;
 END IF;
END//
DELIMITER ;

INSERT INTO invitation_versions
SELECT owner_id,1+(id DIV 10000),UUID() FROM talent_memberships
GROUP BY owner_id,1+(id DIV 10000);
