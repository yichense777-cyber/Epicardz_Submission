CREATE TABLE `fanaticsSubmissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`firstName` varchar(255) NOT NULL,
	`lastName` varchar(255) NOT NULL,
	`email` varchar(320) NOT NULL,
	`instagram` varchar(255),
	`cardDetails` text NOT NULL,
	`totalEstimatedValue` varchar(255) NOT NULL,
	`itemPhotos` longtext NOT NULL,
	`shippingTrackingNumber` varchar(255) NOT NULL,
	`payoutMethod` varchar(100) NOT NULL,
	`paymentInfo` text NOT NULL,
	`agreedToTerms` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `fanaticsSubmissions_id` PRIMARY KEY(`id`)
);
