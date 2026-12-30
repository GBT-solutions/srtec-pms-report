CREATE DATABASE IF NOT EXISTS `SRTEC_P4_CLOUD_PMS_TEST` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `SRTEC_P4_CLOUD_PMS_TEST`;

SET FOREIGN_KEY_CHECKS = 0;

-- Table: Data_Login_Computer
DROP TABLE IF EXISTS `Data_Login_Computer`;
CREATE TABLE `Data_Login_Computer` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `Session_ID` BIGINT NOT NULL,
    `LogIn_DTM` DATETIME NOT NULL,
    `LogOut_DTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL,
    `User_ID` SMALLINT NOT NULL,
    `Computer_ID` SMALLINT NOT NULL,
    `Computer_App_Version` DECIMAL(4, 2) NOT NULL,
    KEY `idx_Data_Login_Computer_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Data_Login_Gate
DROP TABLE IF EXISTS `Data_Login_Gate`;
CREATE TABLE `Data_Login_Gate` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `LogIn_DTM` DATETIME NOT NULL,
    `LogOut_DTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL,
    `User_ID` SMALLINT NOT NULL,
    `Gate_ID` SMALLINT NOT NULL,
    `Gate_App_Version` DECIMAL(4, 2) NOT NULL,
    `Gate_Direction` TINYINT UNSIGNED NOT NULL,
    `Pending_Count` INT NOT NULL,
    `Battery` TINYINT UNSIGNED NOT NULL,
    `Network` TINYINT UNSIGNED NOT NULL,
    KEY `idx_Data_Login_Gate_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Data_Status_Computer
DROP TABLE IF EXISTS `Data_Status_Computer`;
CREATE TABLE `Data_Status_Computer` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `Status_DTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL,
    `User_ID` SMALLINT NOT NULL,
    `Computer_SN` VARCHAR(36) NOT NULL,
    `Computer_App_Version` DECIMAL(4, 2) NOT NULL,
    PRIMARY KEY (`Agency_ID`, `Computer_SN`),
    KEY `idx_Data_Status_Computer_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Data_Status_Gate
DROP TABLE IF EXISTS `Data_Status_Gate`;
CREATE TABLE `Data_Status_Gate` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `Status_DTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL,
    `User_ID` SMALLINT NOT NULL,
    `Gate_ID` SMALLINT NOT NULL,
    `Gate_App_Version` DECIMAL(4, 2) NOT NULL,
    `Gate_Direction` TINYINT UNSIGNED NOT NULL,
    `Pending_Count` INT NOT NULL,
    `Battery` TINYINT UNSIGNED NOT NULL,
    `Network` TINYINT UNSIGNED NOT NULL,
    PRIMARY KEY (`Agency_ID`, `Gate_ID`),
    KEY `idx_Data_Status_Gate_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Data_Transaction
DROP TABLE IF EXISTS `Data_Transaction`;
CREATE TABLE `Data_Transaction` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `SQL_DTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL,
    `Transaction_ID` VARCHAR(14) NOT NULL,
    `Direction` TINYINT(1) NOT NULL,
    `Vehicle_ID` SMALLINT NOT NULL,
    `Vehicle_No` VARCHAR(13) NULL,
    `Mobile_No` VARCHAR(10) NULL,
    `Transporter_Name` VARCHAR(20) NULL,
    `Remark` VARCHAR(20) NULL,
    `Card_SN` VARCHAR(8) NULL,
    `Entry_Gate_ID` SMALLINT NOT NULL,
    `Entry_Gate_UID` SMALLINT NOT NULL,
    `Entry_Gate_DTM` DATETIME NOT NULL,
    `Exit_Gate_ID` SMALLINT NULL,
    `Exit_Gate_UID` SMALLINT NULL,
    `Exit_Gate_DTM` DATETIME NULL,
    `Parking_Time` INT NOT NULL,
    `Parking_Amount` DECIMAL(7, 2) NOT NULL,
    `Night_Count` SMALLINT NOT NULL,
    `Night_Amount` DECIMAL(7, 2) NOT NULL,
    `C_GST_Amount` DECIMAL(7, 2) NOT NULL,
    `S_GST_Amount` DECIMAL(7, 2) NOT NULL,
    `Round_Off` DECIMAL(2, 2) NOT NULL,
    `Total_Amount` DECIMAL(8, 2) NOT NULL,
    `Transaction_Type` VARCHAR(200) NULL,
    `Remarks` VARCHAR(200) NULL,
    PRIMARY KEY (`Transaction_ID`),
    KEY `idx_Data_Transaction_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Error_Log
DROP TABLE IF EXISTS `Error_Log`;
CREATE TABLE `Error_Log` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `SQL_DTM` DATETIME NOT NULL,
    `SQL_Query` LONGTEXT NULL,
    KEY `idx_Error_Log_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Master_Agency
DROP TABLE IF EXISTS `Master_Agency`;
CREATE TABLE `Master_Agency` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `SQL_MUID` SMALLINT NOT NULL,
    `SQL_MDTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL DEFAULT 1,
    `Agency_Name` VARCHAR(50) NOT NULL,
    `License_Key` CHAR(36) NOT NULL,
    `License_Validity` DATE NOT NULL,
    `Desktop_App_Version` DECIMAL(4, 2) NOT NULL,
    `V3_App_Version` DECIMAL(4, 2) NOT NULL,
    `Registration_Date` DATE NOT NULL,
    `Working_Mode` TINYINT(1) NOT NULL,
    `Offline_Data_Limit` SMALLINT NOT NULL,
    `GPRS_IP_Address` VARCHAR(15) NULL,
    `GPRS_Port` INT NULL,
    `GPRS_APN` VARCHAR(25) NULL,
    `Ticket_Type` TINYINT UNSIGNED NOT NULL,
    `Entry_Print` TINYINT(1) NOT NULL,
    `Search_Bit` TINYINT(1) NOT NULL,
    `Vehicle_No_Format_Bit` TINYINT(1) NOT NULL,
    `Agency_Address` VARCHAR(150) NOT NULL,
    `Agency_Phone_No` VARCHAR(25) NOT NULL,
    `Agency_Fax_No` VARCHAR(25) NULL,
    `Agency_Email` VARCHAR(40) NOT NULL,
    `Agency_Website` VARCHAR(40) NULL,
    `SMTP_Email` VARCHAR(40) NOT NULL,
    `SMTP_Password` VARCHAR(25) NOT NULL,
    `SMTP_Host` VARCHAR(25) NOT NULL,
    `SMTP_Port` INT NOT NULL,
    `CIN_No` VARCHAR(25) NULL,
    `PAN_No` VARCHAR(10) NULL,
    `GST_No` VARCHAR(15) NULL,
    `C_GST` DECIMAL(4, 2) NOT NULL,
    `S_GST` DECIMAL(4, 2) NOT NULL,
    `Receipt_Header_1` VARCHAR(23) NULL,
    `Receipt_Header_2` VARCHAR(23) NULL,
    `Receipt_Header_3` VARCHAR(46) NULL,
    `Receipt_Header_4` VARCHAR(46) NULL,
    `Receipt_Footer_1` VARCHAR(23) NULL,
    `Receipt_Footer_2` VARCHAR(23) NULL,
    `Receipt_Footer_3` VARCHAR(46) NULL,
    `Receipt_Footer_4` VARCHAR(46) NULL,
    `IsActive` TINYINT(1) NOT NULL,
    PRIMARY KEY (`Agency_ID`),
    KEY `idx_Master_Agency_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Master_Computer
DROP TABLE IF EXISTS `Master_Computer`;
CREATE TABLE `Master_Computer` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `SQL_MUID` SMALLINT NOT NULL,
    `SQL_MDTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL,
    `Computer_ID` SMALLINT NOT NULL,
    `Computer_Code` VARCHAR(7) NOT NULL,
    `Computer_SN` VARCHAR(36) NOT NULL,
    `IsActive` TINYINT(1) NOT NULL,
    PRIMARY KEY (`Computer_ID`),
    KEY `idx_Master_Computer_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Master_Gate
DROP TABLE IF EXISTS `Master_Gate`;
CREATE TABLE `Master_Gate` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `SQL_MUID` SMALLINT NOT NULL,
    `SQL_MDTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL,
    `Gate_ID` SMALLINT NOT NULL,
    `Gate_Code` VARCHAR(3) NOT NULL,
    `Gate_Name` VARCHAR(25) NOT NULL,
    `Gate_SN` VARCHAR(15) NOT NULL,
    `Gate_Direction` TINYINT UNSIGNED NOT NULL,
    `IsActive` TINYINT(1) NOT NULL,
    PRIMARY KEY (`Gate_ID`),
    KEY `idx_Master_Gate_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Master_User
DROP TABLE IF EXISTS `Master_User`;
CREATE TABLE `Master_User` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `SQL_MUID` SMALLINT NOT NULL,
    `SQL_MDTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL,
    `User_ID` SMALLINT NOT NULL,
    `User_Type` TINYINT UNSIGNED NOT NULL,
    `User_Name` VARCHAR(25) NOT NULL,
    `User_LoginID` VARCHAR(10) NOT NULL,
    `User_Password` VARCHAR(10) NOT NULL,
    `User_Address` VARCHAR(100) NULL,
    `User_Mobile_No` VARCHAR(10) NULL,
    `User_ID_Proof_No` VARCHAR(25) NULL,
    `User_DoB` DATE NOT NULL,
    `User_Joining_Date` DATE NOT NULL,
    `User_Image` LONGBLOB NULL,
    `User_ID_Proof_Image` LONGBLOB NULL,
    `IsActive` TINYINT(1) NOT NULL,
    PRIMARY KEY (`User_ID`),
    KEY `idx_Master_User_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Master_User_Type
DROP TABLE IF EXISTS `Master_User_Type`;
CREATE TABLE `Master_User_Type` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `SQL_DTM` DATETIME NOT NULL,
    `User_Type` TINYINT UNSIGNED NOT NULL,
    `User_Rights` VARCHAR(25) NOT NULL,
    `IsActive` TINYINT(1) NOT NULL,
    PRIMARY KEY (`User_Type`),
    KEY `idx_Master_User_Type_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: Master_Vehicle
DROP TABLE IF EXISTS `Master_Vehicle`;
CREATE TABLE `Master_Vehicle` (
    `SrNo` BIGINT NOT NULL AUTO_INCREMENT,
    `SQL_MUID` SMALLINT NOT NULL,
    `SQL_MDTM` DATETIME NOT NULL,
    `Agency_ID` TINYINT UNSIGNED NOT NULL,
    `Vehicle_ID` SMALLINT NOT NULL,
    `Vehicle_Code` VARCHAR(3) NOT NULL,
    `Vehicle_Type` VARCHAR(25) NOT NULL,
    `Vehicle_Icon` LONGBLOB NULL,
    `Vehicle_Order_Index` TINYINT UNSIGNED NOT NULL,
    `Vehicle_Number_Ask` TINYINT(1) NOT NULL,
    `Mobile_No_Ask` TINYINT(1) NOT NULL,
    `Transporter_Name_Ask` TINYINT(1) NOT NULL,
    `Remark_Ask` TINYINT(1) NOT NULL,
    `Free_Time` TINYINT UNSIGNED NOT NULL,
    `First_Slot_Time` SMALLINT NOT NULL,
    `First_Slot_Charge` SMALLINT NOT NULL,
    `Second_Slot_Time` SMALLINT NOT NULL,
    `Second_Slot_Charge` SMALLINT NOT NULL,
    `Topup_Bit` TINYINT(1) NOT NULL,
    `Topup_Time` SMALLINT NOT NULL,
    `Topup_Charge` SMALLINT NOT NULL,
    `Night_Bit` TINYINT(1) NOT NULL,
    `Night_Time` TIME NOT NULL,
    `Night_Charge` SMALLINT NOT NULL,
    `IsActive` TINYINT(1) NOT NULL,
    PRIMARY KEY (`Vehicle_ID`),
    KEY `idx_Master_Vehicle_SrNo` (`SrNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
