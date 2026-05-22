const fs = require('fs');

// 健保署藥品主檔格式模擬 (Health17 / H_NHI_DRUG)
// 欄位：藥品代碼(10碼), 藥品名稱(中/英文), 藥理分類代碼(ATC), 單位, 單價
// 健保署藥品主檔格式模擬 + 疾管署 NIDSS 傳染病趨勢
// 資料參考：https://nidss.cdc.gov.tw/Home/Index (流感、腸病毒、腹瀉、登革熱、COVID-19)
const baseDrugs = [
    { code: 'A059591100', name: '克流感膠囊 (Tamiflu) - 流感', atc: 'J05AH02', unit: '膠囊', price: 950 },
    { code: 'B023245100', name: '普拿疼止痛錠 (Panadol) - 登革熱/一般退燒', atc: 'N02BE01', unit: '錠', price: 15 },
    { code: 'C054890100', name: '樂必寧膠囊 (Loperamide) - 腹瀉', atc: 'A07DA03', unit: '膠囊', price: 20 },
    { code: 'D045980100', name: '伊普芬液 (Ibuprofen) - 腸病毒退燒', atc: 'M01AE01', unit: '瓶', price: 120 },
    { code: 'E060800100', name: '倍拉維 (Paxlovid) - COVID-19', atc: 'J05AE30', unit: '盒', price: 20000 },
];

// 模擬生成 50 筆擴充藥品庫存資料
const generateInventory = () => {
    let inventory = [];
    baseDrugs.forEach(drug => {
        // 隨機產生 3 批不同效期的庫存
        for(let i=0; i<3; i++) {
            let daysToExpiry = Math.floor(Math.random() * 365) - 30; // -30 到 335天 (可能有已過期或即期品)
            let expiryDate = new Date();
            expiryDate.setDate(expiryDate.getDate() + daysToExpiry);
            
            inventory.push({
                drugCode: drug.code,
                name: drug.name,
                atcCode: drug.atc,
                batchNo: `B${Math.floor(Math.random() * 90000) + 10000}`,
                expiryDate: expiryDate.toISOString().split('T')[0],
                stockA: Math.floor(Math.random() * 100),
                stockB: Math.floor(Math.random() * 100),
                stockC: Math.floor(Math.random() * 50),
                price: drug.price,
                rxOnly: Math.random() > 0.3
            });
        }
    });
    return inventory;
};

// 模擬產生過去兩年的每月報廢率與缺藥次數 (供 Dashboard 使用)
const generateKPIs = () => {
    let kpiData = [];
    const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
    
    months.forEach((month, idx) => {
        // 去年報廢率通常較高
        let lastYearScrap = (Math.random() * 5 + 8).toFixed(1); // 8% - 13%
        // 今年導入系統後報廢率下降
        let thisYearScrap = (lastYearScrap * (0.5 + Math.random() * 0.2)).toFixed(1); // 4% - 8%
        
        // 缺藥次數
        let shortageCount = Math.floor(Math.random() * 15 + 5);
        if(idx >= 10 || idx <= 1) shortageCount += 10; // 冬季缺藥次數增加
        
        // NIDSS 季節性傳染病趨勢模擬 (根據 CDC 資料庫特性)
        // 流感 (冬季高峰：12月-3月)
        let fluCases = (idx >= 11 || idx <= 2) ? Math.floor(Math.random() * 8000 + 12000) : Math.floor(Math.random() * 1000 + 2000); 
        // 腸病毒 (夏季/開學高峰：5月-9月)
        let enterovirusCases = (idx >= 4 && idx <= 8) ? Math.floor(Math.random() * 5000 + 8000) : Math.floor(Math.random() * 500 + 1000);
        // 腹瀉 (諾羅冬季、腸炎夏季，全年皆有，節慶後高峰)
        let diarrheaCases = (idx === 0 || idx === 1 || idx === 8) ? Math.floor(Math.random() * 15000 + 20000) : Math.floor(Math.random() * 8000 + 10000);
        // 登革熱 (夏秋高峰：7月-11月)
        let dengueCases = (idx >= 6 && idx <= 10) ? Math.floor(Math.random() * 300 + 500) : Math.floor(Math.random() * 10 + 20);

        kpiData.push({
            month: month,
            lastYearScrapRate: parseFloat(lastYearScrap),
            thisYearScrapRate: parseFloat(thisYearScrap),
            shortageTimes: shortageCount,
            flu: fluCases,
            enterovirus: enterovirusCases,
            diarrhea: diarrheaCases,
            dengue: dengueCases
        });
    });
    return kpiData;
};

const main = () => {
    const inventoryData = generateInventory();
    const kpiData = generateKPIs();
    
    const output = {
        metaData: {
            source: "衛生福利部疾病管制署 NIDSS 傳染病統計資料查詢系統 & Health17 (H_NHI_DRUG) 格式模擬",
            description: "資料包含流感、腸病毒、腹瀉、登革熱與 COVID-19 之季節性用藥趨勢",
            generatedAt: new Date().toISOString()
        },
        inventory: inventoryData,
        monthlyKPIs: kpiData
    };
    
    fs.writeFileSync('mock_nhi_data.json', JSON.stringify(output, null, 2));
    console.log("✅ 成功生成符合健保格式的模擬資料：mock_nhi_data.json");
};

main();
