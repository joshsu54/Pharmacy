CREATE DATABASE IF NOT EXISTS smart_pharma_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smart_pharma_db;

-- ==========================================
-- 1. 站點與使用者資料表 (Users & Stations)
-- 包含地理坐標(GPS)與營運狀態，供 AI 物流路線規劃使用
-- ==========================================
CREATE TABLE stations (
    station_code VARCHAR(10) PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    latitude DECIMAL(10, 6) COMMENT 'GPS緯度',
    longitude DECIMAL(10, 6) COMMENT 'GPS經度',
    operating_hours VARCHAR(100) COMMENT '機構營運時間 (例: 08:00-17:00, 週末休診)',
    contact_person VARCHAR(50) COMMENT '聯絡人',
    phone VARCHAR(20) COMMENT '聯絡電話',
    station_type ENUM('Mothership', 'Frontline', 'Logistics', 'HQ') COMMENT '據點類型：Mothership(補給母艦), Frontline(前線子艦)'
);

INSERT INTO stations (station_code, name, latitude, longitude, operating_hours, contact_person, phone, station_type) VALUES 
('HQ', '桃園市衛生局', NULL, NULL, '08:00-17:00', '王局長', '03-3340935', 'HQ'),
('D', '大溪大藥局', 24.8814, 121.2885, '08:00-21:00 (全年無休)', '林藥師', '03-3881234', 'Mothership'),
('A', '復興區衛生所', 24.8213, 121.3524, '08:00-17:00 (週末休診)', '陳主任', '03-3822325', 'Frontline'),
('B', '三民社區藥局', 24.8398, 121.3458, '09:00-20:00 (週日休)', '李藥師', '03-3821111', 'Frontline'),
('C', '高義巡迴醫療點', 24.6811, 121.3912, '每週三 09:00-12:00', '巡迴醫療團隊', '無固定', 'Frontline'),
('TRUCK', '偏鄉醫療巡迴物流車', NULL, NULL, '依排程派發', '張司機', '0912-345-678', 'Logistics');

CREATE TABLE users (
    user_id VARCHAR(30) PRIMARY KEY,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    station_code VARCHAR(10),
    FOREIGN KEY (station_code) REFERENCES stations(station_code)
);

INSERT INTO users (user_id, password_hash, role, station_code) VALUES 
('admin', 'hash_123', 'admin', 'HQ'),
('daxi_lin', 'hash_123', 'pharmacist', 'D'),
('fuxing_chen', 'hash_123', 'pharmacist', 'A'),
('sanmin_lee', 'hash_123', 'pharmacist', 'B'),
('driver_zhang', 'hash_123', 'driver', 'TRUCK');

-- ==========================================
-- 2. 健保藥品主檔與溫控標籤 (Medicines & Cold Chain)
-- ==========================================
CREATE TABLE medicines (
    drug_code VARCHAR(10) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    atc_code VARCHAR(10),
    price DECIMAL(10,2),
    target_disease VARCHAR(50),
    temperature_req ENUM('Room', 'Cold Chain 2-8°C', 'Frozen -20°C') DEFAULT 'Room' COMMENT '物流溫控條件',
    reorder_unit VARCHAR(10) COMMENT '經濟調度批量單位 (例: 盒, 箱, 瓶)'
);

INSERT INTO medicines (drug_code, name, atc_code, price, target_disease, temperature_req, reorder_unit) VALUES 
('A059591100', '克流感膠囊 (Tamiflu)', 'J05AH02', 950.00, '流感', 'Room', '盒(10顆)'),
('B023245100', '普拿疼止痛錠 (Panadol)', 'N02BE01', 15.00, '登革熱/退燒', 'Room', '箱(50盒)'),
('C054890100', '樂必寧膠囊 (Loperamide)', 'A07DA03', 20.00, '腹瀉', 'Room', '盒(20顆)'),
('D045980100', '伊普芬液 (Ibuprofen)', 'M01AE01', 120.00, '腸病毒', 'Room', '瓶'),
('E060800100', '倍拉維 (Paxlovid)', 'J05AE30', 20000.00, 'COVID-19', 'Room', '盒'),
('I012345678', '胰島素注射劑 (Insulin)', 'A10AB01', 800.00, '糖尿病', 'Cold Chain 2-8°C', '盒(5支)');

-- ==========================================
-- 3. 智慧庫存控制參數 (Inventory Control Parameters)
-- 系統自動觸發調撥的靈魂，考量偏鄉交通因素
-- ==========================================
CREATE TABLE inventory_control (
    id INT AUTO_INCREMENT PRIMARY KEY,
    station_code VARCHAR(10),
    drug_code VARCHAR(10),
    safety_stock_level INT COMMENT '安全庫存量(單位: 顆/支/瓶)，低於此自動預警',
    safety_stock_days INT COMMENT '安全庫存天數 (大溪預設3天，復興因天災風險預設14天)',
    max_stock_level INT COMMENT '最高備貨量，避免囤藥過期',
    reorder_quantity INT COMMENT '經濟訂購量/最小調度單位 (每次至少調撥的數量)',
    FOREIGN KEY (station_code) REFERENCES stations(station_code),
    FOREIGN KEY (drug_code) REFERENCES medicines(drug_code)
);

-- 大溪(母艦) 安全天數低，復興(子艦) 安全天數高
INSERT INTO inventory_control (station_code, drug_code, safety_stock_level, safety_stock_days, max_stock_level, reorder_quantity) VALUES 
('D', 'I012345678', 100, 3, 1000, 50), -- 大溪大藥局 (胰島素)
('A', 'I012345678', 50, 14, 200, 10), -- 復興衛生所 (山區防中斷，安全天數 14)
('C', 'I012345678', 10, 14, 50, 5);  -- 高義巡迴點

-- ==========================================
-- 4. 虛擬處方箋憑證 (Prescriptions)
-- ==========================================
CREATE TABLE prescriptions (
    prescription_id VARCHAR(30) PRIMARY KEY COMMENT '虛擬處方箋流水號',
    patient_id VARCHAR(20) NOT NULL COMMENT '病患身分證字號(加密)',
    image_path VARCHAR(255) NOT NULL COMMENT '處方箋翻拍照片雲端路徑',
    upload_time DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO prescriptions (prescription_id, patient_id, image_path) VALUES 
('RX-2026-0522-001', 'H123456***', '/uploads/rx/rx_001.jpg');

-- ==========================================
-- 5. 調撥單與物流動態 (Transfer Requests & Logistics)
-- 包含嚴格的狀態追蹤與冷鏈紀錄
-- ==========================================
CREATE TABLE transfer_requests (
    req_id VARCHAR(20) PRIMARY KEY,
    prescription_id VARCHAR(30) NULL COMMENT '對應的虛擬處方箋憑證(選填)',
    from_station VARCHAR(10),
    to_station VARCHAR(10),
    drug_code VARCHAR(10),
    qty INT,
    status_code ENUM('01_已提出申請', '02_母艦已確認出庫', '03_巡迴車配送中', '04_子艦已簽收') NOT NULL,
    logistics_condition VARCHAR(100) COMMENT '運送過程溫控/避震等紀錄 (例: 4.2°C冷鏈維持正常)',
    request_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    completion_time DATETIME NULL,
    FOREIGN KEY (from_station) REFERENCES stations(station_code),
    FOREIGN KEY (to_station) REFERENCES stations(station_code),
    FOREIGN KEY (drug_code) REFERENCES medicines(drug_code),
    FOREIGN KEY (prescription_id) REFERENCES prescriptions(prescription_id)
);

INSERT INTO transfer_requests (req_id, prescription_id, from_station, to_station, drug_code, qty, status_code, logistics_condition, request_time) VALUES 
('REQ-26001', 'RX-2026-0522-001', 'D', 'A', 'I012345678', 10, '03_巡迴車配送中', '冷鏈溫度紀錄: 4.5°C (正常)', NOW());

-- ==========================================
-- 6. 操作人員數位軌跡與稽核 (Audit & Security Logs)
-- 釐清法律責任，防止管制藥品濫用
-- ==========================================
CREATE TABLE audit_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(30) NOT NULL,
    action_type VARCHAR(50) NOT NULL COMMENT '操作行為 (例: 建立調撥單, 確認出庫, 點收上車, 簽收入庫)',
    target_table VARCHAR(50) NOT NULL COMMENT '被異動的資料表',
    target_id VARCHAR(50) NOT NULL COMMENT '被異動的資料主鍵 (例: REQ-26001)',
    ip_address VARCHAR(45) COMMENT '操作來源 IP',
    action_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- 模擬一筆完整的調撥稽核軌跡 (包含 CWA AI 觸發)
INSERT INTO audit_logs (user_id, action_type, target_table, target_id, ip_address) VALUES 
('system_ai_engine', 'CWA災防連動：自動提升安全庫存至14天', 'inventory_control', 'A, C', '127.0.0.1'),
('fuxing_chen', '建立調撥單 (01_已提出申請)', 'transfer_requests', 'REQ-26001', '192.168.1.101'),
('daxi_lin', '確認出庫 (02_母艦已確認出庫)', 'transfer_requests', 'REQ-26001', '192.168.2.205'),
('driver_zhang', '物流車點收上車 (03_巡迴車配送中)', 'transfer_requests', 'REQ-26001', '10.0.0.15');

-- ==========================================
-- 7. 疾管署 NIDSS 傳染病統計資料 (CDC Disease Stats)
-- ==========================================
CREATE TABLE cdc_disease_stats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    report_month VARCHAR(10),
    disease_name VARCHAR(50),
    case_count INT
);
INSERT INTO cdc_disease_stats (report_month, disease_name, case_count) VALUES 
('1月', '流感', 15000), ('1月', '腸病毒', 800), ('1月', '腹瀉', 22000), ('1月', '登革熱', 15),
('6月', '流感', 1800),  ('6月', '腸病毒', 12000),('6月', '腹瀉', 11000), ('6月', '登革熱', 300);

-- ==========================================
-- 8. 各站點庫存總表 (Inventory)
-- ==========================================
CREATE TABLE inventory (
    id INT AUTO_INCREMENT PRIMARY KEY,
    station_code VARCHAR(10),
    drug_code VARCHAR(10),
    batch_no VARCHAR(20),
    expiry_date DATE,
    stock_qty INT,
    FOREIGN KEY (station_code) REFERENCES stations(station_code),
    FOREIGN KEY (drug_code) REFERENCES medicines(drug_code)
);
INSERT INTO inventory (station_code, drug_code, batch_no, expiry_date, stock_qty) VALUES 
('A', 'A059591100', 'B8472', DATE_ADD(CURDATE(), INTERVAL 15 DAY), 50),
('D', 'I012345678', 'C9001', DATE_ADD(CURDATE(), INTERVAL 300 DAY), 500);

-- ==========================================
-- 9. 交通部中央氣象署 (CWA) 災防天氣警報
-- 用於 AI 判斷是否需要動態調整山區安全庫存天數
-- ==========================================
CREATE TABLE cwa_weather_alerts (
    alert_id INT AUTO_INCREMENT PRIMARY KEY,
    county VARCHAR(20) COMMENT '縣市 (例: 桃園市)',
    town VARCHAR(20) COMMENT '鄉鎮 (例: 復興區)',
    weather_type VARCHAR(20) COMMENT '天候狀況 (例: 大雨特報, 颱風警報)',
    rain_probability INT COMMENT '降雨機率 (%)',
    alert_status ENUM('Active', 'Resolved') DEFAULT 'Active',
    issue_time DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO cwa_weather_alerts (county, town, weather_type, rain_probability, alert_status) VALUES 
('桃園市', '復興區', '大雨特報', 90, 'Active');
