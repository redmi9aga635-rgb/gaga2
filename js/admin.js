/**
 * meMenu - Merchant Admin Dashboard AngularJS Controller
 */
angular.module('meMenuAdminApp', [])
.controller('AdminController', ['$scope', '$http', '$interval', '$timeout', function($scope, $http, $interval, $timeout) {

  // State Variables
  $scope.settings = APP_CONFIG.DEFAULT_SETTINGS;
  $scope.orders = [];
  $scope.menus = [];
  $scope.activeTab = 'kanban'; // 'kanban' | 'menus' | 'history'
  $scope.searchQuery = '';
  $scope.isLoading = false;
  $scope.isSoundEnabled = true;
  $scope.lastKnownOrderIds = new Set();
  $scope.activePrintOrder = null;
  $scope.toasts = [];

  // Polling Timer
  let pollingPromise = null;

  /**
   * เริ่มต้นระบบแดชบอร์ด
   */
  $scope.init = function() {
    $scope.loadData(true);
    
    // ตั้งเวลาดึงออเดอร์ใหม่อัตโนมัติ (Polling)
    const intervalTime = APP_CONFIG.POLLING_INTERVAL || 10000;
    pollingPromise = $interval(function() {
      $scope.fetchOrdersSilent();
    }, intervalTime);

    // ทำความสะอาด interval เมื่อออกจากหน้า
    $scope.$on('$destroy', function() {
      if (pollingPromise) $interval.cancel(pollingPromise);
    });
  };

  /**
   * ดึงข้อมูลทั้งหมด (เมนู + ออเดอร์)
   */
  $scope.loadData = function(showLoading) {
    if (showLoading) $scope.isLoading = true;

    if (APP_CONFIG.GOOGLE_SCRIPT_URL && APP_CONFIG.GOOGLE_SCRIPT_URL.trim() !== '') {
      // ดึงข้อมูลจาก Google Apps Script
      $http.get(APP_CONFIG.GOOGLE_SCRIPT_URL + '?action=getOrders')
        .then(function(res) {
          $scope.isLoading = false;
          if (res.data && res.data.success) {
            $scope.processIncomingOrders(res.data.orders || []);
          } else {
            $scope.loadMockData();
          }
        })
        .catch(function(err) {
          $scope.isLoading = false;
          console.warn('Cannot fetch orders from GAS, loading mock orders.', err);
          $scope.loadMockData();
        });

      // ดึงข้อมูลเมนู
      $http.get(APP_CONFIG.GOOGLE_SCRIPT_URL + '?action=getInitData')
        .then(function(res) {
          if (res.data && res.data.success) {
            if (res.data.menus) $scope.menus = res.data.menus;
            if (res.data.settings) $scope.settings = Object.assign({}, APP_CONFIG.DEFAULT_SETTINGS, res.data.settings);
          }
        });
    } else {
      $scope.isLoading = false;
      $scope.loadMockData();
    }
  };

  /**
   * ดึงออเดอร์แบบเงียบๆ (Background Polling)
   */
  $scope.fetchOrdersSilent = function() {
    if (APP_CONFIG.GOOGLE_SCRIPT_URL && APP_CONFIG.GOOGLE_SCRIPT_URL.trim() !== '') {
      $http.get(APP_CONFIG.GOOGLE_SCRIPT_URL + '?action=getOrders')
        .then(function(res) {
          if (res.data && res.data.success) {
            $scope.processIncomingOrders(res.data.orders || []);
          }
        });
    } else {
      // ตรวจสอบ mock orders จาก LocalStorage
      $scope.loadMockData();
    }
  };

  /**
   * โหลดข้อมูลจำลองจาก LocalStorage (Mock Mode)
   */
  $scope.loadMockData = function() {
    let mockOrders = [];
    try {
      mockOrders = JSON.parse(localStorage.getItem('meMenu_mock_orders')) || [];
    } catch(e) { mockOrders = []; }

    // ถ้ายังไม่มีออเดอร์จำลอง ให้สร้างตัวอย่าง 2-3 ออเดอร์
    if (mockOrders.length === 0) {
      mockOrders = [
        {
          order_id: 'ORD-20260819-1001',
          created_at: '11:15 น.',
          table_no: 'โต๊ะ 3',
          customer_name: 'คุณสมชาย',
          phone: '081-234-5678',
          total_amount: 270,
          status: 'PENDING',
          payment_type: 'พร้อมเพย์',
          note: 'ขอพริกน้ำปลาเพิ่มด้วยครับ',
          items: [
            { menu_name: 'ส้มตำไทยใส่ปลาร้า', price: 60, quantity: 1, selected_options: 'ระดับความเผ็ด: เผ็ดจี๊ดจ๊าด (5 เม็ดขึ้นไป), รสชาติ: เปรี้ยวหวานนำ', subtotal: 60 },
            { menu_name: 'ต้มแซ่บเนื้อน่องลาย', price: 120, quantity: 1, selected_options: 'ระดับความเผ็ด: เผ็ดมาก, ผักโรย: ใส่ผักทุกอย่าง', subtotal: 120 },
            { menu_name: 'คอหมูย่างเตาถ่านจิ้มแจ่ว', price: 90, quantity: 1, selected_options: 'ขนาด: ธรรมดา (90.-), เลือกเนื้อหมู: ติดมันปกติ', subtotal: 90 }
          ]
        },
        {
          order_id: 'ORD-20260819-1002',
          created_at: '11:05 น.',
          table_no: 'โต๊ะ 1',
          customer_name: 'คุณวิภา',
          phone: '089-999-8888',
          total_amount: 230,
          status: 'COOKING',
          payment_type: 'เงินสด',
          note: 'เด็กทานด้วย ไม่เผ็ดนะคะ',
          items: [
            { menu_name: 'ยำทะเลรวมมิตรน้ำยำแซ่บ', price: 150, quantity: 1, selected_options: 'ประเภทน้ำยำ: ยำน้ำใส (ไม่ใส่ปลาร้า), ระดับความเผ็ด: เผ็ดน้อย', subtotal: 150 },
            { menu_name: 'ลาบหมูแซ่บข้าวคั่วหอม', price: 80, quantity: 1, selected_options: 'ระดับความเผ็ด: เผ็ดน้อย, เครื่องใน: เนื้อหมูล้วน (ไม่ใส่เครื่องใน)', subtotal: 80 }
          ]
        }
      ];
      localStorage.setItem('meMenu_mock_orders', JSON.stringify(mockOrders));
    }

    $scope.processIncomingOrders(mockOrders);

    // โหลดเมนู mock
    const localMenus = localStorage.getItem('meMenu_mock_menus');
    if (localMenus) {
      try { $scope.menus = JSON.parse(localMenus); } catch(e) { $scope.menus = angular.copy(APP_CONFIG.DEFAULT_MENUS); }
    } else {
      $scope.menus = angular.copy(APP_CONFIG.DEFAULT_MENUS);
    }
  };

  /**
   * ประมวลผลและตรวจจับออเดอร์ใหม่เพื่อเล่นเสียงเตือน
   */
  $scope.processIncomingOrders = function(incomingOrders) {
    let hasNewPendingOrder = false;

    incomingOrders.forEach(ord => {
      if (!$scope.lastKnownOrderIds.has(ord.order_id)) {
        $scope.lastKnownOrderIds.add(ord.order_id);
        if (ord.status === 'PENDING') {
          hasNewPendingOrder = true;
        }
      }
    });

    if (hasNewPendingOrder && $scope.isSoundEnabled) {
      $scope.playChimeSound();
      $scope.showToast('🔔 มีออเดอร์ใหม่เข้ามา!');
    }

    $scope.orders = incomingOrders;
  };

  /**
   * สังเคราะห์เสียงกระดิ่งร้านอาหาร (Audio Chime Synth) โดยใช้ Web Audio API
   */
  $scope.playChimeSound = function() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      // เล่น 2 โน้ต (Ding-Dong: D5 -> A5)
      const playTone = function(freq, startTime, duration) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        
        gain.gain.setValueAtTime(0.3, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + duration);
      };

      const now = ctx.currentTime;
      playTone(587.33, now, 0.6);        // D5
      playTone(880.00, now + 0.15, 0.9);  // A5
    } catch(e) {
      console.log('Audio chime error:', e);
    }
  };

  $scope.toggleSound = function() {
    $scope.isSoundEnabled = !$scope.isSoundEnabled;
    if ($scope.isSoundEnabled) {
      $scope.playChimeSound();
      $scope.showToast('🔊 เปิดเสียงแจ้งเตือนแล้ว');
    } else {
      $scope.showToast('🔇 ปิดเสียงแจ้งเตือนแล้ว');
    }
  };

  /**
   * อัปเดตสถานะออเดอร์ (Pending -> Cooking -> Completed / Cancelled)
   */
  $scope.updateStatus = function(order, newStatus) {
    const prevStatus = order.status;
    order.status = newStatus;

    if (APP_CONFIG.GOOGLE_SCRIPT_URL && APP_CONFIG.GOOGLE_SCRIPT_URL.trim() !== '') {
      $http.post(APP_CONFIG.GOOGLE_SCRIPT_URL, JSON.stringify({
        action: 'updateOrderStatus',
        order_id: order.order_id,
        status: newStatus
      }), { headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
      .then(function(res) {
        if (res.data && res.data.success) {
          $scope.showToast(`✅ อัปเดต ${order.order_id} เป็น ${newStatus}`);
        } else {
          $scope.syncMockOrderStatus(order.order_id, newStatus);
        }
      })
      .catch(function(err) {
        $scope.syncMockOrderStatus(order.order_id, newStatus);
      });
    } else {
      $scope.syncMockOrderStatus(order.order_id, newStatus);
      $scope.showToast(`✅ อัปเดต ${order.order_id} เป็น ${newStatus}`);
    }
  };

  $scope.syncMockOrderStatus = function(orderId, newStatus) {
    let mockOrders = [];
    try { mockOrders = JSON.parse(localStorage.getItem('meMenu_mock_orders')) || []; } catch(e) {}
    const target = mockOrders.find(o => o.order_id === orderId);
    if (target) {
      target.status = newStatus;
      localStorage.setItem('meMenu_mock_orders', JSON.stringify(mockOrders));
    }
  };

  /**
   * สลับสถานะเมนู (Available <-> Out of Stock)
   */
  $scope.toggleMenuStatus = function(menu) {
    const newStatus = (menu.status === 'AVAILABLE') ? 'OUT_OF_STOCK' : 'AVAILABLE';
    menu.status = newStatus;

    if (APP_CONFIG.GOOGLE_SCRIPT_URL && APP_CONFIG.GOOGLE_SCRIPT_URL.trim() !== '') {
      $http.post(APP_CONFIG.GOOGLE_SCRIPT_URL, JSON.stringify({
        action: 'toggleMenuStatus',
        menu_id: menu.id,
        status: newStatus
      }), { headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
    }

    // บันทึกลง LocalStorage
    localStorage.setItem('meMenu_mock_menus', JSON.stringify($scope.menus));
    $scope.showToast(`🍔 "${menu.name}" เปลี่ยนสถานะเป็น: ${newStatus === 'AVAILABLE' ? 'พร้อมขาย' : 'สินค้าหมด'}`);
  };

  /**
   * พิมพ์ใบเสร็จ (Thermal Receipt Print)
   */
  $scope.printOrder = function(order) {
    $scope.activePrintOrder = order;
    $timeout(function() {
      window.print();
    }, 150);
  };

  /**
   * สถิติ Metrics ต่างๆ
   */
  $scope.getPendingOrders = function() {
    return $scope.orders.filter(o => o.status === 'PENDING' && $scope.matchesSearch(o));
  };

  $scope.getCookingOrders = function() {
    return $scope.orders.filter(o => o.status === 'COOKING' && $scope.matchesSearch(o));
  };

  $scope.getCompletedOrders = function() {
    return $scope.orders.filter(o => o.status === 'COMPLETED' && $scope.matchesSearch(o));
  };

  $scope.getStats = function() {
    const pending = $scope.orders.filter(o => o.status === 'PENDING').length;
    const cooking = $scope.orders.filter(o => o.status === 'COOKING').length;
    const completed = $scope.orders.filter(o => o.status === 'COMPLETED').length;
    const revenue = $scope.orders
      .filter(o => o.status === 'COMPLETED')
      .reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);

    return { pending, cooking, completed, revenue };
  };

  $scope.matchesSearch = function(order) {
    if (!$scope.searchQuery) return true;
    const q = $scope.searchQuery.toLowerCase();
    return (
      (order.order_id && order.order_id.toLowerCase().includes(q)) ||
      (order.table_no && order.table_no.toLowerCase().includes(q)) ||
      (order.customer_name && order.customer_name.toLowerCase().includes(q))
    );
  };

  $scope.switchTab = function(tabName) {
    $scope.activeTab = tabName;
  };

  $scope.showToast = function(msg) {
    const toast = { id: Date.now(), message: msg };
    $scope.toasts.push(toast);
    $timeout(function() {
      $scope.toasts = $scope.toasts.filter(t => t.id !== toast.id);
    }, 3000);
  };

  // Run Init
  $scope.init();
}]);
