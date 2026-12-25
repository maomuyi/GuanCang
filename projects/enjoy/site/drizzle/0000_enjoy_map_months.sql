CREATE TABLE `map_months` (
	`month` text PRIMARY KEY NOT NULL,
	`loads` integer NOT NULL,
	`carried` integer DEFAULT 0 NOT NULL,
	`web` integer DEFAULT 0 NOT NULL,
	`mac` integer DEFAULT 0 NOT NULL,
	`ios` integer DEFAULT 0 NOT NULL
);
