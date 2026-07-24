ALTER TABLE `student_attendance_records`
  ADD COLUMN `teacher_id` INTEGER NULL AFTER `course_account_id`,
  ADD INDEX `student_attendance_records_organization_id_teacher_id_attendance_date_idx` (`organization_id`, `teacher_id`, `attendance_date`);

ALTER TABLE `course_hour_transactions`
  ADD COLUMN `course_id` INTEGER NULL AFTER `student_id`,
  ADD INDEX `course_hour_transactions_organization_id_course_id_created_at_idx` (`organization_id`, `course_id`, `created_at`);

UPDATE `student_attendance_records` a
JOIN `class_schedules` s ON s.`id` = a.`schedule_id` AND s.`organization_id` = a.`organization_id`
SET a.`teacher_id` = s.`teacher_id`
WHERE a.`teacher_id` IS NULL;

UPDATE `course_hour_transactions` t
JOIN `student_course_accounts` a ON a.`id` = t.`account_id` AND a.`organization_id` = t.`organization_id`
SET t.`course_id` = a.`course_id`
WHERE t.`course_id` IS NULL;
