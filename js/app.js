/**
 * meMenu - Customer AngularJS Application Controller
 */
angular.module('meMenuApp', [])
.controller('CustomerController', ['$scope', '$http', '$timeout', function($scope, $http, $timeout) {

  // State Variables
  $scope.settings = APP_CONFIG.DEFAULT_SETTINGS;
  $scope.menus = [];
  $scope.categories = ['ทั้งหมด'];
  $scope.selectedCategory = 'ทั้งหมด';
  $scope.searchKeyword = '';
  $scope.tableNo = 'โต๊ะ 1';
  $scope.isLoading = false;
  $scope.isSubmitting = false;

  // Cart & Modals
  $scope.cart = [];
  $scope.isCartOpen = false;
  $scope.isOptionModalOpen = false;
  $scope.isTableModalOpen = false;
  $scope.isSuccessModalOpen = false;
  $scope.isTrackingModalOpen = false;

  // Active Item for Options Modal
  $scope.activeItem = null;
  $scope.selectedOptions = {};
  $scope.itemNote = '';
  $scope.itemModalQty = 1;

  // Checkout Form
  $scope.customerName = '';
  $scope.customerPhone = '';
  $scope.orderNote = '';
  $scope.paymentType = 'เงินสด'; // 'เงินสด' | 'พร้อมเพย์'

  // Completed Order Tracking
  $scope.lastOrder = null;
  $scope.toasts = [];

  /**
   * เริ่มต้นโหลดข้อมูล
   */
  $scope.init = function() {
    // 1. อ่านเลขโต๊ะจาก URL Parameter เช่น ?table=5 หรือ ?table=Takeaway
    const urlParams = new URLSearchParams(window.location.search);
    const tableParam = urlParams.get('table');
    if (tableParam) {
      $scope.tableNo = tableParam.startsWith('โต๊ะ') || tableParam === 'กลับบ้าน' ? tableParam : 'โต๊ะ ' + tableParam;
    }

    // โหลดประวัติออเดอร์ล่าสุดจาก LocalStorage (ถ้ามี)
    const savedLastOrder = localStorage.getItem('meMenu_last_order');
    if (savedLastOrder) {
      try {
        $scope.lastOrder = JSON.parse(savedLastOrder);
      } catch (e) {}
    }

    // 2. ดึงข้อมูลเมนูและตั้งค่า
    $scope.loadData();
  };

  /**
   * ดึงข้อมูลจาก Google Apps Script หรือใช้ Mock Data
   */
  $scope.loadData = function() {
    $scope.isLoading = true;

    if (APP_CONFIG.GOOGLE_SCRIPT_URL && APP_CONFIG.GOOGLE_SCRIPT_URL.trim() !== '') {
      // ดึงจาก Google Apps Script
      $http.get(APP_CONFIG.GOOGLE_SCRIPT_URL + '?action=getInitData')
        .then(function(res) {
          $scope.isLoading = false;
          if (res.data && res.data.success) {
            if (res.data.settings && Object.keys(res.data.settings).length > 0) {
              $scope.settings = Object.assign({}, APP_CONFIG.DEFAULT_SETTINGS, res.data.settings);
            }
            if (res.data.menus && res.data.menus.length > 0) {
              $scope.menus = res.data.menus;
            } else {
              $scope.menus = APP_CONFIG.DEFAULT_MENUS;
            }
            $scope.extractCategories();
          } else {
            $scope.fallbackMock();
          }
        })
        .catch(function(err) {
          console.warn('Cannot connect to Google Apps Script, using mock data.', err);
          $scope.fallbackMock();
        });
    } else {
      // ใช้ข้อมูล Mock Data เริ่มต้น
      $scope.fallbackMock();
    }
  };

  $scope.fallbackMock = function() {
    $scope.isLoading = false;
    $scope.settings = APP_CONFIG.DEFAULT_SETTINGS;
    
    // โหลดจาก LocalStorage ถ้าเคยมีสถานะเปิด/ปิดเมนูที่บันทึกไว้
    const localMenus = localStorage.getItem('meMenu_mock_menus');
    if (localMenus) {
      try {
        $scope.menus = JSON.parse(localMenus);
      } catch (e) {
        $scope.menus = angular.copy(APP_CONFIG.DEFAULT_MENUS);
      }
    } else {
      $scope.menus = angular.copy(APP_CONFIG.DEFAULT_MENUS);
    }
    $scope.extractCategories();
  };

  /**
   * สรุปรายการหมวดหมู่อาหาร
   */
  $scope.extractCategories = function() {
    const catSet = new Set();
    $scope.menus.forEach(item => {
      if (item.category) catSet.add(item.category);
    });
    $scope.categories = ['ทั้งหมด', ...Array.from(catSet)];
  };

  /**
   * ตัวกรองเมนูตามหมวดหมู่และคำค้นหา
   */
  $scope.filterMenu = function(item) {
    const matchCategory = ($scope.selectedCategory === 'ทั้งหมด') || (item.category === $scope.selectedCategory);
    const matchSearch = !$scope.searchKeyword || 
      item.name.toLowerCase().includes($scope.searchKeyword.toLowerCase()) || 
      (item.description && item.description.toLowerCase().includes($scope.searchKeyword.toLowerCase()));
    return matchCategory && matchSearch;
  };

  $scope.selectCategory = function(cat) {
    $scope.selectedCategory = cat;
  };

  /**
   * เปิด Modal ปรับแต่งตัวเลือกอาหาร
   */
  $scope.openOptionsModal = function(item) {
    if (item.status === 'OUT_OF_STOCK') {
      $scope.showToast('⚠️ ขออภัย เมนูนี้หมดชั่วคราว');
      return;
    }

    $scope.activeItem = angular.copy(item);
    $scope.selectedOptions = {};
    $scope.itemNote = '';
    $scope.itemModalQty = 1;

    // ตั้งค่าตัวเลือกเริ่มต้นตัวแรกของแต่ละกลุ่ม
    if ($scope.activeItem.options && $scope.activeItem.options.length > 0) {
      $scope.activeItem.options.forEach(opt => {
        if (opt.choices && opt.choices.length > 0) {
          $scope.selectedOptions[opt.name] = opt.choices[0];
        }
      });
    }

    $scope.isOptionModalOpen = true;
  };

  $scope.selectOptionChoice = function(groupName, choice) {
    $scope.selectedOptions[groupName] = choice;
  };

  $scope.increaseModalQty = function() {
    $scope.itemModalQty++;
  };

  $scope.decreaseModalQty = function() {
    if ($scope.itemModalQty > 1) {
      $scope.itemModalQty--;
    }
  };

  /**
   * ยืนยันการเพิ่มลงตะกร้าจาก Modal
   */
  $scope.confirmAddToCart = function() {
    if (!$scope.activeItem) return;

    // คำนวณราคาพิเศษกรณีมีตัวเลือกบวกเพิ่ม (เช่น พิเศษ +30)
    let extraPrice = 0;
    const optionStrings = [];
    for (const [key, val] of Object.entries($scope.selectedOptions)) {
      optionStrings.push(`${key}: ${val}`);
      if (val.includes('+30')) extraPrice += 30;
      if (val.includes('+20')) extraPrice += 20;
      if (val.includes('+10')) extraPrice += 10;
    }

    const unitPrice = $scope.activeItem.price + extraPrice;
    const optSummary = optionStrings.join(', ');

    // ตรวจสอบว่ามีรายการเดิมที่ตัวเลือกเหมือนกันเป๊ะหรือไม่
    const existingIndex = $scope.cart.findIndex(c => 
      c.menu_id === $scope.activeItem.id && 
      c.selected_options === optSummary && 
      c.item_note === $scope.itemNote
    );

    if (existingIndex > -1) {
      $scope.cart[existingIndex].quantity += $scope.itemModalQty;
      $scope.cart[existingIndex].subtotal = $scope.cart[existingIndex].quantity * $scope.cart[existingIndex].price;
    } else {
      $scope.cart.push({
        menu_id: $scope.activeItem.id,
        menu_name: $scope.activeItem.name,
        image: $scope.activeItem.image,
        price: unitPrice,
        quantity: $scope.itemModalQty,
        subtotal: unitPrice * $scope.itemModalQty,
        selected_options: optSummary,
        item_note: $scope.itemNote
      });
    }

    $scope.showToast(`🛒 เพิ่ม "${$scope.activeItem.name}" ลงตะกร้าแล้ว`);
    $scope.isOptionModalOpen = false;
  };

  /**
   * ปรับจำนวนในตะกร้า
   */
  $scope.increaseCartQty = function(item) {
    item.quantity++;
    item.subtotal = item.quantity * item.price;
  };

  $scope.decreaseCartQty = function(index) {
    if ($scope.cart[index].quantity > 1) {
      $scope.cart[index].quantity--;
      $scope.cart[index].subtotal = $scope.cart[index].quantity * $scope.cart[index].price;
    } else {
      $scope.cart.splice(index, 1);
    }
  };

  $scope.getCartCount = function() {
    return $scope.cart.reduce((total, item) => total + item.quantity, 0);
  };

  $scope.getCartTotal = function() {
    return $scope.cart.reduce((total, item) => total + item.subtotal, 0);
  };

  /**
   * สลับหน้าต่าง Modals
   */
  $scope.toggleCart = function() {
    $scope.isCartOpen = !$scope.isCartOpen;
  };

  $scope.closeCart = function() {
    $scope.isCartOpen = false;
  };

  $scope.closeOptionModal = function() {
    $scope.isOptionModalOpen = false;
  };

  $scope.openTableModal = function() {
    $scope.isTableModalOpen = true;
  };

  $scope.closeTableModal = function() {
    $scope.isTableModalOpen = false;
  };

  $scope.setTableNumber = function(table) {
    $scope.tableNo = table;
    $scope.isTableModalOpen = false;
    $scope.showToast(`📌 ระบุโต๊ะ: ${table}`);
  };

  /**
   * ส่งคำสั่งซื้อ (Submit Order)
   */
  $scope.submitOrder = function() {
    if ($scope.cart.length === 0) {
      $scope.showToast('⚠️ ตะกร้าว่างเปล่า กรุณาเลือกรายการอาหาร');
      return;
    }

    if (!$scope.tableNo) {
      $scope.showToast('⚠️ กรุณาระบุหมายเลขโต๊ะ');
      $scope.openTableModal();
      return;
    }

    $scope.isSubmitting = true;

    const payload = {
      action: 'createOrder',
      table_no: $scope.tableNo,
      customer_name: $scope.customerName || 'ลูกค้า ' + $scope.tableNo,
      phone: $scope.customerPhone || '-',
      total_amount: $scope.getCartTotal(),
      payment_type: $scope.paymentType,
      note: $scope.orderNote,
      items: $scope.cart
    };

    if (APP_CONFIG.GOOGLE_SCRIPT_URL && APP_CONFIG.GOOGLE_SCRIPT_URL.trim() !== '') {
      // ส่งเข้า Google Apps Script API
      $http.post(APP_CONFIG.GOOGLE_SCRIPT_URL, JSON.stringify(payload), {
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      })
      .then(function(res) {
        $scope.isSubmitting = false;
        if (res.data && res.data.success) {
          $scope.handleOrderSuccess(res.data.order_id, payload);
        } else {
          // ถ้า Script ตอบกลับ error ให้สำรองแบบ Mock
          $scope.handleOrderSuccessMock(payload);
        }
      })
      .catch(function(err) {
        $scope.isSubmitting = false;
        console.warn('Network issue with GAS, falling back to local storage', err);
        $scope.handleOrderSuccessMock(payload);
      });
    } else {
      // บันทึกลง LocalStorage สำหรับ Mock Dashboard
      $timeout(function() {
        $scope.isSubmitting = false;
        $scope.handleOrderSuccessMock(payload);
      }, 600);
    }
  };

  $scope.handleOrderSuccessMock = function(payload) {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    const mockOrderId = `ORD-${dateStr}-${rand}`;

    // บันทึกลง Mock Orders ใน localStorage เพื่อให้หน้า admin.html ดึงไปแสดงได้
    let localOrders = [];
    try {
      localOrders = JSON.parse(localStorage.getItem('meMenu_mock_orders')) || [];
    } catch(e) { localOrders = []; }

    const newOrderObj = {
      order_id: mockOrderId,
      created_at: now.toLocaleString('th-TH'),
      table_no: payload.table_no,
      customer_name: payload.customer_name,
      phone: payload.phone,
      total_amount: payload.total_amount,
      status: 'PENDING',
      payment_type: payload.payment_type,
      note: payload.note,
      items: payload.items
    };

    localOrders.unshift(newOrderObj);
    localStorage.setItem('meMenu_mock_orders', JSON.stringify(localOrders));

    $scope.handleOrderSuccess(mockOrderId, payload);
  };

  $scope.handleOrderSuccess = function(orderId, payload) {
    $scope.lastOrder = {
      order_id: orderId,
      created_at: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      table_no: payload.table_no,
      customer_name: payload.customer_name,
      total_amount: payload.total_amount,
      payment_type: payload.payment_type,
      status: 'PENDING',
      items: angular.copy($scope.cart)
    };

    localStorage.setItem('meMenu_last_order', JSON.stringify($scope.lastOrder));

    // เคลียร์ตะกร้าและปิด modal
    $scope.cart = [];
    $scope.isCartOpen = false;
    $scope.isSuccessModalOpen = true;
  };

  $scope.closeSuccessModal = function() {
    $scope.isSuccessModalOpen = false;
  };

  $scope.openTrackingModal = function() {
    $scope.isTrackingModalOpen = true;
  };

  $scope.closeTrackingModal = function() {
    $scope.isTrackingModalOpen = false;
  };

  /**
   * แสดง Toast ข้อความ
   */
  $scope.showToast = function(msg) {
    const toast = { id: Date.now(), message: msg };
    $scope.toasts.push(toast);
    $timeout(function() {
      $scope.toasts = $scope.toasts.filter(t => t.id !== toast.id);
    }, 3000);
  };

  // เรียก Init อัตโนมัติ
  $scope.init();
}]);
