/**
 * Google Apps Script - ระบบจัดการร้านอาหาร (meMenu Backend)
 * รองรับการเชื่อมต่อกับ Google Sheet สำหรับ:
 * 1. ดึงรายการอาหาร (Menus)
 * 2. บันทึกคำสั่งซื้อ (Orders & OrderDetails)
 * 3. จัดการสถานะออเดอร์ (Dashboard)
 * 4. จัดการเปิด/ปิดเมนู
 */

const SHEET_NAMES = {
  MENUS: 'Menus',
  ORDERS: 'Orders',
  ORDER_DETAILS: 'OrderDetails',
  SETTINGS: 'Settings'
};

/**
 * ฟังก์ชันสำหรับติดตั้งฐานข้อมูลเริ่มต้น (รันครั้งเดียวใน Apps Script เพื่อสร้างชีตและข้อมูลตัวอย่าง)
 */
function initDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. สร้างชีต Settings
  let settingsSheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  if (!settingsSheet) {
    settingsSheet = ss.insertSheet(SHEET_NAMES.SETTINGS);
    settingsSheet.appendRow(['key', 'value', 'description']);
    settingsSheet.appendRow(['shop_name', 'เด็ดยำตำนัวส์', 'ชื่อร้าน']);
    settingsSheet.appendRow(['shop_logo', 'imge/เด็ดยำตำนัวส์-1.jpg', 'โลโก้ร้าน']);
    settingsSheet.appendRow(['shop_phone', '081-234-5678', 'เบอร์โทรร้าน']);
    settingsSheet.appendRow(['shop_address', '123 ถนนสุขุมวิท กรุงเทพฯ', 'ที่อยู่ร้าน']);
    settingsSheet.appendRow(['promptpay_no', '0812345678', 'เบอร์พร้อมเพย์รับเงิน']);
    settingsSheet.appendRow(['is_open', 'TRUE', 'สถานะเปิด/ปิดร้าน']);
    settingsSheet.getRange(1, 1, 1, 3).setBackground('#ff6b6b').setFontColor('#ffffff').setFontWeight('bold');
  }

  // 2. สร้างชีต Menus
  let menusSheet = ss.getSheetByName(SHEET_NAMES.MENUS);
  if (!menusSheet) {
    menusSheet = ss.insertSheet(SHEET_NAMES.MENUS);
    menusSheet.appendRow(['id', 'name', 'category', 'price', 'description', 'image', 'status', 'options']);
    const defaultMenus = [
      ['M001', 'ส้มตำไทยใส่ปลาร้า', 'ส้มตำ', 60, 'ส้มตำไทยรสจัดจ้าน ปลาร้านัวแท้ สูตรเด็ดของร้าน', 'imge/รป-หลก-ของ-สตร-สมตำไทย🥙🌶ใสปลารา-มาละจา-อาหารไทยงายๆ.jpg', 'AVAILABLE', JSON.stringify([{name: 'ระดับความเผ็ด', choices: ['ไม่พริก', 'เผ็ดน้อย (1-2 เม็ด)', 'เผ็ดปานกลาง (3-4 เม็ด)', 'เผ็ดจี๊ดจ๊าด (5 เม็ดขึ้นไป)']}, {name: 'ความหวาน', choices: ['หวานปกติ', 'หวานน้อย', 'ไม่หวาน']}])],
      ['M002', 'ต้มแซ่บเนื้อน่องลาย', 'ต้ม/แกง', 120, 'เนื้อน่องลายตุ๋นสมุนไพรนุ่มละมุน ซดน้ำซุปร้อนๆ รสแซ่บสะใจ', 'imge/รป-หลก-ของ-สตร-ตมแซบเนอ.jpg', 'AVAILABLE', JSON.stringify([{name: 'ระดับความเผ็ด', choices: ['เผ็ดน้อย', 'เผ็ดปกติ', 'เผ็ดมาก']}, {name: 'ใส่ผักโรย', choices: ['ใส่ทุกอย่าง', 'ไม่ใส่ผักชีฝรั่ง', 'ไม่ใส่ต้นหอม']}])],
      ['M003', 'ยำทะเลรวมมิตรน้ำยำแซ่บ', 'ยำ', 150, 'กุ้งสด หมึกสด หอยแมลงภู่นิวซีแลนด์ คลุกเคล้าน้ำยำสูตรเด็ด', 'imge/ArticlePic_1670x1095-02-1-1020x1024.jpg', 'AVAILABLE', JSON.stringify([{name: 'ประเภทน้ำยำ', choices: ['ยำใส', 'ยำปลาร้า']}, {name: 'ระดับความเผ็ด', choices: ['เผ็ดน้อย', 'เผ็ดกลาง', 'เผ็ดมาก']}])],
      ['M004', 'คอหมูย่างเตาถ่านจิ้มแจ่ว', 'ย่าง/ทอด', 90, 'คอหมูหมักเครื่องเทศย่างเตาถ่านหอมกรุ่น นุ่มฉ่ำ เสิร์ฟพร้อมน้ำจิ้มแจ่ว', 'imge/5d8d8dcb6af6497da3807bf63177b55a.webp', 'AVAILABLE', JSON.stringify([{name: 'ขนาดจาน', choices: ['ธรรมดา', 'พิเศษ (+30 บาท)']}, {name: 'เนื้อหมู', choices: ['ติดมันปกติ', 'มันน้อย']}])],
      ['M005', 'ลาบหมูแซ่บข้าวคั่วหอม', 'ลาบ/ก้อย', 80, 'ลาบหมูสับนุ่มปรุงสด ข้าวคั่วใหม่หอมเตะจมูก สมุนไพรแน่นๆ', 'imge/022.webp', 'AVAILABLE', JSON.stringify([{name: 'ระดับความเผ็ด', choices: ['เผ็ดน้อย', 'เผ็ดกลาง', 'เผ็ดมาก']}])],
      ['M006', 'ข้าวเหนียวกระติ๊บ / ข้าวสวย', 'ของเคียง', 15, 'ข้าวเหนียวเขี้ยวงูอย่างดี นุ่มหนึบ อุ่นร้อนพร้อมทาน', 'imge/1658486531_faec844c36f45dd3fb29448461de476c.jpg', 'AVAILABLE', JSON.stringify([{name: 'ประเภทข้าว', choices: ['ข้าวเหนียว', 'ข้าวสวย']}])],
      ['M007', 'ชามะนาวเย็นชื่นใจ', 'เครื่องดื่ม', 35, 'ชาเข้มข้นผสมน้ำมะนาวสดแท้ ดื่มแล้วสดชื่น ดับเผ็ดได้ยอดเยี่ยม', 'imge/images.jpg', 'AVAILABLE', JSON.stringify([{name: 'ระดับความหวาน', choices: ['หวานปกติ', 'หวานน้อย', 'ไม่หวาน']}])]
    ];
    defaultMenus.forEach(row => menusSheet.appendRow(row));
    menusSheet.getRange(1, 1, 1, 8).setBackground('#4dabf7').setFontColor('#ffffff').setFontWeight('bold');
  }

  // 3. สร้างชีต Orders
  let ordersSheet = ss.getSheetByName(SHEET_NAMES.ORDERS);
  if (!ordersSheet) {
    ordersSheet = ss.insertSheet(SHEET_NAMES.ORDERS);
    ordersSheet.appendRow(['order_id', 'created_at', 'table_no', 'customer_name', 'phone', 'total_amount', 'status', 'payment_type', 'note']);
    ordersSheet.getRange(1, 1, 1, 9).setBackground('#51cf66').setFontColor('#ffffff').setFontWeight('bold');
  }

  // 4. สร้างชีต OrderDetails
  let detailsSheet = ss.getSheetByName(SHEET_NAMES.ORDER_DETAILS);
  if (!detailsSheet) {
    detailsSheet = ss.insertSheet(SHEET_NAMES.ORDER_DETAILS);
    detailsSheet.appendRow(['detail_id', 'order_id', 'menu_id', 'menu_name', 'price', 'quantity', 'subtotal', 'selected_options', 'item_note']);
    detailsSheet.getRange(1, 1, 1, 9).setBackground('#fcc419').setFontColor('#000000').setFontWeight('bold');
  }

  return 'Database initialized successfully!';
}

/**
 * Handle HTTP GET Requests
 */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'getInitData';
    let result = { success: false, message: 'Action not found' };

    switch (action) {
      case 'getInitData':
      case 'getMenu':
        result = getInitData();
        break;
      case 'getOrders':
        result = getOrders(e.parameter.status, e.parameter.limit);
        break;
      case 'getOrderDetails':
        result = getOrderDetails(e.parameter.order_id);
        break;
      default:
        result = { success: false, message: 'Unknown action: ' + action };
    }

    return createJsonResponse(result);
  } catch (err) {
    return createJsonResponse({ success: false, error: err.toString() });
  }
}

/**
 * Handle HTTP POST Requests
 */
function doPost(e) {
  try {
    let data = {};
    if (e.postData && e.postData.contents) {
      try {
        data = JSON.parse(e.postData.contents);
      } catch (parseErr) {
        data = e.parameter;
      }
    } else {
      data = e.parameter;
    }

    const action = data.action || (e.parameter && e.parameter.action);
    let result = { success: false, message: 'Action not found' };

    switch (action) {
      case 'createOrder':
        result = createOrder(data);
        break;
      case 'updateOrderStatus':
        result = updateOrderStatus(data.order_id, data.status);
        break;
      case 'toggleMenuStatus':
        result = toggleMenuStatus(data.menu_id, data.status);
        break;
      default:
        result = { success: false, message: 'Unknown action: ' + action };
    }

    return createJsonResponse(result);
  } catch (err) {
    return createJsonResponse({ success: false, error: err.toString() });
  }
}

/**
 * Helper คืนค่า JSON พร้อม CORS Header
 */
function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * ดึงข้อมูลร้านค้าและรายการอาหาร
 */
function getInitData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Settings
  const settingsSheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  const settings = {};
  if (settingsSheet) {
    const sData = settingsSheet.getDataRange().getValues();
    for (let i = 1; i < sData.length; i++) {
      if (sData[i][0]) {
        settings[sData[i][0]] = sData[i][1];
      }
    }
  }

  // Menus
  const menusSheet = ss.getSheetByName(SHEET_NAMES.MENUS);
  const menus = [];
  if (menusSheet) {
    const mData = menusSheet.getDataRange().getValues();
    for (let i = 1; i < mData.length; i++) {
      const row = mData[i];
      if (!row[0]) continue;
      
      let parsedOptions = [];
      try {
        if (row[7]) {
          parsedOptions = JSON.parse(row[7]);
        }
      } catch (e) {
        parsedOptions = [];
      }

      menus.push({
        id: String(row[0]),
        name: String(row[1]),
        category: String(row[2]),
        price: Number(row[3]) || 0,
        description: String(row[4] || ''),
        image: String(row[5] || ''),
        status: String(row[6] || 'AVAILABLE'),
        options: parsedOptions
      });
    }
  }

  return {
    success: true,
    settings: settings,
    menus: menus
  };
}

/**
 * ดึงรายการคำสั่งซื้อสำหรับ Dashboard ร้านค้า
 */
function getOrders(statusFilter, limit) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ordersSheet = ss.getSheetByName(SHEET_NAMES.ORDERS);
  const detailsSheet = ss.getSheetByName(SHEET_NAMES.ORDER_DETAILS);

  if (!ordersSheet) return { success: false, message: 'Orders sheet not found' };

  const ordersData = ordersSheet.getDataRange().getValues();
  const detailsData = detailsSheet ? detailsSheet.getDataRange().getValues() : [];

  // Group details by order_id
  const itemsByOrder = {};
  for (let i = 1; i < detailsData.length; i++) {
    const dRow = detailsData[i];
    const orderId = String(dRow[1]);
    if (!itemsByOrder[orderId]) itemsByOrder[orderId] = [];

    itemsByOrder[orderId].push({
      detail_id: dRow[0],
      order_id: orderId,
      menu_id: dRow[2],
      menu_name: dRow[3],
      price: Number(dRow[4]),
      quantity: Number(dRow[5]),
      subtotal: Number(dRow[6]),
      selected_options: dRow[7],
      item_note: dRow[8]
    });
  }

  const orders = [];
  // อ่านจากแถวล่าสุดย้อนขึ้นมา
  for (let i = ordersData.length - 1; i >= 1; i--) {
    const row = ordersData[i];
    if (!row[0]) continue;

    const orderStatus = String(row[6]).toUpperCase();
    if (statusFilter && statusFilter !== 'ALL' && orderStatus !== statusFilter.toUpperCase()) {
      continue;
    }

    orders.push({
      order_id: String(row[0]),
      created_at: row[1] instanceof Date ? Utilities.formatDate(row[1], 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss') : String(row[1]),
      table_no: String(row[2]),
      customer_name: String(row[3] || ''),
      phone: String(row[4] || ''),
      total_amount: Number(row[5]) || 0,
      status: orderStatus,
      payment_type: String(row[7] || 'เงินสด'),
      note: String(row[8] || ''),
      items: itemsByOrder[String(row[0])] || []
    });

    if (limit && orders.length >= Number(limit)) break;
  }

  return {
    success: true,
    orders: orders
  };
}

/**
 * สร้างคำสั่งซื้อใหม่ (Create Order)
 */
function createOrder(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ordersSheet = ss.getSheetByName(SHEET_NAMES.ORDERS);
  const detailsSheet = ss.getSheetByName(SHEET_NAMES.ORDER_DETAILS);

  if (!ordersSheet || !detailsSheet) {
    return { success: false, message: 'Required sheets not found' };
  }

  // สร้าง Order ID อัตโนมัติ: ORD-YYYYMMDD-XXXX
  const now = new Date();
  const dateStr = Utilities.formatDate(now, 'Asia/Bangkok', 'yyyyMMdd');
  const timeStr = Utilities.formatDate(now, 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const orderId = 'ORD-' + dateStr + '-' + randomSuffix;

  const tableNo = payload.table_no || 'ไม่ระบุโต๊ะ';
  const customerName = payload.customer_name || 'ลูกค้าทั่วไป';
  const phone = payload.phone || '-';
  const totalAmount = Number(payload.total_amount) || 0;
  const paymentType = payload.payment_type || 'เงินสด';
  const note = payload.note || '';
  const status = 'PENDING'; // สถานะเริ่มต้น: PENDING (รอรับออเดอร์)

  // 1. บันทึกลง Orders
  ordersSheet.appendRow([
    orderId,
    timeStr,
    tableNo,
    customerName,
    phone,
    totalAmount,
    status,
    paymentType,
    note
  ]);

  // 2. บันทึกรายการอาหารลง OrderDetails
  const items = payload.items || [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const detailId = 'D-' + orderId + '-' + (i + 1);
    
    let optStr = '';
    if (typeof item.selected_options === 'object') {
      optStr = JSON.stringify(item.selected_options);
    } else {
      optStr = String(item.selected_options || '');
    }

    detailsSheet.appendRow([
      detailId,
      orderId,
      item.menu_id || '',
      item.menu_name || '',
      Number(item.price) || 0,
      Number(item.quantity) || 1,
      (Number(item.price) || 0) * (Number(item.quantity) || 1),
      optStr,
      item.item_note || ''
    ]);
  }

  return {
    success: true,
    order_id: orderId,
    message: 'สร้างคำสั่งซื้อสำเร็จ',
    created_at: timeStr
  };
}

/**
 * อัปเดตสถานะออเดอร์ (Update Order Status)
 */
function updateOrderStatus(orderId, newStatus) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ordersSheet = ss.getSheetByName(SHEET_NAMES.ORDERS);
  if (!ordersSheet) return { success: false, message: 'Orders sheet not found' };

  const data = ordersSheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(orderId)) {
      // คอลัมน์ที่ 7 คือ Status (index 6, 1-based column คือ 7)
      ordersSheet.getRange(i + 1, 7).setValue(newStatus.toUpperCase());
      return {
        success: true,
        order_id: orderId,
        new_status: newStatus.toUpperCase(),
        message: 'อัปเดตสถานะเรียบร้อยแล้ว'
      };
    }
  }

  return { success: false, message: 'ไม่พบออเดอร์ ID: ' + orderId };
}

/**
 * เปิด/ปิดสถานะเมนูอาหาร (Toggle Menu Availability)
 */
function toggleMenuStatus(menuId, newStatus) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const menusSheet = ss.getSheetByName(SHEET_NAMES.MENUS);
  if (!menusSheet) return { success: false, message: 'Menus sheet not found' };

  const data = menusSheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(menuId)) {
      // คอลัมน์ที่ 7 คือ Status (index 6, 1-based column คือ 7)
      menusSheet.getRange(i + 1, 7).setValue(newStatus.toUpperCase());
      return {
        success: true,
        menu_id: menuId,
        new_status: newStatus.toUpperCase(),
        message: 'อัปเดตสถานะเมนูเรียบร้อยแล้ว'
      };
    }
  }

  return { success: false, message: 'ไม่พบเมนู ID: ' + menuId };
}
