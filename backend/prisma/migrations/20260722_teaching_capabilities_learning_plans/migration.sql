-- First-stage non-destructive upgrade for the independent teaching loop.
ALTER TABLE `assessment_dimensions`
  ADD COLUMN `weight` INTEGER NOT NULL DEFAULT 0;

UPDATE `assessment_dimensions` SET `weight` = CASE UPPER(`code`)
  WHEN 'VOCABULARY' THEN 40 WHEN 'WORD' THEN 40 WHEN 'GRAMMAR' THEN 25
  WHEN 'READING' THEN 25 WHEN 'SPEAKING' THEN 10 ELSE `weight` END;

ALTER TABLE `assessment_dimension_scores`
  ADD COLUMN `student_id` INTEGER NULL,
  ADD COLUMN `weak_points_json` JSON NULL;

CREATE INDEX `assessment_dimension_scores_organization_id_student_id_created_at_idx`
  ON `assessment_dimension_scores`(`organization_id`, `student_id`, `created_at`);

ALTER TABLE `student_learning_plans`
  ADD COLUMN `rule_snapshot_json` JSON NULL;

CREATE TABLE `organization_teaching_capabilities` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `organization_id` INTEGER NOT NULL,
  `module_code` VARCHAR(191) NOT NULL,
  `module_name` VARCHAR(191) NOT NULL,
  `enabled` BOOLEAN NOT NULL DEFAULT true,
  `weight` INTEGER NOT NULL DEFAULT 0,
  `min_lessons` INTEGER NOT NULL DEFAULT 0,
  `max_lessons` INTEGER NOT NULL DEFAULT 0,
  `sort_order` INTEGER NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `organization_teaching_capabilities_organization_id_module_code_key`(`organization_id`, `module_code`),
  INDEX `organization_teaching_capabilities_organization_id_enabled_sort_order_idx`(`organization_id`, `enabled`, `sort_order`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Backfill student ownership from the assessment session when available.
UPDATE `assessment_dimension_scores` ds
JOIN `assessment_sessions` s ON s.`id` = ds.`session_id` AND s.`organization_id` = ds.`organization_id`
SET ds.`student_id` = s.`student_id`
WHERE ds.`student_id` IS NULL AND s.`student_id` IS NOT NULL;

-- Initialize the institution-level default teaching model.
INSERT INTO `organization_teaching_capabilities`
  (`organization_id`,`module_code`,`module_name`,`enabled`,`weight`,`min_lessons`,`max_lessons`,`sort_order`,`created_at`,`updated_at`)
SELECT o.`id`, seed.module_code, seed.module_name, seed.enabled, seed.weight, seed.min_lessons, seed.max_lessons, seed.sort_order, NOW(3), NOW(3)
FROM `organizations` o
JOIN (
  SELECT 'WORD' module_code, '单词与词汇' module_name, true enabled, 40 weight, 8 min_lessons, 48 max_lessons, 10 sort_order
  UNION ALL SELECT 'GRAMMAR','语法',true,25,4,32,20
  UNION ALL SELECT 'READING','阅读',true,25,4,32,30
  UNION ALL SELECT 'SPEAKING','口语',true,10,0,24,40
  UNION ALL SELECT 'LISTENING','听力',false,0,0,24,50
  UNION ALL SELECT 'WRITING','写作',false,0,0,24,60
) seed
LEFT JOIN `organization_teaching_capabilities` c
  ON c.`organization_id` = o.`id` AND c.`module_code` = seed.module_code
WHERE c.`id` IS NULL;
