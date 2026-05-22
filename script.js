let currentRole = ''; let currentStation = ''; let currentStationName = '';
let dbInventory = []; let dbRequests = []; let tempReserveData = null; 
let tempTransferData = null; // 🌟 暫存調撥資料
let healthChartInstance = null;

const PHARMACY_COORDS = [
    { code: 'A', name: '復興區衛生所', lat: 24.8213, lng: 121.3524 },
    { code: 'B', name: '三民社區藥局', lat: 24.8398, lng: 121.3458 },
    { code: 'C', name: '巴陵醫療站', lat: 24.6811, lng: 121.3912 }
];

function showToast(m, t='success') {
    let c = document.getElementById('toast-container'); if (!c) { c = document.createElement('div'); c.id = 'toast-container'; document.body.appendChild(c); }
    const toast = document.createElement('div'); toast.className = `toast ${t}`;
    toast.innerHTML = `<i class="fa-solid ${t==='success'?'fa-circle-check':(t==='error'?'fa-circle-xmark':'fa-triangle-exclamation')}"></i> <span>${m}</span>`;
    c.appendChild(toast); setTimeout(() => { toast.style.animation = 'fadeOut 0.5s ease forwards'; setTimeout(() => toast.remove(), 500); }, 3500);
}

function getCurrentTime() {
    let d = new Date(); return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; const dLat = (lat2 - lat1) * Math.PI / 180; const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return (R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))).toFixed(1);
}

function processRealGPS() {
    if (!navigator.geolocation) { showToast("瀏覽器不支援定位", "error"); return; }
    showToast("尋找 GPS 座標中...", "warning");
    navigator.geolocation.getCurrentPosition(
        (pos) => { calculateAndRenderDistances(pos.coords.latitude, pos.coords.longitude, "真實定位"); },
        () => { showToast("定位失敗，請用下拉模擬選單示範！", "error"); }
    );
}

function processMockLocation(val) {
    if (!val) return;
    let lat = 0, lng = 0, pName = "";
    if (val === "jiaobanshan") { lat = 24.8194; lng = 121.3541; pName = "角板山"; } 
    else if (val === "sanminV") { lat = 24.8392; lng = 121.3409; pName = "三民老教堂"; } 
    else if (val === "lalashan") { lat = 24.6855; lng = 121.4011; pName = "拉拉山"; }
    calculateAndRenderDistances(lat, lng, `模擬情境 [${pName}]`);
}

function calculateAndRenderDistances(uLat, uLng, mName) {
    const c = document.getElementById('locationResultContainer'); const list = document.getElementById('distanceList');
    if (!c || !list) return; list.innerHTML = '';
    let results = PHARMACY_COORDS.map(p => { return { ...p, distance: parseFloat(haversineDistance(uLat, uLng, p.lat, p.lng)) }; });
    results.sort((a, b) => a.distance - b.distance);
    document.getElementById('recommendationHeader').innerHTML = `<i class="fa-solid fa-wand-magic-sparkles" style="color:var(--secondary-color);"></i> 最佳推薦前往：<span style="color:var(--secondary-color); font-weight:bold;">${results[0].name}</span>`;
    results.forEach((p, idx) => {
        let li = document.createElement('li');
        li.style = `padding: 10px; background:#fff; border-radius:6px; display:flex; justify-content:space-between; align-items:center; border: 1px solid var(--border-color); ${idx === 0 ? 'border-left: 5px solid var(--secondary-color); background:#f4fbf7;' : ''}`;
        li.innerHTML = `<div><span style="font-weight:bold; color:var(--primary-color);">${p.name}</span>${idx===0?'<span class="badge badge-success" style="margin-left:8px;">最近首選</span>':''}</div><span style="font-weight:bold; color:${idx===0?'var(--secondary-color)':'#7f8c8d'};">距離 ${p.distance} km</span>`;
        list.appendChild(li);
    });
    c.style.display = 'block';
}

function doLogin() {
    const user = document.getElementById('loginUser').value.trim(); const pwd = document.getElementById('loginPwd').value;
    if (pwd !== '123') { showToast('密碼錯誤！(打123)', 'error'); return; }
    if (user === 'wang') loginAs('buyer', 'none', '王大明');
    else if (user === 'fuxing') loginAs('pharmacist', 'A', '復興區衛生所');
    else if (user === 'sanmin') loginAs('pharmacist', 'B', '三民社區藥局');
    else if (user === 'baling') loginAs('pharmacist', 'C', '巴陵醫療站');
    else if (user === 'admin') loginAs('admin', 'HQ', '桃園市衛生局');
    else if (user === 'driver') loginAs('driver', 'TRUCK', '物流車隊司機');
    else showToast('查無帳號', 'error');
}

function loginAs(role, sCode, dName) {
    currentRole = role; currentStation = sCode; currentStationName = dName;
    document.getElementById('display-name').innerText = dName;
    document.getElementById('display-role').innerText = role === 'buyer' ? '復興居民' : (role==='pharmacist'?'值班藥師':(role==='driver'?'物流車隊司機':'衛生局主管'));
    document.querySelectorAll('.nav-list .nav-item').forEach(item => { item.classList.contains('role-' + role) ? item.classList.add('show') : item.classList.remove('show'); });
    document.getElementById('login-screen').style.opacity = '0';
    setTimeout(() => { document.getElementById('login-screen').style.visibility = 'hidden'; switchPage(role === 'buyer'?'buyer-dash':(role==='pharmacist'?'pharm-dash':(role==='driver'?'driver-dash':'admin-dash')), '平台主頁'); fetchSystemData(); }, 400);
}

function logout() {
    document.getElementById('loginUser').value = ''; document.getElementById('loginPwd').value = '';
    const ls = document.getElementById('login-screen'); ls.style.visibility = 'visible'; ls.style.opacity = '1';
}

async function fetchSystemData() {
    try {
        const invRes = await fetch('api.jsp?action=getInventory'); 
        let invData = await invRes.json();
        if (!Array.isArray(invData)) throw new Error();
        dbInventory = invData;

        const reqRes = await fetch('api.jsp?action=getRequests'); 
        let reqData = await reqRes.json();
        dbRequests = Array.isArray(reqData) ? reqData : [];
    } catch (e) { 
        console.warn("⚠️ 啟用離線 LocalStorage 備援模式！");
        dbInventory = [
            { id: 'A059591100', name: '克流感膠囊 (Tamiflu)', stockA: 50, stockB: 45, stockC: 30, price: 950, rxOnly: true },
            { id: 'B023245100', name: '普拿疼止痛錠 (Panadol)', stockA: 85, stockB: 60, stockC: 40, price: 15, rxOnly: false },
            { id: 'C054890100', name: '樂必寧膠囊 (Loperamide)', stockA: 40, stockB: 35, stockC: 25, price: 20, rxOnly: false },
            { id: 'D045980100', name: '伊普芬液 (Ibuprofen)', stockA: 20, stockB: 15, stockC: 5, price: 120, rxOnly: false },
            { id: 'E060800100', name: '倍拉維 (Paxlovid)', stockA: 10, stockB: 8, stockC: 2, price: 20000, rxOnly: true }
        ];
        let localReqs = localStorage.getItem('SmartPharma_Reqs');
        dbRequests = localReqs ? JSON.parse(localReqs) : [];
    }

    dbInventory.forEach(item => {
        if (!item.expiryDays) item.expiryDays = Math.floor(Math.random() * 90) + 5;
        if (!item.batch) item.batch = `B${Math.floor(Math.random()*9000)+1000}`;
    });

    updateSystemState();
}

function triggerReservationFlow(itemName, stationCode, isRx) {
    let targetMed = dbInventory.find(m => m.name === itemName);
    let uPrice = targetMed ? targetMed.price : 150;
    tempReserveData = { item: itemName, station: stationCode, unitPrice: uPrice, qty: 1, totalPrice: uPrice };
    
    if (isRx) {
        document.getElementById('nhiModal').style.display = 'flex';
        document.getElementById('nhiSuccessMsg').style.display = 'none';
        setTimeout(() => { document.getElementById('nhiProgressBar').style.width = '100%'; }, 100);
        setTimeout(() => {
            document.getElementById('nhiSuccessMsg').style.display = 'block';
            setTimeout(() => {
                document.getElementById('nhiModal').style.display = 'none'; document.getElementById('nhiProgressBar').style.width = '0%'; showPaymentModal();
            }, 1500); 
        }, 1600);
    } else { showPaymentModal(); }
}

function showPaymentModal() {
    document.getElementById('payItemName').innerText = tempReserveData.item;
    document.getElementById('payItemUnitPrice').innerText = tempReserveData.unitPrice;
    document.getElementById('reserveQtyInput').value = 1;
    document.getElementById('payItemTotalPrice').innerText = tempReserveData.unitPrice;
    
    let localStr = new Date(Date.now() + 8*3600*1000).toISOString().slice(0, 16);
    document.getElementById('pickupTimeInput').value = localStr;
    document.getElementById('paymentModal').style.display = 'flex';
}

function updateTotalPrice() {
    let q = parseInt(document.getElementById('reserveQtyInput').value) || 1;
    if (q < 1) { q = 1; document.getElementById('reserveQtyInput').value = 1; }
    tempReserveData.qty = q;
    tempReserveData.totalPrice = q * tempReserveData.unitPrice;
    document.getElementById('payItemTotalPrice').innerText = tempReserveData.totalPrice;
}

function closePaymentModal() { document.getElementById('paymentModal').style.display = 'none'; }

function processPaymentBranch() {
    let pTime = document.getElementById('pickupTimeInput').value;
    if (!pTime) { showToast("請選取時間！", "warning"); return; }
    updateTotalPrice(); 
    tempReserveData.pickupTime = pTime.replace("T", " ");
    let pMethod = document.querySelector('input[name="payMethod"]:checked').value;
    tempReserveData.payment = pMethod;
    closePaymentModal();
    
    if (pMethod === "信用卡線上刷卡") { document.getElementById('creditCardModal').style.display = 'flex'; } 
    else { tempReserveData.paidStatus = "未支付"; executeReservationAPI(); }
}

function closeCreditCardModal() { document.getElementById('creditCardModal').style.display = 'none'; }
function simulateCardAuthorization() {
    closeCreditCardModal(); document.getElementById('successModal').style.display = 'flex';
    setTimeout(() => { document.getElementById('successModal').style.display = 'none'; tempReserveData.paidStatus = "已支付"; executeReservationAPI(); }, 2000);
}

async function executeReservationAPI() {
    try {
        let fd = new URLSearchParams(); 
        fd.append('action', 'buyerReserve'); fd.append('item', tempReserveData.item); fd.append('station', tempReserveData.station); fd.append('payment', tempReserveData.payment); fd.append('pickupTime', tempReserveData.pickupTime); fd.append('paidStatus', tempReserveData.paidStatus);
        fd.append('qty', tempReserveData.qty); fd.append('price', tempReserveData.totalPrice); 
        await fetch('api.jsp', { method: 'POST', body: fd });
        showToast(`單據鎖定成功！`, 'success'); switchPage('buyer-dash', '民眾領藥首頁'); await fetchSystemData(); 
    } catch (e) { 
        let med = dbInventory.find(m => m.name === tempReserveData.item);
        if(med) {
            if(tempReserveData.station === 'A') med.stockA -= tempReserveData.qty; if(tempReserveData.station === 'B') med.stockB -= tempReserveData.qty; if(tempReserveData.station === 'C') med.stockC -= tempReserveData.qty;
            dbRequests.push({ id: "RES-" + Math.floor(Math.random()*9000 + 1000), from: "民眾", to: tempReserveData.station, item: tempReserveData.item, qty: tempReserveData.qty, status: "待領取", time: getCurrentTime(), payment: tempReserveData.payment, pickupTime: tempReserveData.pickupTime, paidStatus: tempReserveData.paidStatus, price: tempReserveData.totalPrice });
            localStorage.setItem('SmartPharma_Reqs', JSON.stringify(dbRequests));
            showToast(`[離線防護] 訂單存入成功！`, 'success'); switchPage('buyer-dash', '民眾領藥首頁'); updateSystemState();
        }
    }
}

async function apiCompleteReservation(reqId) { try { let fd = new URLSearchParams(); fd.append('action', 'completeReservation'); fd.append('reqId', reqId); await fetch('api.jsp', { method: 'POST', body: fd }); showToast(`發藥結案！`, 'success'); fetchSystemData(); } catch(e){ let r = dbRequests.find(req => req.id === reqId); if(r) r.status = '已發藥結案'; localStorage.setItem('SmartPharma_Reqs', JSON.stringify(dbRequests)); updateSystemState(); } }
async function apiCancelReservation(reqId) { if(!confirm('確認刪除並退回庫存？')) return; try { let fd = new URLSearchParams(); fd.append('action', 'cancelReservation'); fd.append('reqId', reqId); await fetch('api.jsp', { method: 'POST', body: fd }); showToast(`庫存回滾鎖定！`, 'warning'); fetchSystemData(); } catch(e){ let r = dbRequests.find(req => req.id === reqId); if(r) { r.status = '逾期取消'; let m = dbInventory.find(med => med.name === r.item); if(m) { if(r.to==='A')m.stockA += r.qty; if(r.to==='B')m.stockB += r.qty; if(r.to==='C')m.stockC += r.qty; } } localStorage.setItem('SmartPharma_Reqs', JSON.stringify(dbRequests)); updateSystemState(); } }

// 🌟 升級：打開手動調撥選單 (讓藥師自己選要跟誰借)
function openTransferModal(itemName) {
    let med = dbInventory.find(m => m.name === itemName);
    if(!med) return;
    tempTransferData = { item: itemName };
    document.getElementById('transferItemName').innerText = itemName;

    // 動態產生另外兩間藥局的選項按鈕，並顯示他們的剩餘庫存
    let optionsHtml = '';
    if(currentStation !== 'A') {
        let isDefault = (currentStation === 'B' || currentStation === 'C') ? 'checked' : '';
        optionsHtml += `<label class="payment-method"><input type="radio" name="transferTarget" value="A" ${isDefault}><i class="fa-solid fa-hospital" style="color:#3498db;"></i> 復興區衛生所 (剩餘: ${med.stockA} 盒)</label>`;
    }
    if(currentStation !== 'B') {
        let isDefault = (currentStation === 'A') ? 'checked' : '';
        optionsHtml += `<label class="payment-method"><input type="radio" name="transferTarget" value="B" ${isDefault}><i class="fa-solid fa-house-chimney-medical" style="color:#2ecc71;"></i> 三民社區藥局 (剩餘: ${med.stockB} 盒)</label>`;
    }
    if(currentStation !== 'C') {
        optionsHtml += `<label class="payment-method"><input type="radio" name="transferTarget" value="C"><i class="fa-solid fa-house-medical-flag" style="color:#9b59b6;"></i> 巴陵醫療站 (剩餘: ${med.stockC} 盒)</label>`;
    }

    document.getElementById('transferTargetOptions').innerHTML = optionsHtml;
    document.getElementById('transferQtyInput').value = 5; // 預設求救5盒
    document.getElementById('transferModal').style.display = 'flex';
}

function closeTransferModal() {
    document.getElementById('transferModal').style.display = 'none';
}

async function submitTransferRequest() {
    let targetStation = document.querySelector('input[name="transferTarget"]:checked').value;
    let qty = parseInt(document.getElementById('transferQtyInput').value) || 1;
    let targetTime = document.getElementById('transferTargetTime').value;
    let timeStr = targetTime ? targetTime.replace('T', ' ') : '無指定';
    closeTransferModal();

    try {
        let fd = new URLSearchParams();
        fd.append('action', 'addRequest');
        fd.append('from', currentStation);
        fd.append('to', targetStation);
        fd.append('item', tempTransferData.item);
        fd.append('qty', qty);
        fd.append('targetTime', timeStr);
        await fetch('api.jsp', { method: 'POST', body: fd });
        showToast(`成功向站點 ${targetStation} 發出調撥申請單！`, 'success');
        fetchSystemData();
    } catch(e) {
        dbRequests.push({id:"REQ-"+(dbRequests.length+1), from:currentStation, to:targetStation, item:tempTransferData.item, qty:qty, status:"待審核", time:getCurrentTime(), targetTime: timeStr});
        localStorage.setItem('SmartPharma_Reqs', JSON.stringify(dbRequests));
        showToast(`[離線防護] 調撥單建立成功！`, 'success');
        updateSystemState();
    }
}

async function apiApproveRequest(reqId) { try { let fd = new URLSearchParams(); fd.append('action', 'approveRequest'); fd.append('reqId', reqId); await fetch('api.jsp', { method: 'POST', body: fd }); showToast(`調撥出庫成功！`, 'success'); fetchSystemData(); } catch(e){ let r = dbRequests.find(req=>req.id===reqId); if(r) { r.status='已核准並出庫'; let m=dbInventory.find(med=>med.name===r.item); if(m){ if(currentStation==='A')m.stockA-=r.qty; if(currentStation==='B')m.stockB-=r.qty; if(currentStation==='C')m.stockC-=r.qty; if(r.from==='A')m.stockA+=r.qty; if(r.from==='B')m.stockB+=r.qty; if(r.from==='C')m.stockC+=r.qty; } } localStorage.setItem('SmartPharma_Reqs', JSON.stringify(dbRequests)); updateSystemState(); } }
async function apiRejectRequest(reqId) { if(!confirm('確定退回？')) return; try { let fd = new URLSearchParams(); fd.append('action', 'rejectRequest'); fd.append('reqId', reqId); await fetch('api.jsp', { method: 'POST', body: fd }); fetchSystemData(); } catch(e){ let r = dbRequests.find(req=>req.id===reqId); if(r) r.status='已拒絕'; localStorage.setItem('SmartPharma_Reqs', JSON.stringify(dbRequests)); updateSystemState(); } }

function updateSystemState() {
    renderInventoryTable(); renderInboxTable(); renderReservationTable(); renderBuyerOrderTable();
    if (currentRole === 'pharmacist') renderExpiringTable();
    if (currentRole === 'driver') renderDriverTasks();
    if (currentRole === 'admin') { renderAdminCharts(); renderAdminTransferTable(); }
    let myStockField = currentStation === 'A' ? 'stockA' : (currentStation === 'B' ? 'stockB' : 'stockC');
    let urgentCount = dbInventory.filter(item => item[myStockField] < 10).length;
    let todoCount = dbRequests.filter(req => req.to === currentStation && req.status === '待審核' && req.from !== '民眾').length;
    let resCount = dbRequests.filter(req => req.to === currentStation && req.status === '待領取' && req.from === '民眾').length;
    if(document.getElementById('dash-urgent-count')) document.getElementById('dash-urgent-count').innerText = urgentCount;
    if(document.getElementById('dash-todo-count')) document.getElementById('dash-todo-count').innerText = todoCount;
    if(document.getElementById('dash-res-count')) document.getElementById('dash-res-count').innerText = resCount;

    let aiCard = document.getElementById('aiAdjustmentCard'); let aiText = document.getElementById('aiAdjustmentText');
    if (aiCard && aiText && currentRole === 'pharmacist') {
        let futureOrders = dbRequests.filter(req => req.to === currentStation && req.from === '民眾' && req.status === '待領取');
        if (futureOrders.length > 0) {
            aiCard.style.backgroundColor = '#fff0f2'; aiCard.style.borderTop = '4px solid #e74c3c';
            aiText.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color:#e74c3c;"></i> 系統分析偵測：本週共有 <b>${futureOrders.length} 筆</b> 預約排程。<br>為防止缺藥，<b>AI已主動將本店安全備貨量調高 +${futureOrders.length * 5} 盒</b>，並預先向聯合共享鏈發出超前調度排程！`;
        } else {
            aiCard.style.backgroundColor = '#f4fbf7'; aiCard.style.borderTop = '4px solid #27ae60';
            aiText.innerHTML = `<i class="fa-solid fa-circle-check" style="color:#27ae60;"></i> 本週領藥排程與消耗趨勢在安全水位內，庫存係數正常。`;
        }
    }
    const badge = document.getElementById('inbox-badge'); if (badge) { if (todoCount > 0) { badge.innerText = todoCount; badge.style.display = 'inline-block'; } else { badge.style.display = 'none'; } }
    if (currentRole === 'pharmacist') renderHealthChart();
}

function switchPage(pageId, pageTitle) {
    document.querySelectorAll('.page-content').forEach(p => p.classList.remove('active')); document.querySelectorAll('.nav-list .nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById(pageId).classList.add('active'); if (event && event.currentTarget && event.currentTarget.classList) event.currentTarget.classList.add('active'); document.getElementById('header-title').innerText = pageTitle;
}
function filterTable() { renderInventoryTable(); }

// 🌟 升級：藥師端的按鈕改為打開手動調撥選單
function renderInventoryTable() {
    const thead = document.getElementById('inventoryThead');
    const tbody = document.querySelector('#inventoryTable tbody'); 
    if (!tbody || !thead) return; 

    // 動態生成表頭：藥局只能看到自己的，衛生局(admin)看到全部，買家只能看衛生所(A)
    let thHtml = `<tr><th>藥品官方名稱 / 分級</th><th>健保單價</th>`;
    if (currentRole === 'pharmacist') {
        let stationName = currentStation === 'A' ? '衛生所(A)' : (currentStation === 'B' ? '三民藥局(B)' : '巴陵站(C)');
        thHtml += `<th>${stationName}</th>`;
    } else if (currentRole === 'buyer') {
        thHtml += `<th>復興區衛生所(A)</th>`;
    } else {
        thHtml += `<th>衛生所(A)</th><th>三民藥局(B)</th><th>巴陵站(C)</th>`;
    }
    thHtml += `<th>動態流動與預約決策</th></tr>`;
    thead.innerHTML = thHtml;

    tbody.innerHTML = '';
    const kw = document.getElementById('searchInput') ? document.getElementById('searchInput').value.toLowerCase() : '';
    dbInventory.filter(item => item.name.toLowerCase().includes(kw)).forEach(item => {
        let actionBtn = '';
        if (currentRole === 'buyer') {
            actionBtn = `<div style="display:flex; gap:5px;">
                <button class="btn btn-info" style="font-size:0.72rem;padding:4px 6px;" onclick="triggerReservationFlow('${item.name}', 'A', ${item.rxOnly})">預約衛生所</button>
            </div>`;
        } else if (currentRole === 'pharmacist') {
            let myStock = currentStation === 'A' ? item.stockA : (currentStation === 'B' ? item.stockB : item.stockC);
            actionBtn = myStock < 10 
                ? `<button class="btn btn-primary" style="padding:4px 10px;font-size:0.8rem; background:var(--danger-color);" onclick="openTransferModal('${item.name}')"><i class="fa-solid fa-truck-ramp-box"></i> 告急求援</button>` 
                : `<button class="btn btn-primary" style="padding:4px 10px;font-size:0.8rem; background:#7f8c8d;" onclick="openTransferModal('${item.name}')"><i class="fa-solid fa-boxes-stacked"></i> 預先補貨</button>`;
        } else if (currentRole === 'admin') { actionBtn = `<button class="btn btn-primary" style="background:#555;padding:4px 10px;font-size:0.8rem;" onclick="showFlowLog('${item.name}')">審計</button>`; }

        let nameHtml = item.rxOnly ? `<strong>${item.name}</strong> <span class="badge" style="background:#e74c3c; color:white; font-size:0.7rem;">Rx 處方藥</span>` : `<strong>${item.name}</strong> <span class="badge" style="background:#27ae60; color:white; font-size:0.7rem;">OTC 成藥</span>`;
        
        let stockCells = '';
        if (currentRole === 'pharmacist') {
            let myStock = currentStation === 'A' ? item.stockA : (currentStation === 'B' ? item.stockB : item.stockC);
            stockCells = `<td style="${myStock<10?'color:red;font-weight:bold;':''}">${myStock} 盒</td>`;
        } else if (currentRole === 'buyer') {
            stockCells = `<td style="${item.stockA<10?'color:red;font-weight:bold;':''}">${item.stockA} 盒</td>`;
        } else {
            stockCells = `<td style="${item.stockA<10?'color:red;font-weight:bold;':''}">${item.stockA} 盒</td><td style="${item.stockB<10?'color:red;font-weight:bold;':''}">${item.stockB} 盒</td><td style="${item.stockC<10?'color:red;font-weight:bold;':''}">${item.stockC} 盒</td>`;
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${nameHtml}</td><td style="font-weight:bold; color:#2c3e50;">$ ${item.price}</td>${stockCells}<td>${actionBtn}</td>`;
        tbody.appendChild(tr);
    });
}

function renderBuyerOrderTable() {
    const tbody = document.querySelector('#buyerOrderTable tbody'); if (!tbody) return; tbody.innerHTML = '';
    let myOrders = dbRequests.filter(req => req.from === '民眾');
    if (myOrders.length === 0) { tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#aaa; padding: 20px;">您目前尚無雲端慢箋預約紀錄。請至下方查詢藥品並預約。</td></tr>`; return; }
    myOrders.forEach(req => {
        let pName = req.to === 'A' ? '復興區衛生所' : (req.to === 'B' ? '三民社區藥局' : '巴陵醫療站');
        let paidBadge = req.paidStatus === '已支付' ? `<span class="badge badge-success"><i class="fa-solid fa-circle-check"></i> 已線上刷卡付清</span>` : `<span class="badge badge-warning"><i class="fa-solid fa-clock"></i> 待到店現金付款</span>`;
        const tr = document.createElement('tr');
        tr.innerHTML = `<td><span class="badge" style="background:#ddd;color:#333;">${req.id}</span></td><td><b>${pName}</b></td><td><strong>${req.item}</strong> (x${req.qty})</td><td style="color:#2c3e50; font-weight:600;">${req.pickupTime}</td><td style="font-weight:bold; color:var(--danger-color);">$ ${req.price}</td><td>${paidBadge}</td>`;
        tbody.appendChild(tr);
    });
}

function renderReservationTable() {
    const tbody = document.querySelector('#reservationTable tbody'); if (!tbody) return; tbody.innerHTML = '';
    let myRes = dbRequests.filter(req => req.to === currentStation && req.from === '民眾');
    if(myRes.length === 0) { tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#aaa;">當前無居民線上保留單。</td></tr>`; return; }
    myRes.forEach(req => {
        let actionCell = req.status === '待領取' 
            ? `<div style="display:flex; gap:6px;"><button class="btn btn-success" style="padding:4px 8px; font-size:0.78rem;" onclick="apiCompleteReservation('${req.id}')">確認給藥</button><button class="btn" style="background:var(--danger-color);color:white; padding:4px 8px; font-size:0.78rem;" onclick="apiCancelReservation('${req.id}')">刪除(回補)</button></div>`
            : `<span style="color:#aaa; font-weight:bold;"><i class="fa-solid fa-check-double"></i> ${req.status}</span>`;
        let paidBadge = req.paidStatus === '已支付' ? `<span class="badge badge-success">已支付</span>` : `<span class="badge badge-danger">未支付 (需現場收現)</span>`;
        const tr = document.createElement('tr');
        tr.innerHTML = `<td style="font-weight:600; color:var(--primary-color);">${req.pickupTime}</td><td><b>王大明</b></td><td><strong>${req.item}</strong> (x${req.qty})</td><td style="font-weight:bold; color:var(--danger-color); font-size:1.05rem;">$ ${req.price}</td><td>${paidBadge}</td><td>${actionCell}</td>`;
        tbody.appendChild(tr);
    });
}

function renderInboxTable() {
    const tbodyInbox = document.querySelector('#inboxTable tbody'); if (!tbodyInbox) return; tbodyInbox.innerHTML = '';
    const tbodyOutbox = document.querySelector('#outboxTable tbody'); if (!tbodyOutbox) return; tbodyOutbox.innerHTML = '';
    
    let myInbox = dbRequests.filter(req => req.to === currentStation && req.from !== '民眾');
    myInbox.forEach(req => {
        let btns = req.status === '待審核' ? `<button class="btn btn-success" onclick="apiApproveRequest('${req.id}')"><i class="fa-solid fa-check"></i></button> <button class="btn" style="background:var(--danger-color);color:white;" onclick="apiRejectRequest('${req.id}')"><i class="fa-solid fa-xmark"></i></button>` : `<span style="font-weight:bold;color:var(--secondary-color);">${req.status}</span>`;
        
        let badgeStr = '';
        if(req.status === '待審核') badgeStr = `<span class="badge badge-warning"><i class="fa-solid fa-spinner fa-spin"></i> ${req.status}</span>`;
        else if(req.status === '已核准並出庫') badgeStr = `<span class="badge badge-info"><i class="fa-solid fa-box"></i> 準備出庫</span>`;
        else if(req.status === '配送中') badgeStr = `<span class="badge badge-primary" style="background:#3498db;color:white;"><i class="fa-solid fa-truck"></i> 配送中 (預計 ${req.dispatchTime||'未知'})</span>`;
        else if(req.status === '已送達點交') badgeStr = `<span class="badge badge-success"><i class="fa-solid fa-circle-check"></i> 已送達點交</span>`;
        else badgeStr = `<span class="badge badge-danger"><i class="fa-solid fa-circle-xmark"></i> ${req.status}</span>`;

        const tr = document.createElement('tr'); tr.innerHTML = `<td>${req.time}</td><td>站點 ${req.from}</td><td><strong>${req.item}</strong></td><td>${req.qty} 盒</td><td>${badgeStr}</td><td>${btns}</td>`; tbodyInbox.appendChild(tr);
    });
    
    let myOutbox = dbRequests.filter(req => req.from === currentStation);
    myOutbox.forEach(req => {
        let badgeStr = '';
        if(req.status === '待審核') badgeStr = `<span class="badge badge-warning"><i class="fa-solid fa-spinner fa-spin"></i> 遙控審核中</span>`;
        else if(req.status === '已核准並出庫') badgeStr = `<span class="badge badge-info"><i class="fa-solid fa-box"></i> 準備出庫</span>`;
        else if(req.status === '配送中') badgeStr = `<span class="badge badge-primary" style="background:#3498db;color:white;"><i class="fa-solid fa-truck"></i> 配送中 (預計 ${req.dispatchTime||'未知'})</span>`;
        else if(req.status === '已送達點交') badgeStr = `<span class="badge badge-success"><i class="fa-solid fa-circle-check"></i> 已送達點交</span>`;
        else badgeStr = `<span class="badge badge-danger"><i class="fa-solid fa-circle-xmark"></i> ${req.status}</span>`;
        
        const tr = document.createElement('tr'); tr.innerHTML = `<td>${req.time}</td><td>站點 ${req.to}</td><td><strong>${req.item}</strong></td><td>${req.qty} 盒</td><td>${badgeStr}</td>`; tbodyOutbox.appendChild(tr);
    });
}

function renderAdminTransferTable() {
    const tbody = document.querySelector('#adminTransferTable tbody');
    if (!tbody) return; tbody.innerHTML = '';
    let transfers = dbRequests.filter(req => req.from !== '民眾');
    if(transfers.length === 0) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#aaa;">目前無物流調撥紀錄。</td></tr>'; return; }
    
    transfers.forEach(req => {
        let fromName = req.from === 'A' ? '衛生所(A)' : (req.from === 'B' ? '三民藥局(B)' : '巴陵站(C)');
        let toName = req.to === 'A' ? '衛生所(A)' : (req.to === 'B' ? '三民藥局(B)' : '巴陵站(C)');
        let timeInfo = `<div style="font-size:0.85rem; color:#7f8c8d;">期望到貨：${req.targetTime||'無指定'}</div>`;
        if (req.dispatchTime) timeInfo += `<div style="font-size:0.85rem; color:#3498db;">司機出發：${req.dispatchTime}</div>`;
        
        let badgeStr = `<span class="badge badge-warning">${req.status}</span>`;
        if(req.status === '配送中') badgeStr = `<span class="badge" style="background:#3498db;color:white;">配送中</span>`;
        if(req.status === '已送達點交') badgeStr = `<span class="badge badge-success">已送達</span>`;
        if(req.status === '已核准並出庫') badgeStr = `<span class="badge badge-info">準備出庫</span>`;
        if(req.status === '已拒絕') badgeStr = `<span class="badge badge-danger">已拒絕</span>`;
        
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${req.time}</td><td><b>${fromName}</b> ➔ <b>${toName}</b></td><td><strong>${req.item}</strong> (x${req.qty})</td><td>${timeInfo}</td><td>${badgeStr}</td>`;
        tbody.appendChild(tr);
    });
}

function showFlowLog(itemName) {
    const modal = document.getElementById('logModal'); const logList = document.getElementById('logList'); document.getElementById('logItemName').innerText = `監控品項：${itemName}`; logList.innerHTML = '';
    let relatedReqs = dbRequests.filter(r => r.item === itemName && r.status === '已核准並出庫');
    if (relatedReqs.length === 0) { logList.innerHTML = '<li style="color:#aaa; text-align:center; padding:15px; border:1px dashed #ddd; border-radius:6px;">該品項於復興鄉境內尚無調撥軌跡。</li>'; } else {
        relatedReqs.forEach(req => {
            let li = document.createElement('li'); li.style = "padding:12px; border-bottom:1px solid #eee; font-size:0.9rem; display:flex; align-items:center; gap:10px;";
            li.innerHTML = `<span style="color:#7f8c8d; font-weight:bold; min-width:85px;">${req.time?req.time:'今日'}</span><span class="badge badge-success">核心劃撥</span> <span>由 <b>站點 ${req.from}</b> ➔ 流向 <b>站點 ${req.to}</b></span><span style="margin-left:auto; font-weight:bold; color:var(--danger-color);">${req.qty} 盒</span>`; logList.appendChild(li);
        });
    }
    modal.style.display = 'flex';
}

function renderHealthChart() {
    const canvas = document.getElementById('healthChart'); if (!canvas || dbInventory.length === 0) return;
    const ctx = canvas.getContext('2d'); if (healthChartInstance) healthChartInstance.destroy();
    let total = dbInventory.reduce((acc, item) => acc + (currentStation === 'A' ? item.stockA : (currentStation === 'B' ? item.stockB : item.stockC)), 0);
    healthChartInstance = new Chart(ctx, { type: 'doughnut', data: { labels: ['正常儲備藥品', '安全臨界'], datasets: [{ data: [total, 12], backgroundColor: ['#27ae60', '#f39c12'], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '74%', plugins: { legend: { position: 'right' } } } });
}

function renderExpiringTable() {
    const tbody = document.querySelector('#expiringTable tbody'); if (!tbody) return; tbody.innerHTML = '';
    let myStockField = currentStation === 'A' ? 'stockA' : (currentStation === 'B' ? 'stockB' : 'stockC');
    let expiringItems = dbInventory.filter(item => item.expiryDays < 30 && item[myStockField] > 0);
    if(document.getElementById('dash-expiry-count')) document.getElementById('dash-expiry-count').innerText = expiringItems.length;
    if (expiringItems.length === 0) { tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#aaa;">目前無 30 天內即期藥品。</td></tr>`; return; }
    expiringItems.forEach(item => {
        let actionBtn = `<button class="btn btn-primary" style="padding:4px 10px;font-size:0.8rem; background:var(--warning-color);" onclick="openTransferModal('${item.name}')"><i class="fa-solid fa-bullhorn"></i> 促銷或調撥</button>`;
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${item.batch}</td><td><strong>${item.name}</strong></td><td style="color:var(--danger-color); font-weight:bold;">還剩 ${item.expiryDays} 天</td><td><span class="badge badge-danger">即將過期</span></td><td>${item[myStockField]} 盒</td><td>${actionBtn}</td>`;
        tbody.appendChild(tr);
    });
}

function renderDriverTasks() {
    const container = document.getElementById('driverTaskList'); if (!container) return; container.innerHTML = '';
    let driverTasks = dbRequests.filter(req => req.status === '已核准並出庫' || req.status === '配送中');
    if (driverTasks.length === 0) { container.innerHTML = `<div style="text-align:center; padding: 30px; color:#aaa;"><i class="fa-solid fa-mug-hot" style="font-size:3rem; margin-bottom:15px; color:#bdc3c7;"></i><br>目前無待命運送任務，司機可休息。</div>`; return; }
    driverTasks.forEach(req => {
        let card = document.createElement('div'); card.style = "background: #fff; border: 1px solid #e0e6ed; border-left: 5px solid #3498db; padding: 15px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.05);";
        let fromName = req.from === 'A' ? '復興區衛生所' : (req.from === 'B' ? '三民社區藥局' : (req.from === 'C' ? '巴陵醫療站' : '站點 ' + req.from));
        let toName = req.to === 'A' ? '復興區衛生所' : (req.to === 'B' ? '三民社區藥局' : (req.to === 'C' ? '巴陵醫療站' : '站點 ' + req.to));
        
        let targetTimeHtml = req.targetTime && req.targetTime !== '無指定' 
            ? `<div style="font-size:0.9rem; color:#d35400; margin-bottom:5px; font-weight:bold;"><i class="fa-solid fa-clock"></i> 藥師期望到貨：${req.targetTime}</div>` 
            : `<div style="font-size:0.9rem; color:#7f8c8d; margin-bottom:5px;"><i class="fa-solid fa-clock"></i> 期望到貨：無指定 (依司機排程)</div>`;

        let actionHtml = '';
        if (req.status === '已核准並出庫') {
            actionHtml = `
                <div style="background:#f8f9fa; padding:10px; border-radius:6px; margin-top:10px;">
                    <label style="font-size:0.8rem; font-weight:bold; color:var(--primary-color); display:block; margin-bottom:5px;">設定預計出發時間：</label>
                    <input type="datetime-local" id="dispatchTime_${req.id}" class="login-input" style="width:100%; padding:8px; font-size:0.9rem; margin-bottom:8px;">
                    <button class="btn btn-info" style="width:100%;" onclick="apiScheduleDeparture('${req.id}')"><i class="fa-solid fa-calendar-check"></i> 確定排程並接單</button>
                </div>
            `;
        } else if (req.status === '配送中') {
            let dispatchTimeText = req.dispatchTime ? `(預計 ${req.dispatchTime} 出發)` : '';
            actionHtml = `<button class="btn btn-success" style="width:100%; margin-top:10px;" onclick="apiUpdateReqStatus('${req.id}', '已送達點交')"><i class="fa-solid fa-map-location-dot"></i> 確認送達終點站 <br><small>${dispatchTimeText}</small></button>`;
        }

        card.innerHTML = `<div style="display:flex; justify-content:space-between; margin-bottom:8px;"><span style="font-weight:bold; color:var(--primary-color);">${req.item} (x${req.qty} 盒)</span><span class="badge ${req.status === '配送中' ? 'badge-warning' : ''}" style="${req.status !== '配送中' ? 'background:#3498db;color:white;' : ''}">${req.status}</span></div>${targetTimeHtml}<div style="font-size:0.9rem; color:#555; margin-bottom: 5px;"><i class="fa-solid fa-location-arrow" style="color:#bdc3c7;"></i> 起點：<b>${fromName}</b></div><div style="font-size:0.9rem; color:#555;"><i class="fa-solid fa-flag-checkered" style="color:#bdc3c7;"></i> 終點：<b>${toName}</b></div>${actionHtml}`;
        container.appendChild(card);
    });
}

async function apiScheduleDeparture(reqId) {
    let timeInput = document.getElementById('dispatchTime_' + reqId);
    let dispatchTime = timeInput && timeInput.value ? timeInput.value.replace('T', ' ') : '立即出發';
    
    try {
        let fd = new URLSearchParams(); fd.append('action', 'scheduleDeparture'); fd.append('reqId', reqId); fd.append('dispatchTime', dispatchTime);
        await fetch('api.jsp', { method: 'POST', body: fd });
        showToast(`已設定出發排程！預計：${dispatchTime}`, 'success');
        fetchSystemData();
    } catch(e) {
        let r = dbRequests.find(req => req.id === reqId);
        if(r) { r.status = '配送中'; r.dispatchTime = dispatchTime; localStorage.setItem('SmartPharma_Reqs', JSON.stringify(dbRequests)); showToast(`已設定出發排程！預計：${dispatchTime}`, 'success'); updateSystemState(); }
    }
}

async function apiUpdateReqStatus(reqId, newStatus) {
    try {
        let fd = new URLSearchParams(); fd.append('action', 'updateReqStatus'); fd.append('reqId', reqId); fd.append('newStatus', newStatus);
        await fetch('api.jsp', { method: 'POST', body: fd });
        showToast(`任務狀態已更新為：${newStatus}`, 'success');
        fetchSystemData();
    } catch(e) {
        let r = dbRequests.find(req => req.id === reqId); if(r) { r.status = newStatus; localStorage.setItem('SmartPharma_Reqs', JSON.stringify(dbRequests)); showToast(`任務狀態已更新為：${newStatus}`, 'success'); updateSystemState(); }
    }
}

let scrapChartInstance = null;
let seasonalChartInstance = null;
function renderAdminCharts() {
    if (currentRole !== 'admin') return;
    const ctxScrap = document.getElementById('scrapRateChart'); const ctxSeasonal = document.getElementById('seasonalChart');
    if (!ctxScrap || !ctxSeasonal) return;
    
    if (scrapChartInstance) scrapChartInstance.destroy();
    if (seasonalChartInstance) seasonalChartInstance.destroy();

    scrapChartInstance = new Chart(ctxScrap, { type: 'bar', data: { labels: ['1月', '2月', '3月', '4月', '5月', '6月'], datasets: [ { label: '去年報廢率(%)', data: [12.1, 11.5, 10.8, 9.5, 9.2, 8.8], backgroundColor: '#bdc3c7' }, { label: '今年報廢率(%)', data: [8.5, 7.2, 6.5, 5.1, 4.8, 4.2], backgroundColor: '#27ae60' } ] }, options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } } });
    seasonalChartInstance = new Chart(ctxSeasonal, { type: 'line', data: { labels: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'], datasets: [ { label: '流感趨勢 (克流感)', data: [15000, 12500, 8000, 4000, 2500, 1800, 1500, 1600, 2000, 5000, 9000, 18000], borderColor: '#e74c3c', tension: 0.3, fill: false }, { label: '腸病毒趨勢 (退燒藥)', data: [800, 600, 1200, 3500, 8500, 12000, 9000, 6000, 8500, 3000, 1500, 900], borderColor: '#9b59b6', tension: 0.3, fill: false }, { label: '腹瀉趨勢 (止瀉藥)', data: [22000, 18000, 12000, 10000, 9500, 11000, 13000, 15000, 18000, 12000, 11000, 15000], borderColor: '#f39c12', tension: 0.3, fill: false } ] }, options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } } });
}