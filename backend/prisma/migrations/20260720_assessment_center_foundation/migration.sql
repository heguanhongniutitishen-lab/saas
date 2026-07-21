-- CLEAN INSTALL BASELINE ONLY.
-- This script creates the complete SaaS schema, including the assessment center.
-- For an existing database, back up first and use `prisma db push`; do not run this baseline twice.

-- CreateTable
CREATE TABLE `organizations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `logo` VARCHAR(500) NULL,
    `phone` VARCHAR(30) NULL,
    `address` VARCHAR(500) NULL,
    `introduction` TEXT NULL,
    `campus_images` JSON NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` ENUM('PLATFORM_ADMIN', 'ORG_ADMIN', 'CAMPUS_ADMIN', 'COUNSELOR', 'TEACHER', 'STAFF', 'PARENT', 'STUDENT') NOT NULL,
    `name` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `roles_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NULL,
    `role_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(30) NOT NULL,
    `password_hash` VARCHAR(191) NOT NULL,
    `position` VARCHAR(191) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_organization_id_phone_key`(`organization_id`, `phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `parents` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(30) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `parents_organization_id_idx`(`organization_id`),
    UNIQUE INDEX `parents_organization_id_phone_key`(`organization_id`, `phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `teachers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `title` VARCHAR(191) NULL,
    `introduction` TEXT NULL,

    UNIQUE INDEX `teachers_user_id_key`(`user_id`),
    INDEX `teachers_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `courses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `age_min` INTEGER NULL,
    `age_max` INTEGER NULL,
    `introduction` TEXT NULL,
    `total_lessons` INTEGER NOT NULL DEFAULT 0,
    `price` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'PUBLISHED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `courses_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `activities` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `cover` VARCHAR(500) NULL,
    `introduction` TEXT NULL,
    `advantages` TEXT NULL,
    `teacher_intro` TEXT NULL,
    `campus_info` TEXT NULL,
    `contact_phone` VARCHAR(191) NULL,
    `public_slug` VARCHAR(191) NOT NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'DRAFT',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `activities_public_slug_key`(`public_slug`),
    INDEX `activities_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `leads` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `parent_id` INTEGER NOT NULL,
    `activity_id` INTEGER NULL,
    `child_name` VARCHAR(191) NOT NULL,
    `child_age` INTEGER NULL,
    `english_level` VARCHAR(191) NULL,
    `status` ENUM('NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIAL_COMPLETED', 'WON', 'LOST') NOT NULL DEFAULT 'NEW',
    `next_follow_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `leads_organization_id_status_idx`(`organization_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lead_follow_records` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `lead_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `content` TEXT NOT NULL,
    `followed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `next_follow_at` DATETIME(3) NULL,

    INDEX `lead_follow_records_organization_id_lead_id_idx`(`organization_id`, `lead_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trial_appointments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `lead_id` INTEGER NOT NULL,
    `course_id` INTEGER NULL,
    `teacher_id` INTEGER NULL,
    `scheduled_at` DATETIME(3) NOT NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW') NOT NULL DEFAULT 'PENDING',
    `remark` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `trial_appointments_organization_id_scheduled_at_idx`(`organization_id`, `scheduled_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `questions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `category` ENUM('LETTERS', 'PHONICS', 'VOCABULARY', 'READING') NOT NULL,
    `education_stage` ENUM('PRIMARY', 'JUNIOR', 'SENIOR') NOT NULL DEFAULT 'PRIMARY',
    `type` ENUM('SINGLE_CHOICE', 'TRUE_FALSE') NOT NULL,
    `stem` TEXT NOT NULL,
    `options_json` JSON NULL,
    `correct_answer` TEXT NOT NULL,
    `score` INTEGER NOT NULL DEFAULT 5,
    `explanation` TEXT NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'PUBLISHED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `questions_organization_id_category_idx`(`organization_id`, `category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tests` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `education_stage` ENUM('PRIMARY', 'JUNIOR', 'SENIOR') NOT NULL DEFAULT 'PRIMARY',
    `description` TEXT NULL,
    `duration_minutes` INTEGER NOT NULL DEFAULT 20,
    `total_score` INTEGER NOT NULL DEFAULT 100,
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'DRAFT',
    `public_slug` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `tests_public_slug_key`(`public_slug`),
    INDEX `tests_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `test_questions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `test_id` INTEGER NOT NULL,
    `question_id` INTEGER NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `test_questions_organization_id_test_id_question_id_key`(`organization_id`, `test_id`, `question_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `test_results` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `test_id` INTEGER NOT NULL,
    `student_id` INTEGER NULL,
    `lead_id` INTEGER NULL,
    `student_name` VARCHAR(191) NOT NULL,
    `education_stage` ENUM('PRIMARY', 'JUNIOR', 'SENIOR') NOT NULL DEFAULT 'PRIMARY',
    `answers_json` JSON NOT NULL,
    `score` INTEGER NOT NULL,
    `max_score` INTEGER NOT NULL DEFAULT 100,
    `percentage` INTEGER NOT NULL DEFAULT 0,
    `level` VARCHAR(191) NOT NULL,
    `recommended_course` VARCHAR(191) NULL,
    `report_json` JSON NULL,
    `submitted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `test_results_organization_id_test_id_idx`(`organization_id`, `test_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `students` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `parent_id` INTEGER NULL,
    `name` VARCHAR(191) NOT NULL,
    `gender` ENUM('MALE', 'FEMALE', 'UNKNOWN') NOT NULL DEFAULT 'UNKNOWN',
    `age` INTEGER NULL,
    `parent_phone` VARCHAR(191) NOT NULL,
    `enrolled_at` DATETIME(3) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `students_organization_id_name_idx`(`organization_id`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_courses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `student_id` INTEGER NOT NULL,
    `course_id` INTEGER NOT NULL,
    `joined_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',

    UNIQUE INDEX `student_courses_organization_id_student_id_course_id_key`(`organization_id`, `student_id`, `course_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `learning_reports` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `student_id` INTEGER NOT NULL,
    `teacher_id` INTEGER NOT NULL,
    `course_id` INTEGER NULL,
    `learning_content` TEXT NOT NULL,
    `classroom_performance` TEXT NOT NULL,
    `homework_completion` TEXT NOT NULL,
    `teacher_advice` TEXT NOT NULL,
    `share_token` VARCHAR(191) NULL,
    `published_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `learning_reports_share_token_key`(`share_token`),
    INDEX `learning_reports_organization_id_student_id_idx`(`organization_id`, `student_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `operation_logs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `user_id` INTEGER NULL,
    `module` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `target_id` VARCHAR(191) NULL,
    `detail_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `operation_logs_organization_id_created_at_idx`(`organization_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `campuses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `address` VARCHAR(500) NULL,
    `phone` VARCHAR(30) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `campuses_organization_id_status_idx`(`organization_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `organization_assessment_configs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `enabled_modules_json` JSON NOT NULL,
    `default_lesson_unit` INTEGER NOT NULL DEFAULT 2,
    `default_total_lessons` INTEGER NOT NULL DEFAULT 48,
    `module_weights_json` JSON NOT NULL,
    `module_limits_json` JSON NOT NULL,
    `report_share_expire_days` INTEGER NOT NULL DEFAULT 30,
    `assessment_enabled` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `organization_assessment_configs_organization_id_key`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_activities` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `campus_id` INTEGER NULL,
    `assessment_template_id` INTEGER NOT NULL,
    `owner_user_id` INTEGER NULL,
    `title` VARCHAR(191) NOT NULL,
    `subtitle` VARCHAR(191) NULL,
    `cover_url` VARCHAR(500) NULL,
    `description` TEXT NULL,
    `activity_code` VARCHAR(191) NOT NULL,
    `stages_json` JSON NOT NULL,
    `grades_json` JSON NULL,
    `start_at` DATETIME(3) NULL,
    `end_at` DATETIME(3) NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'PAUSED', 'ENDED') NOT NULL DEFAULT 'DRAFT',
    `require_phone` BOOLEAN NOT NULL DEFAULT true,
    `require_sms_verification` BOOLEAN NOT NULL DEFAULT false,
    `allow_repeat` BOOLEAN NOT NULL DEFAULT false,
    `repeat_interval_days` INTEGER NOT NULL DEFAULT 30,
    `auto_create_lead` BOOLEAN NOT NULL DEFAULT true,
    `default_lead_owner_id` INTEGER NULL,
    `report_visibility` ENUM('DIRECT', 'AFTER_BOOKING', 'INTERNAL') NOT NULL DEFAULT 'DIRECT',
    `share_title` VARCHAR(191) NULL,
    `share_description` VARCHAR(191) NULL,
    `share_image_url` VARCHAR(500) NULL,
    `created_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `assessment_activities_activity_code_key`(`activity_code`),
    INDEX `assessment_activities_organization_id_status_idx`(`organization_id`, `status`),
    INDEX `assessment_activities_organization_id_campus_id_idx`(`organization_id`, `campus_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_dimensions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `counts_toward_score` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'PUBLISHED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `assessment_dimensions_organization_id_code_key`(`organization_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_knowledge_points` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `dimension_id` INTEGER NOT NULL,
    `stage` ENUM('PRIMARY_LOWER', 'PRIMARY_UPPER', 'JUNIOR', 'SENIOR') NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `parent_id` INTEGER NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'PUBLISHED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `assessment_knowledge_points_organization_id_dimension_id_sta_idx`(`organization_id`, `dimension_id`, `stage`),
    UNIQUE INDEX `assessment_knowledge_points_organization_id_code_key`(`organization_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_questions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `source` ENUM('PLATFORM_PUBLIC', 'ORG_PRIVATE') NOT NULL DEFAULT 'ORG_PRIVATE',
    `stage` ENUM('PRIMARY_LOWER', 'PRIMARY_UPPER', 'JUNIOR', 'SENIOR') NOT NULL,
    `grade_min` INTEGER NULL,
    `grade_max` INTEGER NULL,
    `dimension_id` INTEGER NOT NULL,
    `knowledge_point_id` INTEGER NULL,
    `type` ENUM('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'IMAGE_CHOICE', 'AUDIO_CHOICE', 'ORDERING', 'FILL_BLANK', 'READING_GROUP', 'QUESTIONNAIRE', 'MANUAL_RATING', 'AUDIO_UPLOAD') NOT NULL,
    `difficulty` INTEGER NOT NULL DEFAULT 3,
    `stem` TEXT NOT NULL,
    `image_url` VARCHAR(500) NULL,
    `audio_url` VARCHAR(500) NULL,
    `reading_material` TEXT NULL,
    `correct_answer_json` JSON NULL,
    `explanation` TEXT NULL,
    `score` INTEGER NOT NULL DEFAULT 5,
    `suggested_seconds` INTEGER NOT NULL DEFAULT 45,
    `counts_toward_score` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'DRAFT',
    `created_by` INTEGER NULL,
    `review_status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'DRAFT',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `assessment_questions_organization_id_stage_dimension_id_diff_idx`(`organization_id`, `stage`, `dimension_id`, `difficulty`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_question_options` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `question_id` INTEGER NOT NULL,
    `option_key` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `image_url` VARCHAR(500) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `assessment_question_options_organization_id_question_id_opti_key`(`organization_id`, `question_id`, `option_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_templates` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `source` ENUM('PLATFORM_PUBLIC', 'ORG_PRIVATE') NOT NULL DEFAULT 'ORG_PRIVATE',
    `name` VARCHAR(191) NOT NULL,
    `type` ENUM('QUICK', 'DEEP') NOT NULL DEFAULT 'QUICK',
    `stage` ENUM('PRIMARY_LOWER', 'PRIMARY_UPPER', 'JUNIOR', 'SENIOR') NOT NULL,
    `grade_min` INTEGER NULL,
    `grade_max` INTEGER NULL,
    `estimated_minutes` INTEGER NOT NULL DEFAULT 15,
    `total_questions` INTEGER NOT NULL DEFAULT 20,
    `total_score` INTEGER NOT NULL DEFAULT 100,
    `random_questions` BOOLEAN NOT NULL DEFAULT false,
    `fixed_order` BOOLEAN NOT NULL DEFAULT true,
    `random_options` BOOLEAN NOT NULL DEFAULT false,
    `allow_previous` BOOLEAN NOT NULL DEFAULT true,
    `allow_skip` BOOLEAN NOT NULL DEFAULT false,
    `show_progress` BOOLEAN NOT NULL DEFAULT true,
    `show_remaining_time` BOOLEAN NOT NULL DEFAULT false,
    `show_instant_result` BOOLEAN NOT NULL DEFAULT false,
    `show_explanation` BOOLEAN NOT NULL DEFAULT false,
    `allow_repeat` BOOLEAN NOT NULL DEFAULT false,
    `dimension_config_json` JSON NOT NULL,
    `difficulty_config_json` JSON NULL,
    `report_rule_id` INTEGER NULL,
    `scoring_rule_id` INTEGER NULL,
    `learning_plan_template_id` INTEGER NULL,
    `version` VARCHAR(191) NOT NULL DEFAULT '1.0',
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'DRAFT',
    `created_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `assessment_templates_organization_id_stage_status_idx`(`organization_id`, `stage`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_template_questions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `template_id` INTEGER NOT NULL,
    `question_id` INTEGER NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `score_override` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `assessment_template_questions_organization_id_template_id_qu_key`(`organization_id`, `template_id`, `question_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `activity_id` INTEGER NULL,
    `template_id` INTEGER NOT NULL,
    `student_id` INTEGER NULL,
    `lead_id` INTEGER NULL,
    `session_code` VARCHAR(191) NOT NULL,
    `student_profile_json` JSON NOT NULL,
    `parent_profile_json` JSON NOT NULL,
    `channel_code` VARCHAR(191) NULL,
    `status` ENUM('PROFILE_PENDING', 'IN_PROGRESS', 'SUBMITTED', 'SCORED', 'REPORT_READY', 'CANCELLED') NOT NULL DEFAULT 'PROFILE_PENDING',
    `started_at` DATETIME(3) NULL,
    `submitted_at` DATETIME(3) NULL,
    `duration_seconds` INTEGER NOT NULL DEFAULT 0,
    `raw_score` INTEGER NOT NULL DEFAULT 0,
    `standardized_score` INTEGER NOT NULL DEFAULT 0,
    `ability_level` VARCHAR(191) NULL,
    `scoring_rule_version` VARCHAR(191) NOT NULL DEFAULT '1.0',
    `template_version` VARCHAR(191) NOT NULL DEFAULT '1.0',
    `last_question_id` INTEGER NULL,
    `submitted_fingerprint` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `assessment_sessions_session_code_key`(`session_code`),
    INDEX `assessment_sessions_organization_id_status_created_at_idx`(`organization_id`, `status`, `created_at`),
    INDEX `assessment_sessions_organization_id_lead_id_idx`(`organization_id`, `lead_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_answers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `session_id` INTEGER NOT NULL,
    `question_id` INTEGER NOT NULL,
    `answer_json` JSON NOT NULL,
    `is_correct` BOOLEAN NULL,
    `score` DECIMAL(8, 2) NOT NULL DEFAULT 0,
    `duration_seconds` INTEGER NOT NULL DEFAULT 0,
    `answered_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `assessment_answers_organization_id_session_id_question_id_key`(`organization_id`, `session_id`, `question_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_dimension_scores` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `session_id` INTEGER NOT NULL,
    `dimension_id` INTEGER NOT NULL,
    `raw_score` DECIMAL(8, 2) NOT NULL DEFAULT 0,
    `max_score` DECIMAL(8, 2) NOT NULL DEFAULT 0,
    `score_rate` INTEGER NOT NULL DEFAULT 0,
    `level_code` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `assessment_dimension_scores_organization_id_session_id_dimen_key`(`organization_id`, `session_id`, `dimension_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_reports` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `session_id` INTEGER NOT NULL,
    `share_code` VARCHAR(191) NOT NULL,
    `share_expires_at` DATETIME(3) NULL,
    `parent_report_json` JSON NOT NULL,
    `teacher_report_json` JSON NOT NULL,
    `manual_comment` TEXT NULL,
    `teaching_focus` TEXT NULL,
    `viewed_at` DATETIME(3) NULL,
    `published_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `assessment_reports_session_id_key`(`session_id`),
    UNIQUE INDEX `assessment_reports_share_code_key`(`share_code`),
    INDEX `assessment_reports_organization_id_created_at_idx`(`organization_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `learning_plan_templates` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `stage` ENUM('PRIMARY_LOWER', 'PRIMARY_UPPER', 'JUNIOR', 'SENIOR') NOT NULL,
    `grade_min` INTEGER NULL,
    `grade_max` INTEGER NULL,
    `level_codes_json` JSON NOT NULL,
    `suggested_weeks` INTEGER NOT NULL DEFAULT 24,
    `default_total_lessons` INTEGER NOT NULL DEFAULT 48,
    `weekly_lessons` INTEGER NOT NULL DEFAULT 2,
    `daily_practice_minutes` INTEGER NOT NULL DEFAULT 20,
    `lesson_unit` INTEGER NOT NULL DEFAULT 2,
    `stage_config_json` JSON NOT NULL,
    `default_goals_json` JSON NOT NULL,
    `parent_note` TEXT NULL,
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'DRAFT',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `learning_plan_templates_organization_id_stage_status_idx`(`organization_id`, `stage`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `learning_plan_template_modules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `template_id` INTEGER NOT NULL,
    `module_code` VARCHAR(191) NOT NULL,
    `module_name` VARCHAR(191) NOT NULL,
    `dimension_codes_json` JSON NOT NULL,
    `base_weight` INTEGER NOT NULL DEFAULT 0,
    `min_lessons` INTEGER NOT NULL DEFAULT 0,
    `max_percent` INTEGER NOT NULL DEFAULT 100,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `learning_plan_template_modules_organization_id_template_id_m_key`(`organization_id`, `template_id`, `module_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_learning_plans` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `session_id` INTEGER NOT NULL,
    `student_id` INTEGER NULL,
    `lead_id` INTEGER NULL,
    `template_id` INTEGER NULL,
    `name` VARCHAR(191) NOT NULL,
    `current_level` VARCHAR(191) NOT NULL,
    `suggested_weeks` INTEGER NOT NULL,
    `total_lessons` INTEGER NOT NULL,
    `weekly_lessons` INTEGER NOT NULL,
    `daily_practice_minutes` INTEGER NOT NULL,
    `weaknesses_json` JSON NOT NULL,
    `teaching_advice_json` JSON NOT NULL,
    `suggested_retest_at` DATETIME(3) NULL,
    `teacher_comment` TEXT NULL,
    `start_at` DATETIME(3) NULL,
    `end_at` DATETIME(3) NULL,
    `status` ENUM('AUTO_GENERATED', 'PENDING_TEACHER', 'PENDING_REVIEW', 'PUBLISHED', 'ACCEPTED', 'CONVERTED', 'VOID') NOT NULL DEFAULT 'AUTO_GENERATED',
    `published_at` DATETIME(3) NULL,
    `created_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `student_learning_plans_organization_id_status_created_at_idx`(`organization_id`, `status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_learning_plan_modules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `plan_id` INTEGER NOT NULL,
    `module_code` VARCHAR(191) NOT NULL,
    `module_name` VARCHAR(191) NOT NULL,
    `lessons` INTEGER NOT NULL DEFAULT 0,
    `percent` INTEGER NOT NULL DEFAULT 0,
    `locked` BOOLEAN NOT NULL DEFAULT false,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `source_score_rate` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `student_learning_plan_modules_organization_id_plan_id_module_key`(`organization_id`, `plan_id`, `module_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_learning_plan_stages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `plan_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `percent` INTEGER NOT NULL,
    `lessons` INTEGER NOT NULL,
    `goals_json` JSON NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `student_learning_plan_stages_organization_id_plan_id_idx`(`organization_id`, `plan_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_report_rules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `condition_json` JSON NOT NULL,
    `parent_copy` TEXT NOT NULL,
    `teacher_copy` TEXT NULL,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `version` VARCHAR(191) NOT NULL DEFAULT '1.0',
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'PUBLISHED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `assessment_report_rules_organization_id_status_priority_idx`(`organization_id`, `status`, `priority`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_scoring_rules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `stage` ENUM('PRIMARY_LOWER', 'PRIMARY_UPPER', 'JUNIOR', 'SENIOR') NOT NULL,
    `level_rules_json` JSON NOT NULL,
    `core_limits_json` JSON NULL,
    `version` VARCHAR(191) NOT NULL DEFAULT '1.0',
    `status` ENUM('DRAFT', 'PUBLISHED', 'DISABLED') NOT NULL DEFAULT 'PUBLISHED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `assessment_scoring_rules_organization_id_stage_status_idx`(`organization_id`, `stage`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_operation_logs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `user_id` INTEGER NULL,
    `module` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `target_id` VARCHAR(191) NULL,
    `detail_json` JSON NULL,
    `ip_address` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `assessment_operation_logs_organization_id_created_at_idx`(`organization_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `teachers` ADD CONSTRAINT `teachers_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leads` ADD CONSTRAINT `leads_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `parents`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leads` ADD CONSTRAINT `leads_activity_id_fkey` FOREIGN KEY (`activity_id`) REFERENCES `activities`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lead_follow_records` ADD CONSTRAINT `lead_follow_records_lead_id_fkey` FOREIGN KEY (`lead_id`) REFERENCES `leads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `students` ADD CONSTRAINT `students_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `parents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
