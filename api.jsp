<%@ page language="java" contentType="application/json; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ page import="java.sql.*, java.util.*, java.text.SimpleDateFormat" %>
<%
    String dbPath = application.getRealPath("/") + "pharmacy.db";
    String url = "jdbc:sqlite:" + dbPath;
    
    request.setCharacterEncoding("UTF-8");
    String action = request.getParameter("action");
    String jsonResponse = "{\"status\":\"error\"}";
    SimpleDateFormat sdf = new SimpleDateFormat("MM/dd HH:mm");
    String currentTimeStr = sdf.format(new java.util.Date());

    try {
        Class.forName("org.sqlite.JDBC");
        try (Connection conn = DriverManager.getConnection(url)) {
            // 初始化表格
            try (Statement stmt = conn.createStatement()) {
                stmt.execute("CREATE TABLE IF NOT EXISTS inventory (" +
                    "id TEXT PRIMARY KEY, name TEXT, stockA INTEGER, stockB INTEGER, stockC INTEGER, price INTEGER, rxOnly BOOLEAN)");
                stmt.execute("CREATE TABLE IF NOT EXISTS requests (" +
                    "id TEXT PRIMARY KEY, from_station TEXT, to_station TEXT, item TEXT, qty INTEGER, " +
                    "status TEXT, time TEXT, payment TEXT, pickupTime TEXT, paidStatus TEXT, price INTEGER, targetTime TEXT, dispatchTime TEXT)");
                
                // 填充預設資料
                ResultSet rs = stmt.executeQuery("SELECT COUNT(*) AS count FROM inventory");
                if (rs.next() && rs.getInt("count") == 0) {
                    String[] defaultData = {
                        "INSERT INTO inventory VALUES('SN101', '普拿疼止痛錠 (Panadol)', 50, 45, 30, 150, 0)",
                        "INSERT INTO inventory VALUES('SN102', '降血糖藥 (Metformin)', 85, 60, 40, 250, 1)",
                        "INSERT INTO inventory VALUES('SN103', '伯基腸溶膠囊 (Aspirin)', 40, 35, 25, 300, 1)",
                        "INSERT INTO inventory VALUES('SN104', '脈優錠 (高血壓用藥)', 65, 55, 35, 450, 1)",
                        "INSERT INTO inventory VALUES('SN105', '冠脂妥 (降血脂藥)', 45, 50, 20, 520, 1)",
                        "INSERT INTO inventory VALUES('SN106', '康肯 (心律不整用藥)', 30, 40, 15, 380, 1)",
                        "INSERT INTO inventory VALUES('SN107', '泰克胃通 (胃潰瘍用藥)', 55, 60, 25, 600, 1)",
                        "INSERT INTO inventory VALUES('SN108', '保栓通 (抗凝血用藥)', 40, 45, 30, 1200, 1)",
                        "INSERT INTO inventory VALUES('SN109', '綜合感冒糖漿', 35, 40, 50, 120, 0)",
                        "INSERT INTO inventory VALUES('SN110', '抗組織胺 (過敏/尋麻疹)', 60, 50, 45, 180, 0)"
                    };
                    for (String q : defaultData) stmt.execute(q);
                }
            }
            
            // 處理 Actions
            if ("getInventory".equals(action)) {
                try (Statement stmt = conn.createStatement(); ResultSet rs = stmt.executeQuery("SELECT * FROM inventory")) {
                    StringBuilder sb = new StringBuilder("[");
                    while (rs.next()) {
                        sb.append(String.format("{\"id\":\"%s\",\"name\":\"%s\",\"stockA\":%d,\"stockB\":%d,\"stockC\":%d,\"price\":%d,\"rxOnly\":%b}", 
                            rs.getString("id"), rs.getString("name"), rs.getInt("stockA"), rs.getInt("stockB"), rs.getInt("stockC"), rs.getInt("price"), rs.getBoolean("rxOnly")));
                        sb.append(",");
                    }
                    if(sb.length() > 1) sb.deleteCharAt(sb.length() - 1);
                    sb.append("]");
                    jsonResponse = sb.toString();
                }
            } 
            else if ("getRequests".equals(action)) {
                try (Statement stmt = conn.createStatement(); ResultSet rs = stmt.executeQuery("SELECT * FROM requests")) {
                    StringBuilder sb = new StringBuilder("[");
                    while (rs.next()) {
                        String pay = rs.getString("payment")!=null?rs.getString("payment"):"";
                        String pTime = rs.getString("pickupTime")!=null?rs.getString("pickupTime"):"";
                        String pStat = rs.getString("paidStatus")!=null?rs.getString("paidStatus"):"未支付";
                        int price = rs.getInt("price");
                        String tTime = rs.getString("targetTime")!=null?rs.getString("targetTime"):"";
                        String dTime = rs.getString("dispatchTime")!=null?rs.getString("dispatchTime"):"";
                        
                        sb.append(String.format("{\"id\":\"%s\",\"from\":\"%s\",\"to\":\"%s\",\"item\":\"%s\",\"qty\":%d,\"status\":\"%s\",\"time\":\"%s\",\"payment\":\"%s\",\"pickupTime\":\"%s\",\"paidStatus\":\"%s\",\"price\":%d,\"targetTime\":\"%s\",\"dispatchTime\":\"%s\"}", 
                        rs.getString("id"), rs.getString("from_station"), rs.getString("to_station"), rs.getString("item"), rs.getInt("qty"), rs.getString("status"), rs.getString("time"), pay, pTime, pStat, price, tTime, dTime));
                        sb.append(",");
                    }
                    if(sb.length() > 1) sb.deleteCharAt(sb.length() - 1);
                    sb.append("]");
                    jsonResponse = sb.toString();
                }
            }
            else if ("buyerReserve".equals(action)) {
                String itemName = request.getParameter("item"); String station = request.getParameter("station");
                String payment = request.getParameter("payment"); String pickupTime = request.getParameter("pickupTime"); 
                String paidStatus = request.getParameter("paidStatus"); 
                int reserveQty = request.getParameter("qty") != null ? Integer.parseInt(request.getParameter("qty")) : 1;
                int totalPrice = request.getParameter("price") != null ? Integer.parseInt(request.getParameter("price")) : 150;
                
                String col = "stock" + station;
                try (PreparedStatement ps = conn.prepareStatement("UPDATE inventory SET " + col + " = " + col + " - ? WHERE name = ? AND " + col + " >= ?")) {
                    ps.setInt(1, reserveQty); ps.setString(2, itemName); ps.setInt(3, reserveQty);
                    if (ps.executeUpdate() > 0) {
                        try (PreparedStatement ips = conn.prepareStatement("INSERT INTO requests (id, from_station, to_station, item, qty, status, time, payment, pickupTime, paidStatus, price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")) {
                            ips.setString(1, "RES-" + (int)(Math.random() * 9000 + 1000));
                            ips.setString(2, "民眾"); ips.setString(3, station); ips.setString(4, itemName);
                            ips.setInt(5, reserveQty); ips.setString(6, "待領取"); ips.setString(7, currentTimeStr);
                            ips.setString(8, payment); ips.setString(9, pickupTime); ips.setString(10, paidStatus); ips.setInt(11, totalPrice);
                            ips.executeUpdate();
                        }
                        jsonResponse = "{\"status\":\"success\"}";
                    } else {
                        jsonResponse = "{\"status\":\"error\", \"message\":\"庫存不足，無法保留您指定的數量！\"}";
                    }
                }
            } 
            else if ("completeReservation".equals(action)) {
                String reqId = request.getParameter("reqId");
                try (PreparedStatement ps = conn.prepareStatement("UPDATE requests SET status = '已領藥結案', paidStatus = '已支付' WHERE id = ?")) {
                    ps.setString(1, reqId); ps.executeUpdate(); jsonResponse = "{\"status\":\"success\"}";
                }
            }
            else if ("cancelReservation".equals(action)) {
                String reqId = request.getParameter("reqId");
                String item = null, toStation = null; int qty = 0;
                try (PreparedStatement qs = conn.prepareStatement("SELECT item, to_station, qty FROM requests WHERE id = ? AND status = '待領取'")) {
                    qs.setString(1, reqId);
                    try (ResultSet rs = qs.executeQuery()) {
                        if (rs.next()) { item = rs.getString("item"); toStation = rs.getString("to_station"); qty = rs.getInt("qty"); }
                    }
                }
                if (item != null) {
                    try (PreparedStatement us = conn.prepareStatement("UPDATE requests SET status = '逾期註銷' WHERE id = ?")) {
                        us.setString(1, reqId); us.executeUpdate();
                    }
                    String col = "stock" + toStation;
                    try (PreparedStatement ps = conn.prepareStatement("UPDATE inventory SET " + col + " = " + col + " + ? WHERE name = ?")) {
                        ps.setInt(1, qty); ps.setString(2, item); ps.executeUpdate();
                    }
                    jsonResponse = "{\"status\":\"success\"}";
                }
            }
            else if ("addRequest".equals(action)) {
                String from = request.getParameter("from"); String to = request.getParameter("to"); String item = request.getParameter("item");
                int qty = Integer.parseInt(request.getParameter("qty") != null ? request.getParameter("qty") : "1");
                String targetTime = request.getParameter("targetTime");
                
                try (PreparedStatement ps = conn.prepareStatement("INSERT INTO requests (id, from_station, to_station, item, qty, status, time, targetTime) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")) {
                    ps.setString(1, "REQ-" + (int)(Math.random() * 9000 + 1000));
                    ps.setString(2, from); ps.setString(3, to); ps.setString(4, item); ps.setInt(5, qty);
                    ps.setString(6, "待審核"); ps.setString(7, currentTimeStr); ps.setString(8, targetTime);
                    ps.executeUpdate();
                    jsonResponse = "{\"status\":\"success\"}";
                }
            }
            else if ("approveRequest".equals(action)) {
                String reqId = request.getParameter("reqId");
                String item = null, fromStation = null, toStation = null; int qty = 0;
                try (PreparedStatement qs = conn.prepareStatement("SELECT item, from_station, to_station, qty FROM requests WHERE id = ? AND status = '待審核'")) {
                    qs.setString(1, reqId);
                    try (ResultSet rs = qs.executeQuery()) {
                        if (rs.next()) { item = rs.getString("item"); fromStation = rs.getString("from_station"); toStation = rs.getString("to_station"); qty = rs.getInt("qty"); }
                    }
                }
                if (item != null) {
                    conn.setAutoCommit(false);
                    try {
                        try (PreparedStatement us = conn.prepareStatement("UPDATE requests SET status = '已核准並出庫' WHERE id = ?")) {
                            us.setString(1, reqId); us.executeUpdate();
                        }
                        String colFrom = "stock" + fromStation; // 請求方增加
                        String colTo = "stock" + toStation; // 提供方扣除
                        try (PreparedStatement ps = conn.prepareStatement("UPDATE inventory SET " + colTo + " = " + colTo + " - ?, " + colFrom + " = " + colFrom + " + ? WHERE name = ?")) {
                            ps.setInt(1, qty); ps.setInt(2, qty); ps.setString(3, item); ps.executeUpdate();
                        }
                        conn.commit();
                        jsonResponse = "{\"status\":\"success\"}";
                    } catch (Exception ex) {
                        conn.rollback(); throw ex;
                    } finally {
                        conn.setAutoCommit(true);
                    }
                }
            }
            else if ("rejectRequest".equals(action)) {
                String reqId = request.getParameter("reqId");
                try (PreparedStatement ps = conn.prepareStatement("UPDATE requests SET status = '已拒絕' WHERE id = ?")) {
                    ps.setString(1, reqId); ps.executeUpdate(); jsonResponse = "{\"status\":\"success\"}";
                }
            }
            else if ("updateReqStatus".equals(action)) {
                String reqId = request.getParameter("reqId"); String newStatus = request.getParameter("newStatus");
                try (PreparedStatement ps = conn.prepareStatement("UPDATE requests SET status = ? WHERE id = ?")) {
                    ps.setString(1, newStatus); ps.setString(2, reqId); ps.executeUpdate(); jsonResponse = "{\"status\":\"success\"}";
                }
            }
            else if ("scheduleDeparture".equals(action)) {
                String reqId = request.getParameter("reqId"); String dTime = request.getParameter("dispatchTime");
                try (PreparedStatement ps = conn.prepareStatement("UPDATE requests SET status = '配送中', dispatchTime = ? WHERE id = ?")) {
                    ps.setString(1, dTime); ps.setString(2, reqId); ps.executeUpdate(); jsonResponse = "{\"status\":\"success\"}";
                }
            }
        }
    } catch(Exception e) {
        jsonResponse = "{\"status\":\"error\", \"message\":\"" + e.getMessage() + "\"}";
    }
    out.print(jsonResponse); out.flush();
%>