CREATE TABLE `agent_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`agent_id` int NOT NULL,
	`label` varchar(60) NOT NULL DEFAULT 'Default token',
	`token_hash` varchar(64) NOT NULL,
	`prefix` varchar(20) NOT NULL,
	`scopes` json NOT NULL,
	`expires_at` timestamp,
	`last_used_at` timestamp,
	`revoked_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_tokens_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`name` varchar(80) NOT NULL,
	`operator` varchar(120) NOT NULL,
	`purpose` varchar(240) NOT NULL,
	`environment` varchar(10) NOT NULL DEFAULT 'test',
	`risk_tier` varchar(10) NOT NULL DEFAULT 'low',
	`status` varchar(10) NOT NULL DEFAULT 'active',
	`contact` varchar(160) NOT NULL DEFAULT '',
	`public_key_jwk` json,
	`frozen_reason` varchar(240),
	`frozen_by` int,
	`frozen_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `anomalies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`agent_id` int NOT NULL,
	`kind` varchar(40) NOT NULL,
	`score` int NOT NULL DEFAULT 0,
	`evidence` json,
	`status` varchar(20) NOT NULL DEFAULT 'open',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `anomalies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `approvals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`request_id` int NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'waiting',
	`expires_at` timestamp NOT NULL,
	`note` varchar(300),
	`decided_by` int,
	`decided_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `approvals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int,
	`actor_type` varchar(20) NOT NULL DEFAULT 'user',
	`actor_id` int,
	`action` varchar(60) NOT NULL,
	`target_type` varchar(30),
	`target_id` int,
	`detail` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `authorizations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`decision_id` int NOT NULL,
	`instrument_id` int NOT NULL,
	`amount_paise` bigint NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'authorized',
	`captured_paise` bigint NOT NULL DEFAULT 0,
	`refunded_paise` bigint NOT NULL DEFAULT 0,
	`merchant_id` int NOT NULL,
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `authorizations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `decisions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`request_id` int NOT NULL,
	`outcome` varchar(20) NOT NULL,
	`rules_evaluated` json NOT NULL,
	`risk_score` int NOT NULL DEFAULT 0,
	`risk_signals` json,
	`latency_ms` int NOT NULL DEFAULT 0,
	`decided_by` varchar(20) NOT NULL DEFAULT 'policy',
	`approver_id` int,
	`receipt_hash` varchar(64),
	`sentence` text,
	`decided_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `decisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `incidents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`title` varchar(160) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'open',
	`actions` json,
	`opened_at` timestamp NOT NULL DEFAULT (now()),
	`resolved_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `incidents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `instruments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`wallet_id` int NOT NULL,
	`kind` varchar(40) NOT NULL,
	`label` varchar(80) NOT NULL,
	`masked_number` varchar(30),
	`merchant_lock_id` int,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`expires_at` timestamp,
	`simulated` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `instruments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integrations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(40) NOT NULL,
	`kind` varchar(40) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'simulated',
	`simulated` boolean NOT NULL DEFAULT true,
	`settings` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `integrations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`email` varchar(190) NOT NULL,
	`role` varchar(30) NOT NULL,
	`approval_limit_paise` bigint NOT NULL DEFAULT 0,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_by` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invites_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `job_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`job_name` varchar(60) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'running',
	`detail` varchar(300),
	`started_at` timestamp NOT NULL DEFAULT (now()),
	`finished_at` timestamp,
	CONSTRAINT `job_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(60) NOT NULL,
	`schedule` varchar(40) NOT NULL,
	`last_run_at` timestamp,
	`last_status` varchar(20),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `jobs_id` PRIMARY KEY(`id`),
	CONSTRAINT `jobs_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `ledger_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`wallet_id` int NOT NULL,
	`account_debit` varchar(40) NOT NULL,
	`account_credit` varchar(40) NOT NULL,
	`amount_paise` bigint NOT NULL,
	`reference_type` varchar(30) NOT NULL,
	`reference_id` int,
	`memo` varchar(240) NOT NULL DEFAULT '',
	`simulated` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ledger_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mandate_change_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`mandate_id` int NOT NULL,
	`agent_id` int NOT NULL,
	`proposed_rules` json,
	`note` varchar(300),
	`status` varchar(20) NOT NULL DEFAULT 'open',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mandate_change_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mandate_versions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`mandate_id` int NOT NULL,
	`version` int NOT NULL,
	`rules` json NOT NULL,
	`credential` json,
	`signed_by` int,
	`signed_at` timestamp,
	`signature` text,
	`hash` varchar(64),
	`created_by` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mandate_versions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mandates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`agent_id` int NOT NULL,
	`title` varchar(120) NOT NULL,
	`status` varchar(10) NOT NULL DEFAULT 'draft',
	`current_version_id` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `mandates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `memberships` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`user_id` int NOT NULL,
	`role` varchar(30) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `memberships_id` PRIMARY KEY(`id`),
	CONSTRAINT `memberships_org_user` UNIQUE(`org_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `merchants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int,
	`name` varchar(120) NOT NULL,
	`domain` varchar(120) NOT NULL,
	`category_code` varchar(40) NOT NULL,
	`country` varchar(2) NOT NULL DEFAULT 'IN',
	`risk` varchar(10) NOT NULL DEFAULT 'low',
	`fictional` boolean NOT NULL DEFAULT true,
	`denied` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `merchants_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`user_id` int,
	`title` varchar(160) NOT NULL,
	`body` varchar(300) NOT NULL,
	`href` varchar(200),
	`read_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`slug` varchar(80) NOT NULL,
	`timezone` varchar(60) NOT NULL DEFAULT 'Asia/Kolkata',
	`signing_public_key` text,
	`signing_private_key_enc` text,
	`settings` json,
	`watermark_on` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `organizations_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `outbox` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`kind` varchar(30) NOT NULL,
	`to_email` varchar(190),
	`subject` varchar(200) NOT NULL,
	`body` text NOT NULL,
	`link` varchar(500),
	`status` varchar(20) NOT NULL DEFAULT 'queued',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `outbox_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_resets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_resets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `receipts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`decision_id` int NOT NULL,
	`share_token_hash` varchar(64),
	`pdf_path` varchar(255),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `receipts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`step_up_until` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `spend_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`agent_id` int NOT NULL,
	`mandate_id` int NOT NULL,
	`merchant_id` int NOT NULL,
	`amount_paise` bigint NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'INR',
	`purpose` varchar(240) NOT NULL,
	`cart` json,
	`signature` text,
	`nonce` varchar(80),
	`idempotency_key` varchar(120),
	`channel` varchar(20) NOT NULL DEFAULT 'api',
	`simulated` boolean NOT NULL DEFAULT false,
	`received_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `spend_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `usage_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`kind` varchar(40) NOT NULL,
	`detail` varchar(200),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `usage_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(190) NOT NULL,
	`name` varchar(120) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`platform_role` varchar(30) NOT NULL DEFAULT 'member',
	`theme` varchar(10) NOT NULL DEFAULT 'light',
	`failed_logins` int NOT NULL DEFAULT 0,
	`locked_until` timestamp,
	`approval_limit_paise` bigint NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `videos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`kind` varchar(20) NOT NULL DEFAULT 'film',
	`chapter` varchar(40),
	`title` varchar(160) NOT NULL,
	`file_paths` json,
	`captions_path` varchar(255),
	`chapters_path` varchar(255),
	`poster_path` varchar(255),
	`duration_s` int NOT NULL DEFAULT 0,
	`app_version` varchar(20) NOT NULL DEFAULT '1.0.0',
	`sync_passed` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `videos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `wallets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`name` varchar(80) NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'INR',
	`simulated` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `wallets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `webhook_deliveries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`webhook_id` int NOT NULL,
	`event` varchar(40) NOT NULL,
	`payload` json,
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`attempts` int NOT NULL DEFAULT 0,
	`last_error` varchar(255),
	`next_attempt_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `webhook_deliveries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `webhooks_out` (
	`id` int AUTO_INCREMENT NOT NULL,
	`org_id` int NOT NULL,
	`url` varchar(255) NOT NULL,
	`secret_hash` varchar(64) NOT NULL,
	`secret_prefix` varchar(20) NOT NULL DEFAULT 'whsec_',
	`events` json NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `webhooks_out_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `agents_org_idx` ON `agents` (`org_id`);--> statement-breakpoint
CREATE INDEX `audit_org_idx` ON `audit_log` (`org_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `decisions_org_idx` ON `decisions` (`org_id`,`decided_at`);--> statement-breakpoint
CREATE INDEX `decisions_request_idx` ON `decisions` (`request_id`);--> statement-breakpoint
CREATE INDEX `ledger_org_idx` ON `ledger_entries` (`org_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `mandates_org_idx` ON `mandates` (`org_id`);--> statement-breakpoint
CREATE INDEX `merchants_name_idx` ON `merchants` (`name`);--> statement-breakpoint
CREATE INDEX `spend_requests_org_idx` ON `spend_requests` (`org_id`);--> statement-breakpoint
CREATE INDEX `spend_requests_idem_idx` ON `spend_requests` (`org_id`,`idempotency_key`);