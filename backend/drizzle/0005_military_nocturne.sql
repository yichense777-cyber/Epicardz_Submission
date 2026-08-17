ALTER TABLE `sellerSubmissions` MODIFY COLUMN `country` varchar(255);--> statement-breakpoint
ALTER TABLE `sellerSubmissions` MODIFY COLUMN `address1` text;--> statement-breakpoint
ALTER TABLE `sellerSubmissions` MODIFY COLUMN `city` varchar(255);--> statement-breakpoint
ALTER TABLE `sellerSubmissions` MODIFY COLUMN `state` varchar(255);--> statement-breakpoint
ALTER TABLE `sellerSubmissions` MODIFY COLUMN `postalCode` varchar(50);