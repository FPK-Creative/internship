CREATE TABLE `attendance` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`siswa_id` integer NOT NULL,
	`tipe` text NOT NULL,
	`waktu` integer NOT NULL,
	`latitude` real NOT NULL,
	`longitude` real NOT NULL,
	`jarak_meter` integer NOT NULL,
	`status_valid` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`siswa_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `internships` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`siswa_id` integer NOT NULL,
	`pembimbing_id` integer NOT NULL,
	`office_id` integer,
	`perusahaan` text NOT NULL,
	`posisi` text,
	`tanggal_mulai` text NOT NULL,
	`tanggal_selesai` text NOT NULL,
	`target_jam` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`siswa_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pembimbing_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`office_id`) REFERENCES `offices`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `logbook_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`siswa_id` integer NOT NULL,
	`tanggal` text NOT NULL,
	`jam_mulai` text,
	`jam_selesai` text,
	`kegiatan` text NOT NULL,
	`kendala` text,
	`solusi` text,
	`output` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`disetujui_oleh` integer,
	`disetujui_pada` integer,
	`catatan_revisi` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`siswa_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`disetujui_oleh`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `offices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nama` text NOT NULL,
	`alamat` text,
	`latitude` real NOT NULL,
	`longitude` real NOT NULL,
	`radius_meter` integer DEFAULT 100 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nama` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`peran` text NOT NULL,
	`sekolah` text,
	`perusahaan` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);