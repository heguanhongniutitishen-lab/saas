CREATE TABLE `teacher_learning_feedbacks` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `organization_id` INTEGER NOT NULL, `student_id` INTEGER NOT NULL,
  `teacher_id` INTEGER NOT NULL, `period` VARCHAR(191) NOT NULL, `stage_performance` TEXT NULL,
  `classroom_performance` TEXT NULL, `vocabulary_comment` TEXT NULL, `grammar_comment` TEXT NULL,
  `reading_comment` TEXT NULL, `speaking_comment` TEXT NULL, `homework_status` VARCHAR(191) NULL,
  `teacher_comment` TEXT NULL, `created_by` INTEGER NOT NULL, `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL, `deleted_at` DATETIME(3) NULL,
  INDEX `teacher_learning_feedbacks_organization_id_student_id_created_at_idx`(`organization_id`,`student_id`,`created_at`),
  INDEX `teacher_learning_feedbacks_organization_id_teacher_id_created_at_idx`(`organization_id`,`teacher_id`,`created_at`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `student_growth_reports` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `organization_id` INTEGER NOT NULL, `student_id` INTEGER NOT NULL,
  `teacher_id` INTEGER NULL, `learning_plan_id` INTEGER NULL, `title` VARCHAR(191) NOT NULL,
  `period_start` DATETIME(3) NOT NULL, `period_end` DATETIME(3) NOT NULL, `course_stage` VARCHAR(191) NULL,
  `statistics_json` JSON NOT NULL, `ability_changes_json` JSON NOT NULL, `teacher_feedback_json` JSON NOT NULL,
  `next_plan_json` JSON NOT NULL, `share_code` VARCHAR(191) NOT NULL, `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
  `published_at` DATETIME(3) NULL, `viewed_at` DATETIME(3) NULL, `created_by` INTEGER NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL, `deleted_at` DATETIME(3) NULL,
  UNIQUE INDEX `student_growth_reports_share_code_key`(`share_code`),
  INDEX `student_growth_reports_organization_id_student_id_period_end_idx`(`organization_id`,`student_id`,`period_end`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `external_learning_sources` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `organization_id` INTEGER NOT NULL, `name` VARCHAR(191) NOT NULL,
  `type` VARCHAR(191) NOT NULL, `description` TEXT NULL, `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE', `config_json` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `external_learning_sources_organization_id_name_key`(`organization_id`,`name`),
  INDEX `external_learning_sources_organization_id_type_status_idx`(`organization_id`,`type`,`status`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `external_import_tasks` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `organization_id` INTEGER NOT NULL, `source_type` VARCHAR(191) NOT NULL,
  `source_id` INTEGER NULL, `file_url` VARCHAR(500) NOT NULL, `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
  `total_rows` INTEGER NOT NULL DEFAULT 0, `success_rows` INTEGER NOT NULL DEFAULT 0, `failed_rows` INTEGER NOT NULL DEFAULT 0,
  `error_message` TEXT NULL, `error_rows_json` JSON NULL, `created_by` INTEGER NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL,
  INDEX `external_import_tasks_organization_id_status_created_at_idx`(`organization_id`,`status`,`created_at`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `external_learning_records` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `organization_id` INTEGER NOT NULL, `student_id` INTEGER NOT NULL,
  `source_id` INTEGER NULL, `source_type` VARCHAR(191) NOT NULL, `learning_type` VARCHAR(191) NOT NULL,
  `learning_count` INTEGER NOT NULL DEFAULT 0, `learning_hours` DECIMAL(8,2) NOT NULL DEFAULT 0,
  `vocabulary_count` INTEGER NOT NULL DEFAULT 0, `reading_count` INTEGER NOT NULL DEFAULT 0, `score` DECIMAL(6,2) NULL,
  `description` TEXT NULL, `record_date` DATETIME(3) NOT NULL, `import_task_id` INTEGER NULL, `created_by` INTEGER NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `external_learning_records_organization_id_student_id_record_date_idx`(`organization_id`,`student_id`,`record_date`),
  INDEX `external_learning_records_organization_id_source_type_record_date_idx`(`organization_id`,`source_type`,`record_date`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

