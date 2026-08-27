ALTER TABLE `tasks` ADD `sort_order` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
WITH `ranked_tasks` AS (
	SELECT `id`, ROW_NUMBER() OVER (
		PARTITION BY `family_id`
		ORDER BY `created_at`, `id`
	) - 1 AS `position`
	FROM `tasks`
)
UPDATE `tasks`
SET `sort_order` = (
	SELECT `position`
	FROM `ranked_tasks`
	WHERE `ranked_tasks`.`id` = `tasks`.`id`
);--> statement-breakpoint
CREATE INDEX `tasks_family_status_sort_idx` ON `tasks` (`family_id`,`status`,`sort_order`);
