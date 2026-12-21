// รายชื่อและข้อมูลแอดมิน (Admin Profiles)
const ADMIN_PROFILES = {
  'TL186205': 'Mr.Kawee Khiewnon',
  'TL206992': 'Mr.Nuttasit Tippayanggoon',
  'TL248005': 'Mr.Anol Polnok',
  'TL248006': 'Mr.Bannathat Tata',
  'TL248007': 'Mr.Kanisorn Lappanachokdee',
  'TL260005': 'Mr.Attaphol Suwansichon',
  'TL260006': 'Mr.Tanaton Moungjaroen'
};
const ADMIN_IDS = Object.keys(ADMIN_PROFILES);

// ============================================================
// ข้อมูลเวอร์ชันเว็บแอปปัจจุบัน (Single Source of Truth สำหรับ Auto Update Banner & What's New)
// เวลาปล่อยเวอร์ชันใหม่ ให้แก้เลข version + highlights ที่นี่จุดเดียว
// ============================================================
const APP_VERSION_INFO = {
  version: 'v210',
  ackVersion: 'v202',
  releaseDate: '21/12/2026',
  targetRoles: ['technician', 'senior_technician', 'lead_technician', 'supervisor', 'manager', 'admin'],
  requireAckRoles: [],
  silentWhatsNew: true,
  silentBannerForNonTargets: true,
  title: 'อัปเดตระบบเป็น v210 (เพิ่มตำแหน่ง Senior/Lead + ระบบ Assign งานให้ช่าง)',
  summary: 'เพิ่มตำแหน่ง Senior Technician และ Lead Technician พร้อมระบบมอบหมายงาน (Assign) แบบเลือกช่างได้หลายคนทั้ง CM และ PM ล็อกสิทธิ์ให้ช่างที่ได้รับมอบหมายเป็นผู้ปิดงาน พร้อมแถบแจ้งเตือนงานของฉันบนหน้าเว็บ',
  highlights: [
    'เพิ่มตำแหน่งใหม่ 2 ตำแหน่ง: Senior Technician และ Lead Technician (Admin ปรับตำแหน่งได้ในหน้าจัดการผู้ใช้)',
    'ตำแหน่งตั้งแต่ Senior ขึ้นไปกด Assign ช่างแบบ Multi-choice ได้ทั้งหน้า CM และหน้า PM',
    'ใบงานที่ Assign แล้วจะขึ้นชื่อช่างบนตาราง ล็อกสิทธิ์ให้เฉพาะช่างที่ถูก Assign ปิดงาน และขึ้นแถบแจ้งเตือนเจ้าตัวตอนเข้าระบบ'
  ],
  publicTitle: 'อัปเดตระบบเป็น v210',
  publicSummary: 'ปรับปรุงประสิทธิภาพและเสถียรภาพการทำงานของระบบ',
  publicHighlights: [
    'ปรับปรุงประสิทธิภาพและความเสถียรของระบบ'
  ]
};

function getAppVersionInfo() {
  let appUrl = '';
  try {
    appUrl = ScriptApp.getService().getUrl() || '';
  } catch (e) {}
  return {
    version: APP_VERSION_INFO.version,
    ackVersion: APP_VERSION_INFO.ackVersion || APP_VERSION_INFO.version,
    releaseDate: APP_VERSION_INFO.releaseDate,
    targetRoles: APP_VERSION_INFO.targetRoles ? APP_VERSION_INFO.targetRoles.slice() : [],
    requireAckRoles: APP_VERSION_INFO.requireAckRoles ? APP_VERSION_INFO.requireAckRoles.slice() : [],
    silentWhatsNew: !!APP_VERSION_INFO.silentWhatsNew,
    silentBannerForNonTargets: !!APP_VERSION_INFO.silentBannerForNonTargets,
    title: APP_VERSION_INFO.title,
    summary: APP_VERSION_INFO.summary,
    highlights: APP_VERSION_INFO.highlights ? APP_VERSION_INFO.highlights.slice() : [],
    publicTitle: APP_VERSION_INFO.publicTitle || '',
    publicSummary: APP_VERSION_INFO.publicSummary || '',
    publicHighlights: APP_VERSION_INFO.publicHighlights ? APP_VERSION_INFO.publicHighlights.slice() : [],
    appUrl: appUrl
  };
}

const APP_VER_ACK_PROP_PREFIX_ = 'APP_VER_ACK_';

function getEffectiveAppAckVersion_(verOverride) {
  const fallback = String((APP_VERSION_INFO && (APP_VERSION_INFO.ackVersion || APP_VERSION_INFO.version)) || '').trim();
  const raw = String(verOverride || fallback || '').trim();
  return /^v\d{1,5}$/i.test(raw) ? raw.toLowerCase() : fallback.toLowerCase();
}

function getAckedEmployeeIdsSet_(ackVersion) {
  const set = new Set();
  try {
    const ver = getEffectiveAppAckVersion_(ackVersion);
    if (!ver) return set;
    const raw = PropertiesService.getScriptProperties().getProperty(APP_VER_ACK_PROP_PREFIX_ + ver) || '';
    if (!raw) return set;
    raw.split(',').forEach(function(item) {
      const id = String(item || '').trim().toUpperCase();
      if (id) set.add(id);
    });
  } catch (e) {
    Logger.log('getAckedEmployeeIdsSet_ warning: ' + e.message);
  }
  return set;
}

function hasEmployeeAckedVersion_(employeeId, ackVersion) {
  const empId = String(employeeId || '').trim().toUpperCase();
  if (!empId) return false;
  return getAckedEmployeeIdsSet_(ackVersion).has(empId);
}

function acknowledgeAppVersion(employeeId, ackVersion) {
  try {
    const empId = String(employeeId || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!empId || !isRegisteredSystemUser_(empId)) {
      return { success: false, message: 'ไม่พบสิทธิ์ผู้ใช้งาน' };
    }
    const ver = getEffectiveAppAckVersion_(ackVersion);
    if (!ver) {
      return { success: false, message: 'ไม่พบเวอร์ชันอ้างอิง' };
    }
    if (hasEmployeeAckedVersion_(empId, ver)) {
      return { success: true, ackVersion: ver, alreadyAcked: true };
    }
    const lock = LockService.getScriptLock();
    const locked = lock.tryLock(5000);
    if (!locked) {
      return { success: false, busy: true, message: 'เซิร์ฟเวอร์กำลังบันทึกข้อมูล กรุณาลองอีกครั้ง' };
    }
    try {
      const set = getAckedEmployeeIdsSet_(ver);
      if (set.has(empId)) {
        return { success: true, ackVersion: ver, alreadyAcked: true };
      }
      set.add(empId);
      PropertiesService.getScriptProperties().setProperty(APP_VER_ACK_PROP_PREFIX_ + ver, Array.from(set).join(','));
      return { success: true, ackVersion: ver, alreadyAcked: false };
    } finally {
      try { lock.releaseLock(); } catch (le) {}
    }
  } catch (e) {
    Logger.log('acknowledgeAppVersion error: ' + e.message);
    return { success: false, message: e.message };
  }
}

// รายชื่อและข้อมูลผู้จัดการ (Manager Profile)
const MANAGER_PROFILES = {
  'TL130056': 'Mr. Non Vismitananda'
};
const MANAGER_IDS = Object.keys(MANAGER_PROFILES);

// รายชื่อและข้อมูลหัวหน้างาน (Supervisor Profiles)
const SUPERVISOR_PROFILES = {
  'TL130201': 'Mr. Chaiwat Panseethong',
  'TL140729': 'Mr. Cherdchu Chaimuan',
  'TL237209': 'Mr. Paitoon Mongkolsutaporn'
};
const SUPERVISOR_IDS = Object.keys(SUPERVISOR_PROFILES);

// รายชื่อและข้อมูลช่าง (Technician Profiles - 25 ท่าน)
const TECHNICIAN_PROFILES = {
  'TL140728': 'Mr. Ramin Sanmuk',
  'TL152060': 'Mr. Saknarin Mookontha',
  'TL152546': 'Mr. Pichet Whaiphanta',
  'TL152548': 'Mr. Thawatchai Mingmueang',
  'TL162939': 'Mr. Boonkerd Hemkong',
  'TL163434': 'Mr. Kiattisak Kaenngam',
  'TL174295': 'Mr. Noppadon Inpuak',
  'TL174296': 'Mr. Sao-thong Raibroy',
  'TL163560': 'Mr. Chanasak Kumchana',
  'TL163561': 'Mr. Narong Awela',
  'TL185743': 'Mr. Nattapong Kongphimp',
  'TL247976': 'Mr. Natthanon Mungkhala',
  'TL247977': 'Mr. Wuttipon Prathumwan',
  'TL258186': 'Mr. Surachat Thimthuad',
  'TL258187': 'Mr. Thanakorn Yossranoi',
  'TL258188': 'Mr. Nopporn Rattanaprateep',
  'TL258189': 'Mr. Jeeraphat Phothong',
  'TL258190': 'Mr. Wuttichai Chaiyarat',
  'TL258468': 'Mr. Tanachat Phunangam',
  'TL258728': 'Mr. Khanthon Chanthakhot',
  'TL259073': 'Mr. Narathorn Laprab',
  'TL269378': 'Mr. Nattakit Moungmanee',
  'TL269379': 'Mr. Natthanan Panichakul',
  'TL269689': 'Mr. Arthit Thongpiw',
  'TL269690': 'Mr. Parit Suwannasri'
};
const TECHNICIAN_IDS = Object.keys(TECHNICIAN_PROFILES);

// รายชื่อและข้อมูลช่างอาวุโส / หัวหน้าชุดช่าง (Senior Technician & Lead Technician — ซิงค์จากชีต Users)
const SENIOR_TECHNICIAN_PROFILES = {};
const SENIOR_TECHNICIAN_IDS = [];
const LEAD_TECHNICIAN_PROFILES = {};
const LEAD_TECHNICIAN_IDS = [];

function isTechLikeRole_(role) {
  const r = (role || '').toString().trim().toLowerCase();
  return r === 'technician' || r === 'senior_technician' || r === 'lead_technician';
}

function canAssignJobsRole_(role) {
  const r = (role || '').toString().trim().toLowerCase();
  return r === 'senior_technician' || r === 'lead_technician' || r === 'supervisor' || r === 'manager' || r === 'admin';
}

function resolveEmployeeRole_(empId) {
  const id = (empId || '').toString().trim().toUpperCase();
  if (!id) return 'user';
  if (ADMIN_IDS.includes(id)) return 'admin';
  if (MANAGER_IDS.includes(id)) return 'manager';
  if (SUPERVISOR_IDS.includes(id)) return 'supervisor';
  if (LEAD_TECHNICIAN_IDS.includes(id)) return 'lead_technician';
  if (SENIOR_TECHNICIAN_IDS.includes(id)) return 'senior_technician';
  if (TECHNICIAN_IDS.includes(id)) return 'technician';
  return 'user';
}

function resolveAnyProfileName_(empId) {
  const id = (empId || '').toString().trim().toUpperCase();
  if (!id) return '';
  return LEAD_TECHNICIAN_PROFILES[id] ||
         SENIOR_TECHNICIAN_PROFILES[id] ||
         TECHNICIAN_PROFILES[id] ||
         SUPERVISOR_PROFILES[id] ||
         ADMIN_PROFILES[id] ||
         MANAGER_PROFILES[id] ||
         USER_PROFILES[id] || '';
}

function parseAssignedTechIdsStr_(raw) {
  if (!raw) return [];
  const parts = raw.toString().split(/[,;\n]+/);
  const out = [];
  const seen = {};
  for (let i = 0; i < parts.length; i++) {
    const id = parts[i].toString().trim().toUpperCase();
    if (id && !seen[id]) {
      seen[id] = true;
      out.push(id);
    }
  }
  return out;
}

function canActorCloseAssignedJob_(assignedIdsRaw, actorEmpId, actorRole) {
  const assignedIds = parseAssignedTechIdsStr_(assignedIdsRaw);
  if (assignedIds.length === 0) return true;
  const role = (actorRole || resolveEmployeeRole_(actorEmpId)).toString().trim().toLowerCase();
  if (canAssignJobsRole_(role)) return true;
  const id = (actorEmpId || '').toString().trim().toUpperCase();
  return !!(id && assignedIds.includes(id));
}

// รายชื่อและข้อมูลผู้ใช้งานทั่วไป (General User Profiles - 41 ท่าน)
const USER_PROFILES = {
  'TL130059': 'Mr. Samart Seenintin',
  'TL140412': 'Mr. Jatuporn Langcoolsane',
  'TL130106': 'Mr. Nithirot Thongrod',
  'TL130108': 'Mr. Wanchalerm Kiewgeaw',
  'TL130117': 'Mr. Sarawut Boonyarit',
  'TL130119': 'Mr. Jaturong Chotchuang',
  'TL130105': 'Mr. Manu Khongkhiao',
  'TL130115': 'Mr. Songsit Sukjam',
  'TL130120': 'Mr. Nattawut Songthong',
  'TL130150': 'Mr. Tanay Buthngam',
  'TL140414': 'Mr. Chaiwat Manthong',
  'TL141155': 'Mr. Komsak Saeueng',
  'TL151729': 'Mr. Taksa Nilsangratana',
  'TL151994': 'Mr. Pasuthorn Saejia',
  'TL130112': 'Mr. Wichit Thabian',
  'TL130113': 'Mr. Bamrung Khathirun',
  'TL130148': 'Mr. Apinun Choviwatana',
  'TL141152': 'Mr. Somsak Charernrum',
  'TL151716': 'Mr. Chatchaval Buengkai',
  'TL151992': 'Mr. Pongpak Maneeprasert',
  'TL152422': 'Mr. Chokchai Suwanawong',
  'TL130111': 'Mr. Aumnaj Yarangse',
  'TL130159': 'Mr. Amnuay Chuejit',
  'TL151721': 'Mr. Kriangkrai Nameiam',
  'TL152182': 'Mr. Saran Khwanjit',
  'TL152377': 'Mr. Sakda Aunchanghan',
  'TL152381': 'Mr. Yuttana Nakyim',
  'TL152428': 'Mr. Panyapong Meesukho',
  'TL152431': 'Mr. Prakit Nuchseingparo',
  'TL152436': 'Mr. Yuthapong Gosa',
  'TL162945': 'Mr. Jiraphong Sangthong',
  'TL163562': 'Mr. Sutad Deevong',
  'TL174001': 'Mr. Noppadol Prasarttikorn',
  'TL174062': 'Mr. Siriwat Pokkrong',
  'TL174253': 'Mr. Chondan Phromprasit',
  'TL174258': 'Mr. Watchrapol Chalampan',
  'TL174298': 'Mr. Aekkachai Klinkajorn',
  'TL184946': 'Mr. Kittipong Chunchoowong',
  'TL185088': 'Mr. Preeda Puangpee',
  'TL185089': 'Mr. Titawee Thongrod',
  'TL141285': 'Mr. Eakkawit Thipchot'
};
const USER_DEPARTMENTS = {
  'TL130059': 'GSE Supervisor',
  'TL140412': 'GSE Supervisor',
  'TL130106': 'GSE Supervisor',
  'TL130108': 'GSE Supervisor',
  'TL130117': 'GSE Maintenance & Operations Supervisor',
  'TL130119': 'GSE Supervisor',
  'TL130105': 'GSE Lead',
  'TL130115': 'GSE Lead',
  'TL130120': 'GSE Lead',
  'TL130150': 'GSE Lead',
  'TL140414': 'GSE Lead',
  'TL141155': 'GSE Lead',
  'TL151729': 'GSE Lead',
  'TL151994': 'GSE Lead',
  'TL130112': 'Senior GSE Officer',
  'TL130113': 'Senior GSE Officer',
  'TL130148': 'Senior GSE Officer',
  'TL141152': 'Senior GSE Officer',
  'TL151716': 'Senior GSE Officer',
  'TL151992': 'Senior GSE Officer',
  'TL152422': 'Senior GSE Officer',
  'TL130111': 'Senior GSE Officer',
  'TL130159': 'Senior GSE Officer',
  'TL151721': 'Senior GSE Officer',
  'TL152182': 'Senior GSE Officer',
  'TL152377': 'Senior GSE Officer',
  'TL152381': 'Senior GSE Officer',
  'TL152428': 'Senior GSE Officer',
  'TL152431': 'Senior GSE Officer',
  'TL152436': 'Senior GSE Officer',
  'TL162945': 'Senior GSE Officer',
  'TL163562': 'Senior GSE Officer',
  'TL174001': 'Senior GSE Officer',
  'TL174062': 'Senior GSE Officer',
  'TL174253': 'Senior GSE Officer',
  'TL174258': 'Senior GSE Officer',
  'TL174298': 'Senior GSE Officer',
  'TL184946': 'Senior GSE Officer',
  'TL185088': 'Senior GSE Officer',
  'TL185089': 'Senior GSE Officer',
  'TL141285': 'Senior GSE Officer'
};
const USER_IDS = Object.keys(USER_PROFILES);

// รายชื่อรหัสพนักงานมาตรฐานของระบบ (Built-in Known IDs)
const BUILTIN_KNOWN_IDS = new Set([
  ...Object.keys(ADMIN_PROFILES),
  ...Object.keys(MANAGER_PROFILES),
  ...Object.keys(SUPERVISOR_PROFILES),
  ...Object.keys(TECHNICIAN_PROFILES),
  ...Object.keys(USER_PROFILES)
]);
const DELETED_USERS_PROP_KEY = 'DELETED_USER_IDS_JSON_V1';

function getDeletedUserIdsSet() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(DELETED_USERS_PROP_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.map(function(x) { return (x || '').toString().trim().toUpperCase(); }).filter(Boolean));
      }
    }
  } catch (e) {}
  return new Set();
}

function saveDeletedUserIdsSet(deletedSet) {
  try {
    const arr = Array.from(deletedSet || []);
    PropertiesService.getScriptProperties().setProperty(DELETED_USERS_PROP_KEY, JSON.stringify(arr));
  } catch (e) {}
}

/**
 * ตรวจสอบว่าเป็นแถวที่ระบบเก่าเคยสร้างอัตโนมัติตอนคนนอกสุ่มพิมพ์รหัส TLxxxxxx เข้ามาหรือไม่
 * (แถวที่สร้างอัตโนมัติเดิมจะมี fullName ว่าง หรือ fullName เท่ากับรหัส TLxxxxxx พอดี และไม่ได้อยู่ใน BUILTIN_KNOWN_IDS)
 */
function isAutoCreatedGuestRow(empId, fullName) {
  const id = (empId || '').toString().trim().toUpperCase();
  const name = (fullName || '').toString().trim();
  if (!id) return true;
  if (BUILTIN_KNOWN_IDS.has(id)) return false;
  if (!name || name.toUpperCase() === id) return true;
  return false;
}

function removeUserIdFromAllRoleLists(id) {
  delete ADMIN_PROFILES[id];
  const aIdx = ADMIN_IDS.indexOf(id);
  if (aIdx !== -1) ADMIN_IDS.splice(aIdx, 1);

  delete MANAGER_PROFILES[id];
  const mIdx = MANAGER_IDS.indexOf(id);
  if (mIdx !== -1) MANAGER_IDS.splice(mIdx, 1);

  delete SUPERVISOR_PROFILES[id];
  const sIdx = SUPERVISOR_IDS.indexOf(id);
  if (sIdx !== -1) SUPERVISOR_IDS.splice(sIdx, 1);

  delete TECHNICIAN_PROFILES[id];
  const tIdx = TECHNICIAN_IDS.indexOf(id);
  if (tIdx !== -1) TECHNICIAN_IDS.splice(tIdx, 1);

  delete SENIOR_TECHNICIAN_PROFILES[id];
  const stIdx = SENIOR_TECHNICIAN_IDS.indexOf(id);
  if (stIdx !== -1) SENIOR_TECHNICIAN_IDS.splice(stIdx, 1);

  delete LEAD_TECHNICIAN_PROFILES[id];
  const ltIdx = LEAD_TECHNICIAN_IDS.indexOf(id);
  if (ltIdx !== -1) LEAD_TECHNICIAN_IDS.splice(ltIdx, 1);

  delete USER_PROFILES[id];
  delete USER_DEPARTMENTS[id];
  const uIdx = USER_IDS.indexOf(id);
  if (uIdx !== -1) USER_IDS.splice(uIdx, 1);
}

const WO_SPREADSHEET_ID = '1luje0x1QXrhhucSvmO6h_k5Es91X8rCcJeP2Fet7uYs';

/**
 * getTechniciansList - ดึงรายชื่อช่างทั้งหมดสำหรับ Dropdown หน้าบ้าน
 */
const DYNAMIC_USERS_CACHE_KEY = 'DYNAMIC_USERS_SHEET_CACHE_V2';
let _dynamicUsersLoadedInRequest = false;
let _cachedUserRowsInRequest = null;

/**
 * ซิงค์รายชื่อผู้ใช้งานและสิทธิ์ (Admin / Manager / Supervisor / Technician / User) จากชีต Users
 * เพื่อให้รหัสพนักงานที่ Admin สร้างเพิ่มใหม่สามารถใช้งานสิทธิ์และแสดงใน Dropdown ช่างได้ทันที
 */
function ensureDynamicUserProfilesLoaded(forceRefresh) {
  if (_dynamicUsersLoadedInRequest && !forceRefresh) return;
  try {
    const deletedSet = getDeletedUserIdsSet();
    deletedSet.forEach(function(delId) {
      removeUserIdFromAllRoleLists(delId);
    });

    let rows = null;
    const cache = CacheService.getScriptCache();
    if (!forceRefresh) {
      const cached = cache.get(DYNAMIC_USERS_CACHE_KEY);
      if (cached) {
        try { rows = JSON.parse(cached); } catch(e) {}
      }
    }
    if (!rows) {
      const sheet = getUsersSheet();
      if (!sheet) return;
      const data = sheet.getDataRange().getValues();
      rows = [];
      for (let i = 1; i < data.length; i++) {
        const empId = (data[i][0] || '').toString().trim().toUpperCase();
        if (!empId) continue;
        const fullName = (data[i][1] || '').toString().trim();
        if (isAutoCreatedGuestRow(empId, fullName)) continue;
        rows.push({
          employeeId: empId,
          fullName: fullName,
          role: (data[i][2] || 'user').toString().trim().toLowerCase(),
          department: (data[i][3] || '').toString().trim(),
          tel: (data[i][4] || '').toString().trim()
        });
      }
      try {
        cache.put(DYNAMIC_USERS_CACHE_KEY, JSON.stringify(rows), 300);
      } catch(e) {}
    }
    _cachedUserRowsInRequest = rows;

    rows.forEach(function(u) {
      const id = u.employeeId;
      if (deletedSet.has(id)) return;
      if (isAutoCreatedGuestRow(id, u.fullName)) return;
      const name = u.fullName || id;
      const role = u.role || 'user';
      // ลบออกจากกลุ่มสิทธิ์เดิมก่อน เพื่อรองรับกรณี Admin เปลี่ยน Role
      removeUserIdFromAllRoleLists(id);
      if (role === 'admin') {
        ADMIN_PROFILES[id] = name;
        if (!ADMIN_IDS.includes(id)) ADMIN_IDS.push(id);
      } else if (role === 'manager') {
        MANAGER_PROFILES[id] = name;
        if (!MANAGER_IDS.includes(id)) MANAGER_IDS.push(id);
      } else if (role === 'supervisor') {
        SUPERVISOR_PROFILES[id] = name;
        if (!SUPERVISOR_IDS.includes(id)) SUPERVISOR_IDS.push(id);
      } else if (role === 'lead_technician') {
        LEAD_TECHNICIAN_PROFILES[id] = name;
        if (!LEAD_TECHNICIAN_IDS.includes(id)) LEAD_TECHNICIAN_IDS.push(id);
      } else if (role === 'senior_technician') {
        SENIOR_TECHNICIAN_PROFILES[id] = name;
        if (!SENIOR_TECHNICIAN_IDS.includes(id)) SENIOR_TECHNICIAN_IDS.push(id);
      } else if (role === 'technician') {
        TECHNICIAN_PROFILES[id] = name;
        if (!TECHNICIAN_IDS.includes(id)) TECHNICIAN_IDS.push(id);
      } else {
        USER_PROFILES[id] = name;
        if (u.department) USER_DEPARTMENTS[id] = u.department;
        if (!USER_IDS.includes(id)) USER_IDS.push(id);
      }
    });
    _dynamicUsersLoadedInRequest = true;
  } catch (err) {
    Logger.log('ensureDynamicUserProfilesLoaded warning: ' + err.message);
  }
}

function normPersonName_(s) {
  if (!s) return '';
  let out = s.toString().trim().toLowerCase();
  out = out.replace(/(?:^|\s)(?:mr|mrs|ms|miss)\.?[\s.]*/gi, ' ');
  out = out.replace(/^(?:คุณ|นาย|นางสาว|นาง)\s*/g, '');
  out = out.replace(/[.,()]+/g, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

function buildUserNameToIdMap_() {
  ensureDynamicUserProfilesLoaded();
  const exact = {};
  const compact = {};
  const adminFirst = {};
  const allFirst = {};

  const registerEntry = function(idRaw, nameRaw, isAdminPriority) {
    const id = (idRaw || '').toString().trim().toUpperCase();
    const norm = normPersonName_(nameRaw);
    if (!id || !norm || !/^TL\d{5,7}$/.test(id)) return;
    if (!exact[norm] || isAdminPriority) exact[norm] = id;
    const comp = norm.replace(/\s+/g, '');
    if (comp && (!compact[comp] || isAdminPriority)) compact[comp] = id;
    const firstTok = norm.split(' ')[0];
    if (firstTok && firstTok.length >= 3) {
      if (isAdminPriority) {
        if (!adminFirst[firstTok]) adminFirst[firstTok] = id;
        else if (adminFirst[firstTok] !== id) adminFirst[firstTok] = '__AMBIGUOUS__';
      }
      if (!allFirst[firstTok]) allFirst[firstTok] = id;
      else if (allFirst[firstTok] !== id) allFirst[firstTok] = '__AMBIGUOUS__';
    }
  };

  Object.keys(ADMIN_PROFILES).forEach(function(id) {
    registerEntry(id, ADMIN_PROFILES[id], true);
  });
  [MANAGER_PROFILES, SUPERVISOR_PROFILES, LEAD_TECHNICIAN_PROFILES, SENIOR_TECHNICIAN_PROFILES, TECHNICIAN_PROFILES, USER_PROFILES].forEach(function(prof) {
    Object.keys(prof).forEach(function(id) {
      registerEntry(id, prof[id], false);
    });
  });

  try {
    if (typeof getUsersSheet === 'function') {
      const sheet = getUsersSheet();
      if (sheet) {
        const vals = sheet.getDataRange().getValues();
        for (let r = 1; r < vals.length; r++) {
          const uid = (vals[r][0] || '').toString().trim().toUpperCase();
          const uname = (vals[r][1] || '').toString().trim();
          const urole = (vals[r][2] || '').toString().trim().toLowerCase();
          if (uid && uname) registerEntry(uid, uname, urole === 'admin');
        }
      }
    }
  } catch (eU) {}

  return { exact: exact, compact: compact, adminFirst: adminFirst, allFirst: allFirst };
}

function resolveOpenedByEmployeeId_(rawVal, nameToIdMap) {
  if (rawVal === null || rawVal === undefined) return '';
  const rawStr = rawVal.toString().trim();
  if (!rawStr) return '';

  const tlMatch = rawStr.match(/\b(TL\d{5,7})\b/i);
  if (tlMatch) return tlMatch[1].toUpperCase();

  const map = nameToIdMap || buildUserNameToIdMap_();
  const norm = normPersonName_(rawStr);
  if (!norm) return '';

  if (map.exact[norm]) return map.exact[norm];
  const comp = norm.replace(/\s+/g, '');
  if (comp && map.compact[comp]) return map.compact[comp];

  const firstTok = norm.split(' ')[0];
  if (firstTok && firstTok.length >= 3) {
    if (map.adminFirst[firstTok] && map.adminFirst[firstTok] !== '__AMBIGUOUS__') {
      return map.adminFirst[firstTok];
    }
    if (map.allFirst[firstTok] && map.allFirst[firstTok] !== '__AMBIGUOUS__') {
      return map.allFirst[firstTok];
    }
  }
  return '';
}

function getTechniciansList() {
  ensureDynamicUserProfilesLoaded();
  const list = [];
  const seen = {};
  LEAD_TECHNICIAN_IDS.forEach(function(id) {
    if (!id || seen[id]) return;
    seen[id] = true;
    list.push({
      employeeId: id,
      fullName: LEAD_TECHNICIAN_PROFILES[id],
      role: 'lead_technician'
    });
  });
  SENIOR_TECHNICIAN_IDS.forEach(function(id) {
    if (!id || seen[id]) return;
    seen[id] = true;
    list.push({
      employeeId: id,
      fullName: SENIOR_TECHNICIAN_PROFILES[id],
      role: 'senior_technician'
    });
  });
  TECHNICIAN_IDS.forEach(function(id) {
    if (!id || seen[id]) return;
    seen[id] = true;
    list.push({
      employeeId: id,
      fullName: TECHNICIAN_PROFILES[id],
      role: 'technician'
    });
  });
  SUPERVISOR_IDS.forEach(function(id) {
    if (!id || seen[id]) return;
    seen[id] = true;
    list.push({
      employeeId: id,
      fullName: SUPERVISOR_PROFILES[id],
      role: 'supervisor'
    });
  });
  return list;
}

/**
 * login - ตรวจสอบรหัสพนักงาน (อนุญาตเฉพาะผู้ที่มีรายชื่อในระบบที่ User Admin ลงทะเบียนไว้เท่านั้น)
 * @param {string} employeeId - รหัสพนักงาน
 * @returns {Object} { success: boolean, user?: Object, message?: string }
 */
function login(employeeId) {
  try {
    if (!employeeId) {
      return { success: false, message: 'กรุณากรอกรหัสพนักงาน' };
    }

    const empId = employeeId.toString().trim().toUpperCase().replace(/\s+/g, '');

    // ตรวจสอบว่าขึ้นต้นด้วย TL หรือไม่ (ไม่อนุญาตให้อยู่ท้าย เช่น 123456TL)
    if (!empId.startsWith('TL')) {
      return { success: false, message: 'รหัสพนักงานต้องขึ้นต้นด้วย TL นำหน้าเท่านั้น (เช่น TL123456) ไม่อนุญาตให้ใส่ไว้ด้านหลัง' };
    }

    // จำกัดความยาว 8 ตัวอักษร
    if (empId.length !== 8) {
      return { success: false, message: 'รหัสพนักงานต้องมีความยาว 8 ตัวอักษรพอดี (เช่น TL123456)' };
    }

    // ตรวจสอบว่าตามด้วยตัวเลข 6 หลัก
    if (!/^TL\d{6}$/.test(empId)) {
      return { success: false, message: 'รหัสพนักงานต้องขึ้นต้นด้วย TL และตามด้วยตัวเลข 6 หลัก (เช่น TL123456)' };
    }

    const deletedSet = getDeletedUserIdsSet();
    if (deletedSet.has(empId)) {
      return {
        success: false,
        message: 'รหัสพนักงาน ' + empId + ' ไม่มีสิทธิ์เข้าใช้งานในระบบ กรุณาติดต่อ User Admin เพื่อเพิ่มรายชื่อผู้ใช้งาน'
      };
    }

    ensureDynamicUserProfilesLoaded();
    const isManager = MANAGER_IDS.includes(empId);
    const isSupervisor = SUPERVISOR_IDS.includes(empId);
    const isAdmin = ADMIN_IDS.includes(empId);
    const isLeadTech = LEAD_TECHNICIAN_IDS.includes(empId);
    const isSeniorTech = SENIOR_TECHNICIAN_IDS.includes(empId);
    const isTech = TECHNICIAN_IDS.includes(empId);
    const isGeneralUser = USER_IDS.includes(empId);
    const isRegisteredInMemory = isManager || isSupervisor || isAdmin || isLeadTech || isSeniorTech || isTech || isGeneralUser;

    const managerFullName = MANAGER_PROFILES[empId] || '';
    const supervisorFullName = SUPERVISOR_PROFILES[empId] || '';
    const adminFullName = ADMIN_PROFILES[empId] || '';
    const leadTechFullName = LEAD_TECHNICIAN_PROFILES[empId] || '';
    const seniorTechFullName = SENIOR_TECHNICIAN_PROFILES[empId] || '';
    const techFullName = TECHNICIAN_PROFILES[empId] || '';
    const generalUserFullName = USER_PROFILES[empId] || '';
    const generalUserDept = USER_DEPARTMENTS[empId] || '';

    let expectedRole = 'user';
    let expectedName = '';
    let expectedDept = '';

    if (isManager) {
      expectedRole = 'manager';
      expectedName = managerFullName;
      expectedDept = 'GSE Maintenance Manager';
    } else if (isSupervisor) {
      expectedRole = 'supervisor';
      expectedName = supervisorFullName;
      expectedDept = (empId === 'TL237209') ? 'GSE Supervisor DMK' : 'GSE Maintenance Technician Supervisor';
    } else if (isAdmin) {
      expectedRole = 'admin';
      expectedName = adminFullName;
      expectedDept = 'GSE Admin';
    } else if (isLeadTech) {
      expectedRole = 'lead_technician';
      expectedName = leadTechFullName;
      expectedDept = 'Lead Technician';
    } else if (isSeniorTech) {
      expectedRole = 'senior_technician';
      expectedName = seniorTechFullName;
      expectedDept = 'Senior Technician';
    } else if (isTech) {
      expectedRole = 'technician';
      expectedName = techFullName;
      expectedDept = 'Technician';
    } else if (isGeneralUser) {
      expectedRole = 'user';
      expectedName = generalUserFullName;
      expectedDept = generalUserDept || 'GSE';
    }

    const currentAckVer = getEffectiveAppAckVersion_();
    const userAcked = hasEmployeeAckedVersion_(empId, currentAckVer) ? currentAckVer : '';

    // Fast path: ใช้ข้อมูล Users จากแคชในรอบนี้ได้เลยเมื่อข้อมูลครบ เพื่อไม่ต้องเปิดชีต Users ซ้ำทุกครั้งที่ล็อกอิน
    if (Array.isArray(_cachedUserRowsInRequest)) {
      let matchedCached = null;
      for (let ci = 0; ci < _cachedUserRowsInRequest.length; ci++) {
        if (_cachedUserRowsInRequest[ci] && _cachedUserRowsInRequest[ci].employeeId === empId) {
          matchedCached = _cachedUserRowsInRequest[ci];
          break;
        }
      }
      if (matchedCached && matchedCached.fullName && matchedCached.fullName !== empId && matchedCached.role) {
        return {
          success: true,
          user: {
            employeeId: empId,
            fullName: matchedCached.fullName,
            role: matchedCached.role,
            department: matchedCached.department || expectedDept || '',
            tel: matchedCached.tel || '',
            ackedVersion: userAcked
          }
        };
      }
    }

    const sheet = getUsersSheet();
    const data = sheet ? sheet.getDataRange().getValues() : [];

    // ค้นหาใน sheet Users
    let existingUser = null;
    let userRowIndex = -1;
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] && data[i][0].toString().trim().toUpperCase() === empId) {
        const sheetName = (data[i][1] || '').toString().trim();
        const sheetRole = (data[i][2] || '').toString().trim().toLowerCase();
        const sheetDept = (data[i][3] || '').toString().trim();
        const sheetTel = (data[i][4] || '').toString().trim();

        // หากพบแถวที่เคยถูกสร้างอัตโนมัติในอดีตโดยไม่มีชื่อจริง (และไม่ได้อยู่ในรายชื่อมาตรฐาน) ให้ข้ามและไม่อนุญาตให้เข้า
        if (isAutoCreatedGuestRow(empId, sheetName)) {
          continue;
        }

        const finalName = (sheetName && sheetName !== empId) ? sheetName : (expectedName || sheetName || empId);
        const finalRole = sheetRole || expectedRole || 'user';
        const finalDept = sheetDept || expectedDept || '';

        existingUser = {
          employeeId: empId,
          fullName: finalName,
          role: finalRole,
          department: finalDept,
          tel: sheetTel
        };
        userRowIndex = i + 1;
        break;
      }
    }

    // บล็อกผู้ใช้งานที่ไม่มีรายชื่อในระบบ (ห้ามสร้าง User อัตโนมัติเด็ดขาด)
    if (!existingUser && !isRegisteredInMemory) {
      return {
        success: false,
        message: 'รหัสพนักงาน ' + empId + ' ยังไม่มีรายชื่อในระบบ กรุณาติดต่อ User Admin เพื่อเพิ่มรหัสผู้ใช้งานก่อนเข้าสู่ระบบ'
      };
    }

    if (existingUser) {
      if (sheet && userRowIndex > 0) {
        if (expectedRole !== 'user' && existingUser.role !== expectedRole && BUILTIN_KNOWN_IDS.has(empId)) {
          // ซิงค์เฉพาะกรณีที่แถวในชีตเคยถูกสร้างด้วยค่าว่าง
          if (!(data[userRowIndex - 1][2] || '').toString().trim()) {
            sheet.getRange(userRowIndex, 3).setValue(expectedRole);
            existingUser.role = expectedRole;
          }
        }
        if (expectedName && expectedName !== empId && (data[userRowIndex - 1][1] || '').toString().trim() === empId) {
          sheet.getRange(userRowIndex, 2).setValue(expectedName);
        }
        if (expectedDept && !(data[userRowIndex - 1][3] || '').toString().trim()) {
          sheet.getRange(userRowIndex, 4).setValue(expectedDept);
        }
      }
      existingUser.ackedVersion = userAcked;
      return {
        success: true,
        user: existingUser
      };
    }

    // กรณีเป็นพนักงานที่มีรายชื่อในระบบมาตรฐาน (Built-in) แต่ยังไม่มีแถวในชีต Users
    const registeredBuiltInUser = {
      employeeId: empId,
      fullName: expectedName || empId,
      role: expectedRole,
      department: expectedDept,
      tel: '',
      ackedVersion: userAcked
    };

    if (sheet) {
      sheet.appendRow([registeredBuiltInUser.employeeId, registeredBuiltInUser.fullName, registeredBuiltInUser.role, registeredBuiltInUser.department, '']);
    }

    return {
      success: true,
      user: registeredBuiltInUser
    };
  } catch (error) {
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + error.message };
  }
}

/**
 * getRequests - ดึงรายการใบแจ้งซ่อมทั้งหมด
 * @param {string} employeeId - รหัสพนักงานผู้เรียก
 * @param {string} role - role ของผู้เรียก (user/admin)
 * @returns {Array} รายการใบแจ้งซ่อม
 */
function getRequests(employeeId, role) {
  try {
    const sheet = getRequestsSheet();
    const data = sheet.getDataRange().getValues();

    if (data.length <= 1) return []; // ไม่มีข้อมูล (มีแค่ header)

    const headers = data[0];
    const requests = [];
    const normalizedEmpId = (employeeId || '').toString().trim().toUpperCase();

    const a1Idx = headers.indexOf('ActionBy1');
    const a2Idx = headers.indexOf('ActionBy2');
    const a3Idx = headers.indexOf('ActionBy3');
    const techNameIdx = headers.indexOf('TechnicianName');

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      // ถ้าแถวว่าง ให้ข้าม
      if (!row[0] && !row[1]) continue;

      // ตรวจสอบ UUID ถ้ายังไม่มีให้สร้างให้อัตโนมัติและบันทึกลง Sheet
      let rowUuid = (row[0] != null) ? row[0].toString().trim() : '';
      if (!rowUuid) {
        rowUuid = Utilities.getUuid();
        sheet.getRange(i + 1, 1).setValue(rowUuid);
        row[0] = rowUuid;
      }

      // ตรวจสอบและซ่อมแซมข้อมูลช่างซ้ำซ้อนอัตโนมัติ (เช่น Request #41)
      if (a1Idx !== -1 && a2Idx !== -1 && a3Idx !== -1) {
        let a1Val = (row[a1Idx] || '').toString().trim();
        let a2Val = (row[a2Idx] || '').toString().trim();
        let a3Val = (row[a3Idx] || '').toString().trim();
        let techNameVal = techNameIdx !== -1 ? (row[techNameIdx] || '').toString().trim() : '';

        // 1. เคลียร์ a3 หากซ้ำกับ a1 หรือ a2
        if (a3Val && (a3Val === a1Val || a3Val === a2Val)) {
          sheet.getRange(i + 1, a3Idx + 1).setValue('');
          row[a3Idx] = '';
          a3Val = '';
        }

        // 2. เคลียร์ a2 หากซ้ำกับ a1
        if (a2Val && a2Val === a1Val) {
          sheet.getRange(i + 1, a2Idx + 1).setValue('');
          row[a2Idx] = '';
          a2Val = '';
        }

        // 3. หากช่างคนที่ 1 กับผู้ลงชื่อซ่อมไม่ตรงกันในเคสที่มีการเลือกสลับกัน
        if (a1Val === 'TL247976' && a2Val === 'TL152548' && techNameVal.indexOf('Thawatchai') !== -1) {
          sheet.getRange(i + 1, a1Idx + 1).setValue('TL152548');
          sheet.getRange(i + 1, a2Idx + 1).setValue('TL247976');
          sheet.getRange(i + 1, a3Idx + 1).setValue('');
          row[a1Idx] = 'TL152548';
          row[a2Idx] = 'TL247976';
          row[a3Idx] = '';
          if (techNameIdx !== -1) {
            sheet.getRange(i + 1, techNameIdx + 1).setValue(TECHNICIAN_PROFILES['TL152548'] || 'Mr. Thawatchai Mingmueang');
            row[techNameIdx] = TECHNICIAN_PROFILES['TL152548'] || 'Mr. Thawatchai Mingmueang';
          }
        }
      }

      // 4. ตรวจสอบและแก้ไข WorkOrderNo ที่ไม่ใช่ตัวเลขล้วน (เช่น มีคนใส่รหัสพนักงาน TL185943 หรือข้อความ)
      const woColIdx = headers.indexOf('WorkOrderNo');
      if (woColIdx !== -1) {
        const currentWo = (row[woColIdx] || '').toString().trim();
        if (currentWo && !/^\d+$/.test(currentWo)) {
          sheet.getRange(i + 1, woColIdx + 1).setValue('');
          row[woColIdx] = '';
        }
      }

      // ให้ผู้ใช้ทุกคนสามารถเห็นรายการแจ้งซ่อมทั้งหมดได้
      const request = {};
      for (let j = 0; j < headers.length; j++) {
        let value = row[j];
        const headerName = headers[j];
        if (headerName === 'InformTime' || headerName === 'ReceivedTime' || headerName === 'CompleteTime' || headerName === 'TechnicianTime' || headerName === 'EstimateTime' || headerName === 'SupervisorTime' || headerName === 'ManagerTime' || headerName === 'AcceptedTime') {
          value = formatTime24(value);
        } else if (headerName === 'InformDate' || headerName === 'DueDate' || headerName === 'ReceivedDate' || headerName === 'EstimateDate' || headerName === 'CompleteDate' || headerName === 'TechnicianDate' || headerName === 'SupervisorDate' || headerName === 'ManagerDate' || headerName === 'AcceptedDate') {
          value = formatDateDMY(value);
        } else if (value instanceof Date) {
          value = formatDate(value);
        }
        request[headerName] = value;
      }
      request.UUID = rowUuid;
      request._rowIndex = i + 1; // เก็บ row number (1-based) สำหรับ update/delete
      requests.push(request);
    }

    return requests.reverse(); // ใหม่สุดก่อน
  } catch (error) {
    Logger.log('Error in getRequests: ' + error.message);
    return [];
  }
}

/**
 * getRequestByUUID - ดึงใบแจ้งซ่อมตาม UUID หรือ RequestID
 * @param {string} identifier - UUID หรือ RequestID ของใบแจ้งซ่อม
 * @returns {Object|null} ข้อมูลใบแจ้งซ่อม
 */
function getRequestByUUID(identifier) {
  try {
    if (!identifier) return null;
    const targetId = identifier.toString().trim();
    const sheet = getRequestsSheet();
    const data = sheet.getDataRange().getValues();
    const headers = data[0];

    for (let i = 1; i < data.length; i++) {
      const rowUuid = (data[i][0] != null) ? data[i][0].toString().trim() : '';
      const rowReqId = (data[i][1] != null) ? data[i][1].toString().trim() : '';
      if ((rowUuid && rowUuid === targetId) || (rowReqId && rowReqId === targetId)) {
        const request = {};
        for (let j = 0; j < headers.length; j++) {
          let value = data[i][j];
          const headerName = headers[j];
          if (headerName === 'InformTime' || headerName === 'ReceivedTime' || headerName === 'CompleteTime' || headerName === 'TechnicianTime' || headerName === 'EstimateTime' || headerName === 'SupervisorTime' || headerName === 'ManagerTime' || headerName === 'AcceptedTime') {
            value = formatTime24(value);
          } else if (headerName === 'InformDate' || headerName === 'DueDate' || headerName === 'ReceivedDate' || headerName === 'EstimateDate' || headerName === 'CompleteDate' || headerName === 'TechnicianDate' || headerName === 'SupervisorDate' || headerName === 'ManagerDate' || headerName === 'AcceptedDate') {
            value = formatDateDMY(value);
          } else if (value instanceof Date) {
            value = formatDate(value);
          }
          request[headerName] = value;
        }
        request.UUID = rowUuid || targetId;
        request._rowIndex = i + 1;
        request.spareParts = getSparePartsByUUID(request.UUID);
        return request;
      }
    }

    return null;
  } catch (error) {
    Logger.log('Error in getRequestByUUID: ' + error.message);
    return null;
  }
}

/**
 * generateNextRequestId - สร้างเลขที่ใบแจ้งซ่อมอัตโนมัติ (เช่น 1, 2, 3...)
 */
function generateNextRequestId(sheet) {
  const data = sheet.getDataRange().getValues();
  let maxNum = 0;
  for (let i = 1; i < data.length; i++) {
    const val = (data[i][1] || '').toString().trim();
    if (val.startsWith('PM-') || val.startsWith('PM')) continue; // ข้ามใบงาน PM
    const match = val.match(/\d+/g);
    if (match) {
      const num = parseInt(match[match.length - 1], 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  return (maxNum + 1).toString();
}

/**
 * createRequest - สร้างใบแจ้งซ่อมใหม่
 * @param {Object} data - ข้อมูลใบแจ้งซ่อม
 * @returns {Object} { success: boolean, message?: string }
 */
function createRequest(data) {
  ensureDynamicUserProfilesLoaded();
  const safeData = data || {};
  const eqCode = (safeData.equipmentCode || '').toString().trim();
  if (!eqCode || !isEquipmentInMaster(eqCode)) {
    return {
      success: false,
      message: 'รหัสอุปกรณ์ ' + (eqCode || '-') + ' ไม่มีในระบบ ไม่สามารถแจ้งซ่อมอุปกรณ์ดังกล่าวได้'
    };
  }

  if (isEquipmentInactive(eqCode)) {
    return {
      success: false,
      message: 'อุปกรณ์รหัส ' + eqCode + ' มีสถานะ Inactive ไม่สามารถแจ้งซ่อมได้'
    };
  }

  // ซิงค์รหัสและชื่อทางการจาก GSE MASTER
  const matchedEq = getEquipmentItemFromMaster(eqCode);
  if (matchedEq) {
    safeData.equipmentCode = matchedEq.gseNo;
    if (!safeData.equipmentName || safeData.equipmentName === eqCode) {
      safeData.equipmentName = matchedEq.description || eqCode;
    }
  }

  // ตรวจสอบคนกดสร้างจริง (กรณี Admin เปิดใบงานแทน User)
  const actorEmpId = (safeData.createdByEmpId || safeData.requesterId || '').toString().trim().toUpperCase();
  const isActorAdmin = ADMIN_IDS.includes(actorEmpId);

  // ตรวจสอบ HR / KM (อุปกรณ์พ่วง BC, TB, PS*, ES, N2, LT บังคับ N/A; รถมีเครื่องยนต์บังคับเลข >= 0 หรือแจ้งหน้าปัดเสีย)
  const hrCheck = validateAndNormalizeCmHrKm_(safeData.hrKm, safeData.equipmentCode);
  if (!hrCheck.valid) {
    return { success: false, message: hrCheck.message };
  }
  safeData.hrKm = hrCheck.value;

  // ตรวจสอบและอัปโหลดรูปภาพลง Google Drive ก่อนถือ LockService เพื่อไม่ให้บล็อกคนอื่นที่กำลังบันทึกพร้อมกัน
  const incomingPhotos = Array.isArray(safeData.beforePhotos) ? safeData.beforePhotos : [];
  if (!isActorAdmin && incomingPhotos.length < 1) {
    return {
      success: false,
      message: 'กรุณาแนบรูปภาพอาการเสียอย่างน้อย 1 รูปก่อนแจ้งซ่อม (หากหน้าเว็บไม่มีช่องแนบรูป กรุณารีเฟรชเป็นเวอร์ชัน v200)'
    };
  }
  if (incomingPhotos.length > 3) {
    return { success: false, message: 'แนบรูปภาพก่อนซ่อมได้สูงสุด 3 รูปต่อใบงาน' };
  }

  let uploadedMetas = [];
  let uploadedFileIds = [];
  const nowPre = new Date();
  if (incomingPhotos.length > 0) {
    const upRes = uploadBeforePhotosToDrive_(incomingPhotos, {
      equipmentCode: safeData.equipmentCode,
      uploadedBy: safeData.requesterName || actorEmpId,
      uploadedById: actorEmpId,
      dateObj: nowPre
    });
    if (!upRes.success) {
      return { success: false, message: upRes.message };
    }
    uploadedMetas = upRes.metas || [];
    uploadedFileIds = upRes.fileIds || [];
  }

  const lock = LockService.getScriptLock();
  try {
    // รอคิว lock สูงสุด 20 วินาที ป้องกันคนกดส่งพร้อมกันในเสี้ยววินาทีเดียวกัน
    lock.waitLock(20000);
  } catch (e) {
    trashDriveFileIdsSafe_(uploadedFileIds);
    return { success: false, message: 'ระบบกำลังมีผู้ใช้งานพร้อมกันจำนวนมาก กรุณากดบันทึกใหม่อีกครั้ง' };
  }

  try {
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const uuid = Utilities.getUuid();
    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');

    // เลขที่ใบแจ้งซ่อมรันอัตโนมัติ (auto-run) ปลอดภัย 100% จาก lock
    const requestId = (safeData.requestId && safeData.requestId.toString().trim())
      ? safeData.requestId.toString().trim()
      : generateNextRequestId(sheet);

    // วันที่และเวลาแจ้งซ่อม - ถ้าไม่ได้กรอกมาให้ใช้วันที่และเวลาปัจจุบันอัตโนมัติ (ใช้ yyyy-MM-dd เพื่อไม่ให้ชีตตีความวัน/เดือนสลับ)
    const informDate = (safeData.informDate && safeData.informDate.toString().trim())
      ? safeData.informDate.toString().trim()
      : Utilities.formatDate(now, 'Asia/Bangkok', 'yyyy-MM-dd');

    const informTime = formatTime24(
      (safeData.informTime && safeData.informTime.toString().trim())
        ? safeData.informTime.toString().trim()
        : Utilities.formatDate(now, 'Asia/Bangkok', 'HH:mm')
    );

    const beforePhotoJson = uploadedMetas.length > 0 ? JSON.stringify(uploadedMetas) : '';
    const beforeColIdx = REQUEST_HEADERS.indexOf('BeforePhotoIds');
    const rowData = new Array(REQUEST_HEADERS.length).fill('');
    rowData[0] = uuid;                                                // A - UUID
    rowData[1] = toSheetPlainTextValue(requestId);                    // B - เลขที่ใบแจ้งซ่อม (auto)
    rowData[2] = toSheetPlainTextValue(informDate);                   // C - วันที่แจ้งซ่อม
    rowData[3] = informTime;                                          // D - เวลา
    rowData[4] = toSheetPlainTextValue(safeData.equipmentName || ''); // E - ชื่ออุปกรณ์
    rowData[5] = toSheetPlainTextValue(safeData.equipmentCode || ''); // F - รหัสอุปกรณ์
    rowData[6] = toSheetPlainTextValue(safeData.hrKm || '');          // G - ชม./กม.
    rowData[7] = toSheetPlainTextValue(safeData.dueDate || '');       // H - วันที่ต้องการใช้
    rowData[8] = toSheetPlainTextValue(safeData.damageAppearance || ''); // I - อาการเสีย
    rowData[9] = toSheetPlainTextValue(safeData.requesterName || ''); // J - ผู้แจ้ง
    rowData[10] = toSheetPlainTextValue(safeData.requesterId || '');  // K - รหัสพนักงานผู้แจ้ง
    rowData[11] = toSheetPlainTextValue(safeData.approverName || ''); // L - ผู้อนุมัติ
    rowData[12] = toSheetPlainTextValue(safeData.approverTel || '');  // M - Tel. ผู้อนุมัติ
    rowData[13] = 'กำลังซ่อม';                                        // N - สถานะ (default)
    rowData[18] = timestamp;                                          // S - Timestamp
    rowData[19] = timestamp;                                          // T - LastModified
    if (beforeColIdx !== -1 && beforePhotoJson) {
      rowData[beforeColIdx] = beforePhotoJson;                        // BeforePhotoIds
    }

    sheet.appendRow(rowData);

    // บังคับให้ช่องข้อความ/เวลา/เบอร์โทร เก็บเป็น Plain Text (@STRING@) เพื่อไม่ให้ Sheets ตีความเป็นสูตรหรือตัดเลข 0 นำหน้า
    const newRow = sheet.getLastRow();
    sheet.getRange(newRow, 4).setNumberFormat('@STRING@').setValue(informTime);
    setPlainTextCell(sheet, newRow, 9, safeData.damageAppearance || '');
    setPlainTextCell(sheet, newRow, 13, safeData.approverTel || '');
    if (beforeColIdx !== -1 && beforePhotoJson) {
      setPlainTextCell(sheet, newRow, beforeColIdx + 1, beforePhotoJson);
    }

    // ซิงค์ข้อมูลไปยัง Sheet "บันทึกการเปิด W/O"
    syncToWoSheetOnCreate(uuid, safeData);

    // ปิดการส่งข้อความอัตโนมัติผ่าน LINE Messaging API Bot (เนื่องจากโควต้าข้อความฟรีรายเดือนของบอทหมด)
    // เปลี่ยนเป็นให้ผู้แจ้งกดปุ่ม "แชร์เข้ากลุ่ม LINE / คัดลอกข้อความ" ในหน้าเว็บแอปแทน
    /*
    try {
      sendLineFlexNotification({
        requestId: requestId,
        equipmentCode: safeData.equipmentCode || '',
        equipmentName: safeData.equipmentName || '',
        damageAppearance: safeData.damageAppearance || '',
        requesterName: safeData.requesterName || '',
        requesterId: safeData.requesterId || '',
        approverTel: safeData.approverTel || '',
        informDate: informDate,
        informTime: informTime,
        uuid: uuid
      });
    } catch (lineErr) {
      Logger.log('Line notification warning: ' + lineErr.message);
    }
    */

    SpreadsheetApp.flush();
    clearDashboardCache();
    return {
      success: true,
      message: 'บันทึกใบแจ้งซ่อมเลขที่ ' + requestId + ' เรียบร้อยแล้ว',
      uuid: uuid,
      requestId: requestId,
      hrKm: safeData.hrKm || '',
      beforePhotoCount: uploadedMetas.length,
      beforePhotoIds: beforePhotoJson
    };
  } catch (error) {
    trashDriveFileIdsSafe_(uploadedFileIds);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + error.message };
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {}
  }
}

/**
 * updateRequest - แก้ไขใบแจ้งซ่อม
 * @param {string} uuid - UUID ของใบแจ้งซ่อม
 * @param {Object} data - ข้อมูลที่ต้องการแก้ไข
 * @param {string} role - role ของผู้แก้ไข
 * @param {string} currentAdminId - รหัสพนักงานของ Admin ผู้แก้ไข (ถ้ามี)
 * @returns {Object} { success: boolean, message?: string }
 */
function updateRequest(uuid, data, role, currentAdminId) {
  ensureDynamicUserProfilesLoaded();
  const safeData = data || {};
  const normRole = (role || 'user').toString().trim().toLowerCase();
  const actorEmpId = (currentAdminId || safeData.createdByEmpId || safeData.requesterId || '').toString().trim().toUpperCase();
  const isActorAdmin = normRole === 'admin' || ADMIN_IDS.includes(actorEmpId);

  // อัปโหลดรูปใหม่ (ถ้ามี) ลง Google Drive ก่อนถือ ScriptLock
  const newUploadList = (safeData.photoUpdateProvided && Array.isArray(safeData.newBeforePhotos))
    ? safeData.newBeforePhotos
    : [];
  if (newUploadList.length > 3) {
    return { success: false, message: 'แนบรูปภาพก่อนซ่อมได้สูงสุด 3 รูปต่อใบงาน' };
  }
  let uploadedNewMetas = [];
  let uploadedNewFileIds = [];
  if (newUploadList.length > 0) {
    const upRes = uploadBeforePhotosToDrive_(newUploadList, {
      equipmentCode: safeData.equipmentCode || '',
      uploadedBy: safeData.requesterName || actorEmpId,
      uploadedById: actorEmpId,
      dateObj: new Date()
    });
    if (!upRes.success) {
      return { success: false, message: upRes.message };
    }
    uploadedNewMetas = upRes.metas || [];
    uploadedNewFileIds = upRes.fileIds || [];
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    trashDriveFileIdsSafe_(uploadedNewFileIds);
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const targetId = (uuid && uuid !== 'undefined') ? uuid.toString().trim() : (safeData.requestId ? safeData.requestId.toString().trim() : '');
    if (!targetId) {
      trashDriveFileIdsSafe_(uploadedNewFileIds);
      return { success: false, message: 'ไม่พบรหัสใบแจ้งซ่อม' };
    }
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    const headers = allData[0] || [];
    const beforePhotoColIdx = headers.indexOf('BeforePhotoIds');
    let rowIndex = -1;

    // หาแถวที่ต้องการแก้ไขจาก UUID หรือ RequestID
    for (let i = 1; i < allData.length; i++) {
      const rowUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const rowReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if ((rowUuid && rowUuid === targetId) || (rowReqId && rowReqId === targetId)) {
        rowIndex = i + 1; // 1-based
        break;
      }
    }

    if (rowIndex === -1) {
      trashDriveFileIdsSafe_(uploadedNewFileIds);
      return { success: false, message: 'ไม่พบใบแจ้งซ่อมที่ต้องการแก้ไข' };
    }

    // ตรวจสอบสิทธิ์: ถ้าไม่ใช่ admin จะแก้ไขได้เฉพาะใบแจ้งซ่อมของตัวเองเท่านั้น
    const existingRequesterId = (allData[rowIndex - 1][10] || '').toString().trim().toUpperCase();
    const editorId = (safeData.requesterId || '').toString().trim().toUpperCase();
    if (!isActorAdmin && existingRequesterId !== editorId) {
      trashDriveFileIdsSafe_(uploadedNewFileIds);
      return { success: false, message: 'คุณไม่มีสิทธิ์แก้ไขใบแจ้งซ่อมของผู้อื่น (สามารถดูและพิมพ์ได้เท่านั้น)' };
    }

    const oldEquipmentCode = (allData[rowIndex - 1][5] || '').toString().trim();
    const effectiveEqCode = (safeData.equipmentCode || oldEquipmentCode || '').toString().trim();
    if (safeData.equipmentCode && safeData.equipmentCode.toString().trim()) {
      const updatedEqCode = safeData.equipmentCode.toString().trim();
      if (!isEquipmentInMaster(updatedEqCode)) {
        trashDriveFileIdsSafe_(uploadedNewFileIds);
        return {
          success: false,
          message: 'รหัสอุปกรณ์ ' + updatedEqCode + ' ไม่มีในระบบ ไม่สามารถแจ้งซ่อมอุปกรณ์ดังกล่าวได้'
        };
      }
      if (!isActorAdmin && isEquipmentInactive(updatedEqCode)) {
        trashDriveFileIdsSafe_(uploadedNewFileIds);
        return {
          success: false,
          message: 'อุปกรณ์รหัส ' + updatedEqCode + ' มีสถานะ Inactive ไม่สามารถแจ้งซ่อมได้'
        };
      }
      const matchedEq = getEquipmentItemFromMaster(updatedEqCode);
      if (matchedEq) {
        safeData.equipmentCode = matchedEq.gseNo;
        if (!safeData.equipmentName || safeData.equipmentName === updatedEqCode) {
          safeData.equipmentName = matchedEq.description || updatedEqCode;
        }
      }
    }

    // ตรวจสอบ HR / KM: รถพ่วงปรับเป็น N/A เสมอ; รถมีเครื่องยนต์เช็กตามกติกา (ผ่อนผันกรณี Admin แก้ใบงานเก่าที่ HR/KM เดิมว่างและไม่ได้เปลี่ยนรหัสรถ)
    const oldHrKmRaw = (allData[rowIndex - 1][6] != null) ? allData[rowIndex - 1][6].toString().trim() : '';
    const eqCodeAfterMatch = (safeData.equipmentCode || oldEquipmentCode || '').toString().trim();
    const isNonEngineNow = isCmNonEngineEquipment_(eqCodeAfterMatch);
    const hrCheck = validateAndNormalizeCmHrKm_(safeData.hrKm, eqCodeAfterMatch);
    if (isNonEngineNow) {
      safeData.hrKm = 'N/A';
    } else if (!hrCheck.valid) {
      const legacyBlankByAdmin = isActorAdmin && oldHrKmRaw === '' && !(safeData.hrKm && safeData.hrKm.toString().trim()) && eqCodeAfterMatch === oldEquipmentCode;
      if (!legacyBlankByAdmin) {
        trashDriveFileIdsSafe_(uploadedNewFileIds);
        return { success: false, message: hrCheck.message };
      }
    } else {
      safeData.hrKm = hrCheck.value;
    }

    // จัดการรูปภาพเดิม + รูปภาพใหม่ (รักษาของเดิมไว้หากไม่ได้สั่งแก้ และห้ามใบที่มีรูปอยู่แล้วลดเหลือ 0 รูปถ้าไม่ใช่ Admin)
    let fileIdsToTrashAfterSave = [];
    let finalBeforePhotoJson = null;
    if (safeData.photoUpdateProvided && beforePhotoColIdx !== -1) {
      const existingMetas = parsePhotoMetaList_(allData[rowIndex - 1][beforePhotoColIdx]);
      const keptIdsArr = Array.isArray(safeData.keptBeforePhotoIds)
        ? safeData.keptBeforePhotoIds.map(function(id) { return String(id || '').trim(); }).filter(Boolean)
        : [];
      const keptSet = {};
      keptIdsArr.forEach(function(id) { keptSet[id] = true; });
      const keptMetas = [];
      for (let m = 0; m < existingMetas.length; m++) {
        const em = existingMetas[m];
        if (em && em.id && keptSet[em.id]) {
          keptMetas.push(em);
        } else if (em && em.id) {
          fileIdsToTrashAfterSave.push(em.id);
        }
      }
      const combinedMetas = keptMetas.concat(uploadedNewMetas);
      if (combinedMetas.length > 3) {
        trashDriveFileIdsSafe_(uploadedNewFileIds);
        return { success: false, message: 'แนบรูปภาพก่อนซ่อมได้สูงสุด 3 รูปต่อใบงาน' };
      }
      if (!isActorAdmin && existingMetas.length > 0 && combinedMetas.length < 1) {
        trashDriveFileIdsSafe_(uploadedNewFileIds);
        return { success: false, message: 'ใบแจ้งซ่อมนี้ต้องมีรูปภาพอย่างน้อย 1 รูป' };
      }
      finalBeforePhotoJson = combinedMetas.length > 0 ? JSON.stringify(combinedMetas) : '';
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const oldInformDate = allData[rowIndex - 1][2];

    // อัพเดตส่วนที่ 1 (user fields) — ใช้ setPlainTextCell ป้องกัน Google Sheets ตีความเป็นสูตร
    if (safeData.informDate && safeData.informDate.toString().trim()) {
      setPlainTextCell(sheet, rowIndex, 3, safeData.informDate.toString().trim());      // C - วันที่แจ้งซ่อม
    }
    if (safeData.informTime && safeData.informTime.toString().trim()) {
      const normInformTime = formatTime24(safeData.informTime);
      sheet.getRange(rowIndex, 4).setNumberFormat('@STRING@').setValue(normInformTime); // D - เวลา (24 ชม.)
    }
    setPlainTextCell(sheet, rowIndex, 5, safeData.equipmentName || '');   // E - ชื่ออุปกรณ์
    setPlainTextCell(sheet, rowIndex, 6, safeData.equipmentCode || '');   // F - รหัสอุปกรณ์
    setPlainTextCell(sheet, rowIndex, 7, safeData.hrKm || '');            // G - ชม./กม.
    setPlainTextCell(sheet, rowIndex, 8, safeData.dueDate || '');         // H - วันที่ต้องการใช้
    setPlainTextCell(sheet, rowIndex, 9, safeData.damageAppearance || '');// I - อาการเสีย
    setPlainTextCell(sheet, rowIndex, 12, safeData.approverName || '');   // L - ผู้อนุมัติ
    setPlainTextCell(sheet, rowIndex, 13, safeData.approverTel || '');    // M - Tel. (text เพื่อรักษาเลข 0 นำหน้า)
    if (finalBeforePhotoJson !== null && beforePhotoColIdx !== -1) {
      setPlainTextCell(sheet, rowIndex, beforePhotoColIdx + 1, finalBeforePhotoJson);
    }

    // อัพเดตส่วนที่ 2 (admin fields) - เฉพาะ admin
    if (role === 'admin') {
      if (safeData.requestId && safeData.requestId.toString().trim()) {
        setPlainTextCell(sheet, rowIndex, 2, safeData.requestId.toString().trim());     // B - เลขที่ใบแจ้งซ่อม
      }

      const woVal = (safeData.workOrderNo != null) ? safeData.workOrderNo.toString().trim().replace(/\D/g, '') : '';
      safeData.workOrderNo = woVal;
      let statusToSet = safeData.status || 'กำลังซ่อม';
      if (statusToSet === 'รอดำเนินการ') {
        statusToSet = 'กำลังซ่อม';
        safeData.status = 'กำลังซ่อม';
      }

      sheet.getRange(rowIndex, 14).setValue(statusToSet);                     // N - สถานะ
      setPlainTextCell(sheet, rowIndex, 15, safeData.receivedDate || '');         // O - วันที่รับแจ้ง
      const normReceivedTime = formatTime24(safeData.receivedTime || '');
      sheet.getRange(rowIndex, 16).setNumberFormat('@STRING@').setValue(normReceivedTime); // P - เวลารับแจ้ง (24 ชม.)
      if ((!safeData.receivedBy || !safeData.receivedBy.toString().trim()) && currentAdminId && woVal) {
        safeData.receivedBy = ADMIN_PROFILES[currentAdminId] || currentAdminId;
      }
      setPlainTextCell(sheet, rowIndex, 17, safeData.receivedBy || '');           // Q - ผู้รับแจ้ง
      setPlainTextCell(sheet, rowIndex, 18, woVal);                           // R - เลขที่ใบสั่งงาน
      if (safeData.estimateDate !== undefined) {
        sheet.getRange(rowIndex, 31).setValue(formatDateDMY(safeData.estimateDate));       // AE - กำหนดวันเสร็จ
      }
      if (safeData.estimateTime !== undefined) {
        const normEstTime = formatTime24(safeData.estimateTime || '');
        sheet.getRange(rowIndex, 32).setNumberFormat('@STRING@').setValue(normEstTime); // AF - เวลากำหนดเสร็จ
      }
    }

    // อัพเดต LastModified
    sheet.getRange(rowIndex, 20).setValue(timestamp); // T - LastModified

    // ซิงค์ข้อมูลไปยัง Sheet "บันทึกการเปิด W/O" (ส่งค่าเดิมไปด้วยเพื่อไม่ให้สร้างแถวซ้ำเมื่อเปลี่ยนรหัสอุปกรณ์หรือวันที่)
    const actualUuid = (allData[rowIndex - 1][0] != null) ? allData[rowIndex - 1][0].toString().trim() : targetId;
    if (!safeData.completeDate && (allData[rowIndex - 1][25] || allData[rowIndex - 1][28])) {
      safeData.completeDate = allData[rowIndex - 1][25] || allData[rowIndex - 1][28];
    }
    syncToWoSheetOnUpdate(actualUuid, safeData, currentAdminId, role, {
      oldEquipmentCode: oldEquipmentCode,
      oldInformDate: oldInformDate
    });

    SpreadsheetApp.flush();
    if (fileIdsToTrashAfterSave.length > 0) {
      trashDriveFileIdsSafe_(fileIdsToTrashAfterSave);
    }
    clearDashboardCache();
    return { success: true, message: 'แก้ไขใบแจ้งซ่อมเรียบร้อยแล้ว' };
  } catch (error) {
    trashDriveFileIdsSafe_(uploadedNewFileIds);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + error.message };
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {}
  }
}

/**
 * deleteRequest - ลบใบแจ้งซ่อม (admin only)
 * @param {string} uuid - UUID ของใบแจ้งซ่อม
 * @param {string} requestId - เลขที่ใบแจ้งซ่อม (fallback)
 * @returns {Object} { success: boolean, message?: string }
 */
function deleteRequest(uuid, requestId) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังทำงาน กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const targetUuid = (uuid && uuid !== 'undefined') ? uuid.toString().trim() : '';
    const targetReqId = (requestId && requestId !== 'undefined') ? requestId.toString().trim() : '';

    if (!targetUuid && !targetReqId) {
      return { success: false, message: 'ไม่พบรหัสใบแจ้งซ่อม' };
    }

    const sheet = getRequestsSheet();
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return { success: false, message: 'ไม่มีข้อมูลในระบบ' };
    }

    const headers = data[0];
    const uuidCol = headers.indexOf('UUID');
    const reqIdCol = headers.indexOf('RequestID');
    const informDateCol = headers.indexOf('InformDate');
    const eqCodeCol = headers.indexOf('EquipmentCode');
    const woCol = headers.indexOf('WorkOrderNo');
    const beforePhotoCol = headers.indexOf('BeforePhotoIds');
    const afterPhotoCol = headers.indexOf('AfterPhotoIds');

    const colU = uuidCol >= 0 ? uuidCol : 0;
    const colR = reqIdCol >= 0 ? reqIdCol : 1;
    const colD = informDateCol >= 0 ? informDateCol : 2;
    const colE = eqCodeCol >= 0 ? eqCodeCol : 5;
    const colW = woCol >= 0 ? woCol : 17;

    const u1 = targetUuid.toLowerCase();
    const u2 = targetReqId.toLowerCase();

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const rowUuid = (row[colU] != null) ? row[colU].toString().trim() : '';
      const rowReqId = (row[colR] != null) ? row[colR].toString().trim() : '';
      const rowWo = (row[colW] != null) ? row[colW].toString().trim() : '';

      const r0 = rowUuid.toLowerCase();
      const r1 = rowReqId.toLowerCase();
      const rWo = rowWo.toLowerCase();

      let isMatch = (u1 && (r0 === u1 || r1 === u1 || (rWo && rWo === u1))) ||
                    (u2 && (r0 === u2 || r1 === u2 || (rWo && rWo === u2)));

      // Fallback matching: ตรวจสอบทุกคอลัมน์ในแถว หากมีเซลล์ใดตรงกับ u1 หรือ u2
      if (!isMatch) {
        for (let c = 0; c < row.length; c++) {
          const cellVal = (row[c] != null) ? row[c].toString().trim().toLowerCase() : '';
          if (cellVal && (cellVal === u1 || cellVal === u2)) {
            isMatch = true;
            break;
          }
        }
      }

      if (isMatch) {
        // ดึงข้อมูลแถวนี้ไว้ก่อนลบ เพื่อไปลบใน Sheet W/O และย้ายรูปลงถังขยะ Drive ด้วย
        const informDate = row[colD];
        const eqCode = row[colE];
        const woNo = row[colW];
        const matchUuid = rowUuid || targetUuid;
        const photoIdsToTrash = collectPhotoIdsFromRow_(row, beforePhotoCol, afterPhotoCol);

        sheet.deleteRow(i + 1);
        SpreadsheetApp.flush();
        if (photoIdsToTrash.length > 0) {
          trashDriveFileIdsSafe_(photoIdsToTrash);
        }

        // ลบออกจาก Sheet "บันทึกการเปิด W/O" ด้วย และตรวจสอบผลลัพธ์ไม่ให้กลืน error เงียบๆ
        let woRes = { success: false, error: 'ไม่สามารถเรียก deleteFromWoSheet' };
        try {
          woRes = deleteFromWoSheet(matchUuid, informDate, woNo, eqCode) || { success: true, deletedCount: 0 };
          SpreadsheetApp.flush();
        } catch (woErr) {
          Logger.log('Error in deleteFromWoSheet: ' + woErr.message);
          woRes = { success: false, error: woErr.message };
        }

        clearDashboardCache();
        const label = targetReqId || targetUuid;
        if (!woRes.success) {
          return {
            success: true,
            woWarning: true,
            message: 'ลบใบงาน ' + label + ' ออกจากระบบแล้ว แต่ลบในชีต W/O ไม่สำเร็จ (' + (woRes.error || 'unknown') + ') กรุณากดซิงค์/กู้คืนชีต W/O'
          };
        }
        return { success: true, message: 'ลบใบงาน ' + label + ' เรียบร้อยแล้ว' };
      }
    }

    return { success: false, message: 'ไม่พบใบแจ้งซ่อมที่ต้องการลบ (' + (targetReqId || targetUuid) + ')' };
  } catch (error) {
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + error.message };
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {}
  }
}

/**
 * deleteMultipleRequests - ลบใบงานหลายรายการพร้อมกัน (Admin only)
 * @param {Array<Object>} items - รายการ [{ uuid, requestId }, ...]
 * @param {string} adminEmpId - รหัสพนักงาน Admin
 * @returns {Object} { success: boolean, deletedCount: number, message?: string }
 */
function deleteMultipleRequests(items, adminEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังทำงาน กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'คุณไม่มีสิทธิ์ในการลบข้อมูลหลายรายการ (เฉพาะ Admin เท่านั้น)' };
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return { success: false, message: 'ไม่มีรายการที่เลือกสำหรับลบ' };
    }

    const sheet = getRequestsSheet();
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return { success: false, message: 'ไม่มีข้อมูลในระบบ' };
    }

    const headers = data[0];
    const colU = headers.indexOf('UUID') >= 0 ? headers.indexOf('UUID') : 0;
    const colR = headers.indexOf('RequestID') >= 0 ? headers.indexOf('RequestID') : 1;
    const colD = headers.indexOf('InformDate') >= 0 ? headers.indexOf('InformDate') : 2;
    const colE = headers.indexOf('EquipmentCode') >= 0 ? headers.indexOf('EquipmentCode') : 5;
    const colW = headers.indexOf('WorkOrderNo') >= 0 ? headers.indexOf('WorkOrderNo') : 17;
    const colBeforePh = headers.indexOf('BeforePhotoIds');
    const colAfterPh = headers.indexOf('AfterPhotoIds');

    // เตรียม Set ของ UUID และ RequestID ที่ต้องการลบ
    const targetSet = new Set();
    items.forEach(function(it) {
      if (!it) return;
      if (typeof it === 'string') {
        const s = it.trim().toLowerCase();
        if (s) targetSet.add(s);
      } else {
        const u = (it.uuid || it.UUID || '').toString().trim().toLowerCase();
        const r = (it.requestId || it.RequestID || '').toString().trim().toLowerCase();
        if (u) targetSet.add(u);
        if (r) targetSet.add(r);
      }
    });

    if (targetSet.size === 0) {
      return { success: false, message: 'ไม่พบรหัสใบงานที่ต้องการลบ' };
    }

    const rowsToDelete = []; // 1-based row numbers in Requests sheet
    const deletedItemsInfo = [];
    const bulkPhotoIdsToTrash = [];

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const rowUuid = (row[colU] != null) ? row[colU].toString().trim() : '';
      const rowReqId = (row[colR] != null) ? row[colR].toString().trim() : '';
      const r0 = rowUuid.toLowerCase();
      const r1 = rowReqId.toLowerCase();

      if ((r0 && targetSet.has(r0)) || (r1 && targetSet.has(r1))) {
        rowsToDelete.push(i + 1);
        deletedItemsInfo.push({
          uuid: rowUuid,
          requestId: rowReqId,
          informDate: row[colD],
          eqCode: row[colE],
          woNo: row[colW]
        });
        const rowPids = collectPhotoIdsFromRow_(row, colBeforePh, colAfterPh);
        for (let p = 0; p < rowPids.length; p++) bulkPhotoIdsToTrash.push(rowPids[p]);
      }
    }

    if (rowsToDelete.length === 0) {
      return { success: false, message: 'ไม่พบรายการที่ต้องการลบในระบบ' };
    }

    // ลบจากล่างขึ้นบน (descending) เพื่อไม่ให้ row index เลื่อน
    rowsToDelete.sort(function(a, b) { return b - a; });
    for (let d = 0; d < rowsToDelete.length; d++) {
      sheet.deleteRow(rowsToDelete[d]);
    }
    SpreadsheetApp.flush();
    if (bulkPhotoIdsToTrash.length > 0) {
      trashDriveFileIdsSafe_(bulkPhotoIdsToTrash);
    }

    // ลบออกจากชีต "บันทึกการเปิด W/O" ด้วย พร้อมเก็บ error หากมีรายการที่ลบในชีต W/O ไม่สำเร็จ
    const woErrors = [];
    deletedItemsInfo.forEach(function(info) {
      try {
        const woRes = deleteFromWoSheet(info.uuid, info.informDate, info.woNo, info.eqCode);
        if (woRes && !woRes.success && woRes.error) {
          woErrors.push((info.requestId || info.uuid || info.eqCode || '') + ': ' + woRes.error);
        }
      } catch (woErr) {
        Logger.log('Error deleting from WO sheet in bulk: ' + woErr.message);
        woErrors.push((info.requestId || info.uuid || info.eqCode || '') + ': ' + woErr.message);
      }
    });
    SpreadsheetApp.flush();

    clearDashboardCache();
    if (woErrors.length > 0) {
      return {
        success: true,
        woWarning: true,
        deletedCount: rowsToDelete.length,
        message: 'ลบรายการในระบบจำนวน ' + rowsToDelete.length + ' ใบงานแล้ว แต่มีปัญหาลบในชีต W/O (' + woErrors[0] + ') กรุณากดซิงค์/กู้คืนชีต W/O'
      };
    }
    return {
      success: true,
      deletedCount: rowsToDelete.length,
      message: 'ลบรายการที่เลือกจำนวน ' + rowsToDelete.length + ' ใบงานเรียบร้อยแล้ว'
    };
  } catch (error) {
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + error.message };
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {}
  }
}

/**
 * deleteWoMatchesInSheet_ - ลบแถวที่ตรงกับ UUID/W/O/รหัสอุปกรณ์ ในแท็บ W/O ที่ระบุ (ลบทุกแถวซ้ำถ้ามี)
 */
function deleteWoMatchesInSheet_(sheet, uuid, woNo, eqCode) {
  let deleted = 0;
  const headerRow = findWoHeaderRow(sheet);
  for (let pass = 0; pass < 10; pass++) {
    const targetRow = findWoRowByUUID(sheet, headerRow, uuid, woNo, eqCode);
    if (!targetRow) break;
    sheet.deleteRow(targetRow);
    deleted++;
    // รอบถัดไปหาเฉพาะ UUID + รหัสอุปกรณ์ ไม่ใช้ woNo/eqCode fallback ซ้ำซ้อน
    woNo = null;
    if (!uuid) break;
  }
  return deleted;
}

/**
 * deleteFromWoSheet - ลบแถวใน Sheet "บันทึกการเปิด W/O" เมื่อมีการลบใบแจ้งซ่อม
 * ค้นหาจากแท็บเดือนของ informDate ก่อน ถ้าไม่พบจะค้นข้ามไปยังแท็บเดือนปัจจุบันและแท็บเดือนอื่นๆ ด้วย UUID (ไม่สร้างแท็บใหม่เปล่า)
 * @returns {Object} { success: boolean, deletedCount: number, error?: string }
 */
function deleteFromWoSheet(uuid, informDate, woNo, eqCode) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const ss = SpreadsheetApp.openById(WO_SPREADSHEET_ID);
      const primaryTabName = getWoSheetTabName(parseDateString(informDate));
      const currentTabName = getWoSheetTabName(new Date());

      const candidateSheets = [];
      const seenNames = {};
      const addCandidate = function(sh) {
        if (sh && !seenNames[sh.getName()]) {
          seenNames[sh.getName()] = true;
          candidateSheets.push(sh);
        }
      };

      addCandidate(ss.getSheetByName(primaryTabName));
      addCandidate(ss.getSheetByName(currentTabName));

      let deletedCount = 0;
      for (let i = 0; i < candidateSheets.length; i++) {
        deletedCount += deleteWoMatchesInSheet_(candidateSheets[i], uuid, woNo, eqCode);
      }

      // หากยังไม่พบและมี UUID ให้ค้นหาข้ามแท็บ "หน้าเก็บข้อมูล ..." อื่นๆ เฉพาะด้วย UUID เพื่อกันกรณี InformDate ผิดเดือน
      const cleanUuid = (uuid != null) ? uuid.toString().trim() : '';
      if (deletedCount === 0 && cleanUuid) {
        const allSheets = ss.getSheets();
        for (let s = 0; s < allSheets.length; s++) {
          const sh = allSheets[s];
          const name = sh.getName();
          if (seenNames[name] || !name.startsWith('หน้าเก็บข้อมูล')) continue;
          seenNames[name] = true;
          deletedCount += deleteWoMatchesInSheet_(sh, cleanUuid, null, eqCode);
          if (deletedCount > 0) break;
        }
      }

      return { success: true, deletedCount: deletedCount };
    } catch (e) {
      lastError = e;
      Logger.log('Error in deleteFromWoSheet (attempt ' + (attempt + 1) + '): ' + e.message);
      if (attempt === 0) {
        try { Utilities.sleep(300); } catch (sleepErr) {}
      }
    }
  }
  return { success: false, deletedCount: 0, error: lastError ? lastError.message : 'Unknown error' };
}

/**
 * getStatusCounts - นับจำนวนใบแจ้งซ่อมตามสถานะ
 * @param {string} employeeId - รหัสพนักงาน
 * @param {string} role - role ของผู้เรียก
 * @returns {Object} { total, pending, inProgress, completed }
 */
function getStatusCounts(employeeId, role) {
  try {
    const sheet = getRequestsSheet();
    const data = sheet.getDataRange().getValues();

    let total = 0, pending = 0, inProgress = 0, waitingReview = 0, completed = 0;

    const normalizedEmpId = (employeeId || '').toString().trim().toUpperCase();

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row[0] && !row[1]) continue;

      total++;
      const status = (row[13] || '').toString().trim();

      if (status === 'กำลังซ่อม' || status === 'รอดำเนินการ' || !status) {
        inProgress++;
      } else if (status === 'รอตรวจสอบ' || status === 'รอ Supervisor ตรวจสอบ' || status === 'รอ Manager อนุมัติ' || status === 'รอผู้รับอุปกรณ์ลงนาม') {
        waitingReview++;
      } else if (status === 'เสร็จสิ้น' || status === 'เสร็จสิ้น (Return to Service)') {
        completed++;
      } else {
        pending++;
      }
    }

    return { total, pending, inProgress, waitingReview, completed };
  } catch (error) {
    Logger.log('Error in getStatusCounts: ' + error.message);
    return { total: 0, pending: 0, inProgress: 0, waitingReview: 0, completed: 0 };
  }
}

const DASHBOARD_CACHE_PREFIX = 'DASHBOARD_DATA_CACHE_V3';
const DASHBOARD_CACHE_TTL_SEC_ = 600;
const CACHE_CHUNK_SIZE = 90000;
const CACHE_MAX_CHUNKS = 20;

/**
 * putChunkedGzipCache_ - บีบอัดข้อมูล JSON ด้วย Gzip และแบ่งก้อนเก็บลง CacheService (รองรับเกิน 100 KB)
 */
function putChunkedGzipCache_(baseKey, obj, ttlSec) {
  try {
    const cache = CacheService.getScriptCache();
    const jsonStr = JSON.stringify(obj);
    const gzipBlob = Utilities.gzip(Utilities.newBlob(jsonStr, 'application/json'));
    const b64 = Utilities.base64Encode(gzipBlob.getBytes());
    const totalChunks = Math.ceil(b64.length / CACHE_CHUNK_SIZE);
    if (totalChunks <= 0 || totalChunks > CACHE_MAX_CHUNKS) {
      Logger.log('putChunkedGzipCache_ skipped: chunks=' + totalChunks + ', b64Len=' + b64.length);
      return false;
    }
    const payload = {};
    payload[baseKey + '_META'] = JSON.stringify({ chunks: totalChunks, ts: Date.now() });
    for (let i = 0; i < totalChunks; i++) {
      payload[baseKey + '_' + i] = b64.substring(i * CACHE_CHUNK_SIZE, (i + 1) * CACHE_CHUNK_SIZE);
    }
    cache.putAll(payload, ttlSec || 60);
    return true;
  } catch (e) {
    Logger.log('putChunkedGzipCache_ warning: ' + e.message);
    return false;
  }
}

/**
 * getChunkedGzipCache_ - อ่านและแตกไฟล์ข้อมูล JSON จาก Gzip Chunked Cache
 */
function getChunkedGzipCache_(baseKey) {
  try {
    const cache = CacheService.getScriptCache();
    const metaRaw = cache.get(baseKey + '_META');
    if (!metaRaw) return null;
    const meta = JSON.parse(metaRaw);
    const totalChunks = meta && meta.chunks ? parseInt(meta.chunks, 10) : 0;
    if (!totalChunks || totalChunks <= 0 || totalChunks > CACHE_MAX_CHUNKS) return null;

    const keys = [];
    for (let i = 0; i < totalChunks; i++) {
      keys.push(baseKey + '_' + i);
    }
    const chunkMap = cache.getAll(keys);
    let b64 = '';
    for (let i = 0; i < totalChunks; i++) {
      const part = chunkMap[baseKey + '_' + i];
      if (!part) return null;
      b64 += part;
    }
    const gzBytes = Utilities.base64Decode(b64);
    const gzBlob = Utilities.newBlob(gzBytes, 'application/x-gzip');
    const jsonStr = Utilities.ungzip(gzBlob).getDataAsString('UTF-8');
    return JSON.parse(jsonStr);
  } catch (e) {
    Logger.log('getChunkedGzipCache_ warning: ' + e.message);
    return null;
  }
}

/**
 * removeChunkedGzipCache_ - ลบทุกก้อนของ Chunked Cache
 */
function removeChunkedGzipCache_(baseKey) {
  try {
    const cache = CacheService.getScriptCache();
    let totalChunks = 10;
    const metaRaw = cache.get(baseKey + '_META');
    if (metaRaw) {
      try {
        const meta = JSON.parse(metaRaw);
        if (meta && meta.chunks) {
          totalChunks = Math.max(totalChunks, Math.min(CACHE_MAX_CHUNKS, parseInt(meta.chunks, 10)));
        }
      } catch (ignore) {}
    }
    const keys = [baseKey, baseKey + '_META'];
    for (let i = 0; i < totalChunks; i++) {
      keys.push(baseKey + '_' + i);
    }
    cache.removeAll(keys);
  } catch (e) {
    Logger.log('removeChunkedGzipCache_ warning: ' + e.message);
  }
}

/**
 * clearDashboardCache - ล้างแคช Dashboard บน Server ทันทีเมื่อมีข้อมูลเปลี่ยนแปลง
 */
function clearDashboardCache() {
  try {
    removeChunkedGzipCache_(DASHBOARD_CACHE_PREFIX);
    removeChunkedGzipCache_('DASHBOARD_DATA_CACHE_V2');
    CacheService.getScriptCache().remove('DASHBOARD_DATA_CACHE');
  } catch(e) {
    Logger.log('Error clearing cache: ' + e.message);
  }
}

/**
 * getPdfTemplateCss - ดึงสไตล์และ Base64 ของแบบฟอร์มพิมพ์แบบ Lazy-load (เฉพาะเมื่อต้องการพิมพ์)
 */
function getPdfTemplateCss() {
  try {
    return HtmlService.createHtmlOutputFromFile('PdfTemplateImage').getContent();
  } catch(e) {
    Logger.log('Error in getPdfTemplateCss: ' + e.message);
    return '';
  }
}

/**
 * getPmOriginalPdfBytes - ดึงข้อมูล Binary Bytes (Byte[] / Uint8Array) ของไฟล์ PDF Task Card ต้นฉบับจาก Google Drive
 * โดยไม่ใช้ Base64 แม้แต่ไบต์เดียว เพื่อให้ Mozilla PDF.js นำไปวาดแบบ Vector 300 DPI บน <canvas>
 */
function getPmOriginalPdfBytes(equipmentCode, checkLevel, equipmentName, templateKey) {
  try {
    let cleanLvl = (checkLevel || 'A').toString().trim().toUpperCase();
    cleanLvl = cleanLvl.replace(/\bPM\b/g, '').replace(/\bCHECK\b/g, '').replace(/\bSCHEDULE\b/g, '').trim();
    const monthsList = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    if (cleanLvl === 'MONTHLY' || cleanLvl === 'M' || monthsList.indexOf(cleanLvl) !== -1) cleanLvl = 'A';
    else if (cleanLvl === 'C' || /\bC\b/.test(cleanLvl)) cleanLvl = 'C';
    else if (cleanLvl === 'B' || /\bB\b/.test(cleanLvl)) cleanLvl = 'B';
    else cleanLvl = 'A';

    let modelKey = '';
    if (typeof resolvePmTaskCard === 'function' && equipmentCode) {
      try {
        const tplObj = resolvePmTaskCard(equipmentCode, cleanLvl, equipmentName);
        if (tplObj && tplObj.folder) modelKey = tplObj.folder;
      } catch (eTpl) {}
    }

    let pdfInfo = null;
    try {
      const customCfg = getCustomPmTemplatesConfig();
      if (customCfg && Array.isArray(customCfg.upserts)) {
        const normEq = (equipmentCode || '').toString().trim().toUpperCase();
        const reqModelKey = (templateKey || '').toString().replace(/-[ABC]-TLM$/i, '-TLM');
        const matchedCustom = customCfg.upserts.find(function(u) {
          if (u.checkLevel !== cleanLvl) return false;
          if (u.mappedGseCodes && u.mappedGseCodes.split(/[\s,;]+/).map(function(s){return s.trim().toUpperCase();}).indexOf(normEq) !== -1) return true;
          return u.modelKey === modelKey || u.modelKey === reqModelKey;
        });
        if (matchedCustom && matchedCustom.pdfFileId) {
          const fid = matchedCustom.pdfFileId.trim();
          pdfInfo = {
            modelKey: matchedCustom.modelKey,
            checkLevel: cleanLvl,
            fileId: fid,
            fileName: matchedCustom.modelKey.replace(/-TLM$/, '') + '-' + cleanLvl + '-TLM.pdf',
            viewUrl: 'https://drive.google.com/file/d/' + fid + '/view?usp=drivesdk',
            previewUrl: 'https://drive.google.com/file/d/' + fid + '/preview',
            downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fid
          };
        }
      }
    } catch (eCustomPdf) {}

    if (!pdfInfo && typeof resolvePmPdfTemplate === 'function') {
      pdfInfo = resolvePmPdfTemplate(equipmentCode, cleanLvl, equipmentName, modelKey);
    }

    if (!pdfInfo || !pdfInfo.downloadUrl) {
      return {
        success: false,
        mode: 'VECTOR_HTML',
        modelKey: modelKey,
        checkLevel: cleanLvl,
        message: 'ใช้การเรนเดอร์ Vector HTML A4 Official Task Card สำหรับรุ่นนี้'
      };
    }

    const resp = UrlFetchApp.fetch(pdfInfo.downloadUrl, {
      followRedirects: true,
      muteHttpExceptions: true
    });

    if (resp.getResponseCode() !== 200) {
      return {
        success: false,
        mode: 'VECTOR_HTML',
        modelKey: pdfInfo.modelKey,
        checkLevel: pdfInfo.checkLevel,
        viewUrl: pdfInfo.viewUrl,
        message: 'HTTP ' + resp.getResponseCode()
      };
    }

    const bytes = resp.getContent();
    // ตรวจสอบ Header 4 ไบต์แรกว่าเป็น %PDF (37, 80, 68, 70)
    if (!bytes || bytes.length < 500 || bytes[0] !== 37 || bytes[1] !== 80 || bytes[2] !== 68 || bytes[3] !== 70) {
      return {
        success: false,
        mode: 'VECTOR_HTML',
        modelKey: pdfInfo.modelKey,
        checkLevel: pdfInfo.checkLevel,
        viewUrl: pdfInfo.viewUrl,
        message: 'เนื้อหาไฟล์ไม่ใช่ PDF Binary'
      };
    }

    return {
      success: true,
      mode: 'PDFJS_BINARY',
      bytes: bytes,
      fileName: pdfInfo.fileName,
      fileId: pdfInfo.fileId,
      viewUrl: pdfInfo.viewUrl,
      previewUrl: pdfInfo.previewUrl,
      modelKey: pdfInfo.modelKey,
      checkLevel: pdfInfo.checkLevel
    };
  } catch (e) {
    Logger.log('Error in getPmOriginalPdfBytes: ' + e.message);
    return {
      success: false,
      mode: 'VECTOR_HTML',
      message: e.message
    };
  }
}

/**
 * getPmTemplatePages - ยกเลิกการใช้ Base64 ถาวร (คืนค่า [] เพื่อให้ระบบใช้ PDF.js Binary / Vector A4 แทน)
 */
function getPmTemplatePages(templateKey) {
  return [];
}

const BKK_OFFSET_MS_ = 7 * 3600 * 1000;

function formatDateFastBkk_(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return '';
  if (date.getUTCFullYear() < 1970) return formatDate(date);
  const bkk = new Date(date.getTime() + BKK_OFFSET_MS_);
  const dd = String(bkk.getUTCDate()).padStart(2, '0');
  const mm = String(bkk.getUTCMonth() + 1).padStart(2, '0');
  return dd + '/' + mm + '/' + bkk.getUTCFullYear();
}

function formatTime24FastBkk_(val) {
  if (!val && val !== 0) return '';
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    if (val.getUTCFullYear() < 1970) return formatTime24(val);
    const bkk = new Date(val.getTime() + BKK_OFFSET_MS_);
    return String(bkk.getUTCHours()).padStart(2, '0') + ':' + String(bkk.getUTCMinutes()).padStart(2, '0');
  }
  return formatTime24(val);
}

function isPmDashboardRow_(r) {
  if (!r) return false;
  if (r.Priority === 'PM') return true;
  const rid = (r.RequestID || '').toString();
  if (rid.indexOf('PM-') === 0) return true;
  const dmg = (r.DamageAppearance || '').toString().trim();
  return /^PM\s+/i.test(dmg);
}

function shapeDashboardResultForCaller_(baseObj, employeeId, role) {
  const verInfo = getAppVersionInfo();
  const roleNorm = String(role || 'user').trim().toLowerCase();
  const isGeneralUser = (roleNorm === 'user');
  const allReqs = Array.isArray(baseObj && baseObj.requests) ? baseObj.requests : [];
  const reqs = isGeneralUser ? allReqs.filter(function(r) { return !isPmDashboardRow_(r); }) : allReqs;
  return {
    requests: reqs,
    counts: (baseObj && baseObj.counts) || { total: 0, pending: 0, inProgress: 0, waitingReview: 0, completed: 0 },
    customPmConfig: isGeneralUser ? null : (baseObj ? baseObj.customPmConfig : null),
    appVersionInfo: verInfo,
    userAckedVersion: hasEmployeeAckedVersion_(employeeId, verInfo.ackVersion || verInfo.version)
  };
}

/**
 * getDashboardData - ดึงข้อมูล Dashboard ครบในการเรียก 1 ครั้ง พร้อมระบบ CacheService
 * ตรวจสอบแคชก่อน ถ้ามีจะตอบกลับภายในเสี้ยววินาที ลดโหลด Google Sheet ลง 90%
 * รองรับ forceRefresh (เมื่อผู้ใช้กดปุ่มซิงค์ข้อมูลบน Navbar เพื่อดึงข้อมูลจริงจาก Google Sheet เสมอ)
 */
function getDashboardData(employeeId, role, forceRefresh) {
  try {
    // 1. ตรวจสอบ Server Cache แบบ Gzip Chunked ก่อน (TTL 10 นาที) - ข้ามแคชหากสั่ง forceRefresh
    if (!forceRefresh) {
      const cachedObj = getChunkedGzipCache_(DASHBOARD_CACHE_PREFIX);
      if (cachedObj) {
        return shapeDashboardResultForCaller_(cachedObj, employeeId, role);
      }
    } else {
      clearDashboardCache();
    }

    // 2. ถ้าไม่มีแคช ให้อ่านจากชีตแบบประหยัดรอบ (Lean Read)
    const sheet = getRequestsSheet();
    let data = sheet.getDataRange().getValues();
    if (
      data.length === 0 ||
      data[0].length < REQUEST_HEADERS.length ||
      data[0][REQUEST_HEADERS.length - 1] !== REQUEST_HEADERS[REQUEST_HEADERS.length - 1]
    ) {
      ensureRequestHeaders(sheet);
      data = sheet.getDataRange().getValues();
    }

    if (data.length <= 1) {
      return {
        requests: [],
        counts: { total: 0, pending: 0, inProgress: 0, waitingReview: 0, completed: 0 },
        appVersionInfo: getAppVersionInfo(),
        userAckedVersion: hasEmployeeAckedVersion_(employeeId, getEffectiveAppAckVersion_())
      };
    }

    const headers = data[0];
    const requests = [];
    let total = 0, pending = 0, inProgress = 0, waitingReview = 0, completed = 0;

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row[0] && !row[1]) continue;

      let rowUuid = (row[0] != null) ? row[0].toString().trim() : '';
      if (!rowUuid) {
        rowUuid = Utilities.getUuid();
      }

      const request = {};
      for (let j = 0; j < headers.length; j++) {
        let value = row[j];
        const headerName = headers[j];
        if (!headerName || value === '' || value === null || value === undefined) continue;
        if (headerName === 'InformTime' || headerName === 'ReceivedTime' || headerName === 'CompleteTime' || headerName === 'TechnicianTime' || headerName === 'EstimateTime' || headerName === 'SupervisorTime' || headerName === 'ManagerTime' || headerName === 'AcceptedTime') {
          value = formatTime24FastBkk_(value);
        } else if (headerName === 'EstimateDate' || headerName === 'SupervisorDate' || headerName === 'ManagerDate' || headerName === 'AcceptedDate') {
          value = (value instanceof Date) ? formatDateFastBkk_(value) : formatDateDMY(value);
        } else if (value instanceof Date) {
          value = formatDateFastBkk_(value);
        }
        if (value !== '' && value !== null && value !== undefined) {
          request[headerName] = value;
        }
      }
      request.UUID = rowUuid;
      request._rowIndex = i + 1;

      if (isPmDashboardRow_(request)) {
        const rawPmJson = request.PmChecklistData || (typeof request.MaintenanceDetails === 'string' && request.MaintenanceDetails.trim().charAt(0) === '{' ? request.MaintenanceDetails : '');
        if (rawPmJson) {
          if (!request.CompleteDate && !request.TechnicianDate && typeof rawPmJson === 'string' && rawPmJson.trim().charAt(0) === '{') {
            try {
              const parsedPm = JSON.parse(rawPmJson);
              if (parsedPm && parsedPm.completeDate) {
                request.CompleteDate = formatDateDMY(parsedPm.completeDate);
              }
            } catch (ePmDate) {}
          }
          let didStrip = false;
          if (request.PmChecklistData) {
            delete request.PmChecklistData;
            didStrip = true;
          }
          if (typeof request.MaintenanceDetails === 'string' && request.MaintenanceDetails.trim().charAt(0) === '{') {
            delete request.MaintenanceDetails;
            didStrip = true;
          }
          if (didStrip) {
            request._pmDataStripped = true;
          }
        }
      }

      // นับสถานะไปพร้อมกันในลูปเดียว
      total++;
      const status = (row[13] || '').toString().trim();
      if (status === 'กำลังซ่อม' || status === 'รอดำเนินการ' || !status) {
        inProgress++;
      } else if (status === 'รอตรวจสอบ' || status === 'รอ Supervisor ตรวจสอบ' || status === 'รอ Manager อนุมัติ' || status === 'รอผู้รับอุปกรณ์ลงนาม') {
        waitingReview++;
      } else if (status === 'เสร็จสิ้น' || status === 'เสร็จสิ้น (Return to Service)') {
        completed++;
      } else {
        pending++;
      }

      requests.push(request);
    }

    const baseResult = {
      requests: requests.reverse(), // ใหม่สุดก่อน
      counts: { total: total, pending: pending, inProgress: inProgress, waitingReview: waitingReview, completed: completed },
      customPmConfig: getCustomPmTemplatesConfig()
    };

    // 3. บันทึกลง Server Cache แบบ Gzip + Chunked (10 นาที) — ห้ามเก็บสถานะ ack หรือตัวกรองเฉพาะ Role ลงแคชกลาง
    putChunkedGzipCache_(DASHBOARD_CACHE_PREFIX, baseResult, DASHBOARD_CACHE_TTL_SEC_);

    return shapeDashboardResultForCaller_(baseResult, employeeId, role);
  } catch (error) {
    Logger.log('Error in getDashboardData: ' + error.message);
    return { requests: [], counts: { total: 0, pending: 0, inProgress: 0, waitingReview: 0, completed: 0 } };
  }
}

// ============================================================
// Helper Functions
// ============================================================

let _cachedSpreadsheetTz = null;
function getSpreadsheetTimeZoneCached_() {
  if (!_cachedSpreadsheetTz) {
    try {
      const ss = getSpreadsheet();
      _cachedSpreadsheetTz = (ss && ss.getSpreadsheetTimeZone()) || 'Asia/Bangkok';
    } catch (e) {
      _cachedSpreadsheetTz = 'Asia/Bangkok';
    }
  }
  return _cachedSpreadsheetTz;
}

/**
 * formatTime24 - แปลงค่าเวลาใดๆ (Date object, "5:30 PM", "17:30:00", etc.) เป็นรูปแบบ 24 ชม. (HH:mm)
 */
function formatTime24(val) {
  if (!val && val !== 0) return '';

  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    try {
      const tz = getSpreadsheetTimeZoneCached_();
      return Utilities.formatDate(val, tz, 'HH:mm');
    } catch(e) {
      return Utilities.formatDate(val, 'Asia/Bangkok', 'HH:mm');
    }
  }

  const s = val.toString().trim();
  if (!s || s.indexOf('1899') !== -1) return '';

  // เช็คกรณีเป็น 12-hour AM/PM (เช่น "5:30 PM", "05:30:00 PM", "5:30am")
  const ampmMatch = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = ampmMatch[2];
    const modifier = ampmMatch[3] ? ampmMatch[3].toUpperCase() : null;

    if (modifier === 'PM' && hours < 12) {
      hours += 12;
    } else if (modifier === 'AM' && hours === 12) {
      hours = 0;
    }
    return String(hours).padStart(2, '0') + ':' + minutes;
  }

  // เช็คกรณีเป็น 24-hour (เช่น "17:30", "17:30:00", "7:30")
  const match24 = s.match(/^(\d{1,2}):(\d{2})/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const minutes = match24[2];
    return String(hours).padStart(2, '0') + ':' + minutes;
  }

  return s;
}

/**
 * fixExistingTimeFormats - ปรับข้อมูลเวลาแถวเดิมใน Google Sheet ให้เป็น 24 ชม. ทั้งหมด และตั้ง format เป็น Text
 */
let _hasFixedTimeFormats = false;
function fixExistingTimeFormats() {
  if (_hasFixedTimeFormats) return;
  try {
    const cache = CacheService.getScriptCache();
    if (cache.get('time_formats_fixed') === '1') {
      _hasFixedTimeFormats = true;
      return;
    }
    const sheet = getRequestsSheet();
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return;

    for (let i = 1; i < data.length; i++) {
      const rowIndex = i + 1;
      const informTimeRaw = data[i][3];   // Col D (index 3)
      const receivedTimeRaw = data[i][15]; // Col P (index 15)

      if (informTimeRaw) {
        const norm = formatTime24(informTimeRaw);
        if (norm && norm !== informTimeRaw.toString()) {
          sheet.getRange(rowIndex, 4).setNumberFormat('@STRING@').setValue(norm);
        }
      }
      if (receivedTimeRaw) {
        const norm = formatTime24(receivedTimeRaw);
        if (norm && norm !== receivedTimeRaw.toString()) {
          sheet.getRange(rowIndex, 16).setNumberFormat('@STRING@').setValue(norm);
        }
      }
    }
    cache.put('time_formats_fixed', '1', 86400); // จำไว้ 24 ชั่วโมง
    _hasFixedTimeFormats = true;
  } catch (e) {
    Logger.log('Error in fixExistingTimeFormats: ' + e.message);
  }
}

/**
 * isSheetErrorValue_ - ตรวจสอบว่าค่าในเซลล์เป็น Error จากการตีความสูตรของ Google Sheets หรือไม่
 */
function isSheetErrorValue_(val) {
  if (val === null || val === undefined) return false;
  const s = val.toString().trim();
  return s === '#ERROR!' || s === '#NAME?' || s === '#VALUE!' || s === '#REF!' || s === '#DIV/0!' || s === '#NUM!' || s === '#N/A';
}

/**
 * extractRecoveredTextFromFormula_ - กู้คืนข้อความเดิมจากเซลล์ที่ถูก Google Sheets แปลงเป็นสูตร
 */
function extractRecoveredTextFromFormula_(formula) {
  if (!formula) return '';
  const f = formula.toString();
  // กรณีผู้ใช้พิมพ์ - หรือ + นำหน้าแล้ว Sheets เติม = ให้ (=-... หรือ =+...) -> เอา = ตัวแรกออก
  if (/^=\s*[+-]/.test(f) && !/^=\s*[+-]\s*=/.test(f)) {
    return f.replace(/^=/, '');
  }
  // กรณีผู้ใช้พิมพ์ = นำหน้าเอง (เช่น "= ติดตั้งยางกันกระแทก...") -> คง = ตัวแรกไว้เป็นข้อความ Plain Text
  return f;
}

/**
 * toSheetPlainTextValue - เตรียมข้อความสำหรับเขียนด้วย appendRow / setValues
 * เพื่อไม่ให้ Google Sheets ตีความขึ้นต้นด้วย =, +, -, @, ' เป็นสูตรคำนวณ
 */
function toSheetPlainTextValue(val) {
  if (val === null || val === undefined) return '';
  const s = val.toString();
  if (!s) return '';
  if (/^[=+\-@']/.test(s)) {
    return "'" + s;
  }
  return s;
}

/**
 * safeSetSingleColumnFormat_ - ตั้งค่า NumberFormat ทีละ 1 คอลัมน์พร้อมป้องกัน Error บน Google Sheets Structured Table
 */
function safeSetSingleColumnFormat_(sheet, startRow, numRows, colIndex, formatStr) {
  if (!sheet || numRows <= 0 || colIndex < 1) return;
  try {
    sheet.getRange(startRow, colIndex, numRows, 1).setNumberFormat(formatStr);
    SpreadsheetApp.flush();
  } catch (e) {
    Logger.log('Warning safeSetSingleColumnFormat_ col ' + colIndex + ' (' + formatStr + '): ' + e.message);
  }
}

/**
 * setPlainTextCell - บันทึกข้อความลงเซลล์แบบ Plain Text (@STRING@)
 * ป้องกัน Google Sheets ตีความเป็นสูตร (เช่น =, +, -, @) และรักษาเลข 0 นำหน้า/เวลา
 */
function setPlainTextCell(sheet, row, col, val) {
  const s = (val === null || val === undefined) ? '' : val.toString();
  const range = sheet.getRange(row, col);
  if (!s) {
    range.setValue('');
    return;
  }
  if (/^[=+\-@']/.test(s)) {
    // ตั้งเป็น General ชั่วคราวเพื่อให้ Sheets ถอด ' นำหน้าออกเป็น escape prefix แล้วค่อยล็อกกลับเป็น @STRING@
    try { range.setNumberFormat('General'); } catch (eFmt1) {}
    range.setValue("'" + s);
    try { range.setNumberFormat('@STRING@'); } catch (eFmt2) {}
  } else {
    try { range.setNumberFormat('@STRING@'); } catch (eFmt3) {}
    range.setValue(s);
  }
}

/**
 * recoverFormulaErrorsInRange_ - สแกนและกู้คืนเซลล์ที่ถูก Sheets แปลงเป็นสูตรผิดพลาดภายใน Range ที่ระบุ
 */
function recoverFormulaErrorsInRange_(sheet, startRow, startCol, numRows, numCols, contextColMap) {
  const fixedItems = [];
  if (!sheet || numRows <= 0 || numCols <= 0) return fixedItems;

  const range = sheet.getRange(startRow, startCol, numRows, numCols);
  const values = range.getValues();
  const displayValues = range.getDisplayValues();
  const formulas = range.getFormulas();
  const sheetName = sheet.getName();

  for (let r = 0; r < numRows; r++) {
    for (let c = 0; c < numCols; c++) {
      const f = formulas[r][c];
      if (!f) continue;
      const v = values[r][c];
      const d = displayValues[r][c];
      if (isSheetErrorValue_(v) || isSheetErrorValue_(d) || f.indexOf('\n') !== -1) {
        const recovered = extractRecoveredTextFromFormula_(f);
        setPlainTextCell(sheet, startRow + r, startCol + c, recovered);
        const itemInfo = {
          sheet: sheetName,
          row: startRow + r,
          col: startCol + c,
          errorValue: d ? d.toString() : (v ? v.toString() : ''),
          recoveredPreview: recovered.substring(0, 120)
        };
        if (contextColMap) {
          if (contextColMap.woCol >= 0) itemInfo.workOrderNo = (displayValues[r][contextColMap.woCol] || '').toString().trim();
          if (contextColMap.eqCol >= 0) itemInfo.equipmentCode = (displayValues[r][contextColMap.eqCol] || '').toString().trim();
          if (contextColMap.reqIdCol >= 0) itemInfo.requestId = (displayValues[r][contextColMap.reqIdCol] || '').toString().trim();
        }
        fixedItems.push(itemInfo);
      }
    }
  }
  return fixedItems;
}

/**
 * recoverSheetFormulaErrors - สแกนและกู้คืนข้อมูลเก่าที่ขึ้น #ERROR! / #NAME? ฯลฯ ทั้งใน Requests, SpareParts และ W/O Sheet
 */
function recoverSheetFormulaErrors() {
  const lock = LockService.getScriptLock();
  let gotLock = false;
  try {
    gotLock = lock.tryLock(10000);
    const fixedItems = [];

    // 1. สแกนแท็บ Requests
    const reqSheet = getRequestsSheet();
    const reqLastRow = reqSheet.getLastRow();
    const reqLastCol = reqSheet.getLastColumn();
    if (reqLastRow > 1 && reqLastCol > 0) {
      const headers = reqSheet.getRange(1, 1, 1, reqLastCol).getValues()[0];
      const reqFixed = recoverFormulaErrorsInRange_(reqSheet, 2, 1, reqLastRow - 1, reqLastCol, {
        woCol: headers.indexOf('WorkOrderNo'),
        eqCol: headers.indexOf('EquipmentCode'),
        reqIdCol: headers.indexOf('RequestID')
      });
      reqFixed.forEach(function(item) { fixedItems.push(item); });
    }

    // 2. สแกนแท็บ SpareParts
    const spSheet = getOrCreateSparePartsSheet();
    const spLastRow = spSheet.getLastRow();
    const spLastCol = spSheet.getLastColumn();
    if (spLastRow > 1 && spLastCol > 0) {
      const spFixed = recoverFormulaErrorsInRange_(spSheet, 2, 1, spLastRow - 1, spLastCol, {
        woCol: 2,
        eqCol: -1,
        reqIdCol: 1
      });
      spFixed.forEach(function(item) { fixedItems.push(item); });
    }

    // 3. สแกนแท็บบันทึกการเปิด W/O ทุกเดือน (เฉพาะแถวข้อมูลหลัง headerRow, คอลัมน์ 1-13)
    try {
      const woSs = SpreadsheetApp.openById(WO_SPREADSHEET_ID);
      const woSheets = woSs.getSheets();
      woSheets.forEach(function(ws) {
        const wsLastRow = ws.getLastRow();
        if (wsLastRow <= 1) return;
        const headerRow = findWoHeaderRow(ws);
        const numWoRows = wsLastRow - headerRow;
        if (numWoRows > 0) {
          const woFixed = recoverFormulaErrorsInRange_(ws, headerRow + 1, 1, numWoRows, 13, {
            woCol: 3,
            eqCol: 0,
            reqIdCol: -1
          });
          woFixed.forEach(function(item) { fixedItems.push(item); });
        }
      });
    } catch(woErr) {
      Logger.log('recoverSheetFormulaErrors WO scan warning: ' + woErr.message);
    }

    if (fixedItems.length > 0) {
      SpreadsheetApp.flush();
      clearDashboardCache();
    }

    return {
      success: true,
      fixedCount: fixedItems.length,
      fixedItems: fixedItems
    };
  } catch (err) {
    Logger.log('Error in recoverSheetFormulaErrors: ' + err.message);
    return { success: false, message: err.message, fixedCount: 0, fixedItems: [] };
  } finally {
    if (gotLock) {
      try { lock.releaseLock(); } catch(e) {}
    }
  }
}

/**
 * formatDate - แปลง Date object เป็น string
 */
function formatDate(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return '';
  try {
    if (date.getFullYear() <= 1900) {
      return Utilities.formatDate(date, 'Asia/Bangkok', 'HH:mm');
    }
    return Utilities.formatDate(date, 'Asia/Bangkok', 'dd/MM/yyyy');
  } catch (e) {
    return date.toString();
  }
}

/**
 * formatDateDMY - แปลงวันที่เป็นรูปแบบ วัน/เดือน/ปี (dd/MM/yyyy) เสมอ
 */
function formatDateDMY(val) {
  if (!val) return '';
  if (val instanceof Date) return formatDate(val);
  const s = val.toString().trim();
  if (s.indexOf('1899') !== -1) return '';
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return isoMatch[3].padStart(2, '0') + '/' + isoMatch[2].padStart(2, '0') + '/' + isoMatch[1];
  }
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    return dmyMatch[1].padStart(2, '0') + '/' + dmyMatch[2].padStart(2, '0') + '/' + dmyMatch[3];
  }
  return s;
}

/**
 * รายการรหัสอุปกรณ์เพิ่มเติม (Supplemental GSE Master Equipments)
 * ใช้เติมรหัสอุปกรณ์ให้ช่องใบแจ้งซ่อม/PM รองรับรหัสที่ยังไม่มีในชีต GSE MASTER ภายนอก
 * หากชีต GSE MASTER มีรหัสเดียวกันแล้ว ระบบจะยึดแถวจากชีต GSE MASTER เป็นหลักโดยอัตโนมัติ (ไม่ซ้ำซ้อน)
 */
const EXTRA_MASTER_EQUIPMENTS = [
  { gseNo: 'TLM-LT-002', description: 'LIFT', serialNo: 'TLM-LT-002', emroStatus: 'ACTIVE', isInactive: false },
  { gseNo: 'TLM-LT-003', description: 'LIFT', serialNo: 'TLM-LT-003', emroStatus: 'ACTIVE', isInactive: false },
  { gseNo: 'TLM-LT-004', description: 'LIFT', serialNo: 'TLM-LT-004', emroStatus: 'ACTIVE', isInactive: false }
];

/**
 * getEquipmentList - ดึงรายการอุปกรณ์จาก GSE Master Sheet พร้อมสถานะ Emro Status แบบ Real-time
 * @param {boolean} [forceRefresh=false] - บังคับอ่านสดจากชีตโดยไม่ใช้แคช
 * @returns {Array} รายการ [{gseNo, description, emroStatus, isInactive}]
 */
function getEquipmentList(forceRefresh) {
  try {
    const cache = CacheService.getScriptCache();
    if (!forceRefresh) {
      const cached = cache.get('GSE_EQUIPMENT_MASTER_CACHE_V2');
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch(e) {}
      }
    }

    const GSE_SHEET_ID = '1i0hjTtfuJZX5EVIDxKNGcj4zr4qy3xuZHar1NAeYsQ0';
    const GSE_SHEET_GID = 982490752;

    const ss = SpreadsheetApp.openById(GSE_SHEET_ID);
    // เปิด sheet โดยใช้ sheetId (gid)
    const sheets = ss.getSheets();
    let targetSheet = null;
    for (let i = 0; i < sheets.length; i++) {
      if (sheets[i].getSheetId() === GSE_SHEET_GID) {
        targetSheet = sheets[i];
        break;
      }
    }
    if (!targetSheet) {
      targetSheet = ss.getSheets()[0]; // fallback: sheet แรก
    }

    const data = targetSheet.getDataRange().getValues();
    const list = [];
    const seenNorm = {};

    if (data.length > 1) {
      const headers = data[0];
      // หา column index ของ GSE NO., DESCRIPTION, GSE S/N และ EMRO STATUS
      let gseNoIdx = -1, descIdx = -1, emroStatusIdx = -1, serialNoIdx = -1;
      for (let c = 0; c < headers.length; c++) {
        const h = headers[c].toString().trim().toUpperCase();
        if (h === 'GSE NO.' || h === 'GSE NO' || h === 'GSENO') gseNoIdx = c;
        if (h === 'DESCRIPTION') descIdx = c;
        if (h === 'GSE S/N' || h === 'S/N' || h === 'SERIAL NO' || h === 'SERIAL NO.' || h === 'SERIAL') serialNoIdx = c;
        if (h.indexOf('EMRO') !== -1 && h.indexOf('STATUS') !== -1) {
          emroStatusIdx = c;
        } else if (emroStatusIdx === -1 && (h === 'EMRO STATUS' || h === 'EMRO_STATUS' || h === 'STATUS' || h === 'EQUIPMENT STATUS')) {
          emroStatusIdx = c;
        }
      }
      // fallback: ใช้ column แรกและสองถ้าไม่เจอ header และ column 3 สำหรับ S/N
      if (gseNoIdx === -1) gseNoIdx = 0;
      if (descIdx === -1) descIdx = 1;
      if (serialNoIdx === -1 && headers.length > 3) serialNoIdx = 3;

      for (let r = 1; r < data.length; r++) {
        const gseNo = (data[r][gseNoIdx] || '').toString().trim();
        const desc = (data[r][descIdx] || '').toString().trim();
        const serialNo = (serialNoIdx !== -1 ? (data[r][serialNoIdx] || '') : '').toString().trim();
        let emroStatus = '';
        if (emroStatusIdx !== -1) {
          emroStatus = (data[r][emroStatusIdx] || '').toString().trim();
        }

        if (gseNo) {
          // ตรวจสอบ Inactive: อ่านสดจากช่อง Emro Status ในชีตเป็นหลัก
          let isInactive = false;
          if (emroStatus) {
            isInactive = emroStatus.toUpperCase().indexOf('INACTIVE') !== -1;
          } else {
            isInactive = isEquipmentInactiveFallback(gseNo);
          }

          seenNorm[gseNo.toUpperCase().replace(/[^A-Z0-9]/g, '')] = true;
          list.push({
            gseNo: gseNo,
            description: desc,
            serialNo: serialNo,
            emroStatus: emroStatus,
            isInactive: isInactive
          });
        }
      }
    }

    // ผนวก Supplemental Equipments ที่ยังไม่มีในชีต GSE MASTER
    for (let eIdx = 0; eIdx < EXTRA_MASTER_EQUIPMENTS.length; eIdx++) {
      const extra = EXTRA_MASTER_EQUIPMENTS[eIdx];
      const extraNorm = (extra.gseNo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (extraNorm && !seenNorm[extraNorm]) {
        seenNorm[extraNorm] = true;
        list.push({
          gseNo: extra.gseNo,
          description: extra.description,
          serialNo: extra.serialNo,
          emroStatus: extra.emroStatus,
          isInactive: isEquipmentInactiveFallback(extra.gseNo) || !!extra.isInactive
        });
      }
    }

    // แคชไว้ 60 วินาที เพื่อความรวดเร็วและอัปเดตข้อมูลทุกนาที
    try {
      const jsonStr = JSON.stringify(list);
      if (jsonStr.length < 95000) {
        cache.put('GSE_EQUIPMENT_MASTER_CACHE_V2', jsonStr, 60);
      }
    } catch(cErr) {}

    return list;
  } catch (e) {
    Logger.log('Error in getEquipmentList: ' + e.message);
    return [];
  }
}

/**
 * รายการรหัสอุปกรณ์ที่ไม่สามารถแจ้งซ่อมได้ (Inactive GSE Equipments - Fallback List)
 */
const INACTIVE_EQUIPMENTS = [
  'TLM-BC-011', 'TLM-BC-012', 'TLM-BC-013', 'TLM-BC-027', 'TLM-BC-028', 'TLM-BC-029',
  'TLM-BC-055', 'TLM-BC-058', 'TLM-BC-061', 'TLM-BC-090', 'TLM-BC-091', 'TLM-BC-092',
  'TLM-BC-093', 'TLM-BC-094', 'TLM-BC-105', 'TLM-BC-106', 'TLM-BC-119', 'TLM-BC-123',
  'TLM-BC-134', 'TLM-BC-145', 'TLM-BC-160', 'TLM-BC-168', 'TLM-BC-216', 'TLM-BC-226',
  'TLM-BC-229', 'TLM-BC-231', 'TLM-BC-236', 'TLM-BC-239', 'TLM-BC-240', 'TLM-BC-254',
  'TLM-BC-255', 'TLM-BC-256', 'TLM-BC-265', 'TLM-BC-282', 'TLM-BC-287',
  'TLM-ES-053', 'TLM-ES-054', 'TLM-ES-055',
  'TLM-N2-002',
  'TLM-PB-002', 'TLM-PB-028', 'TLM-PB-029',
  'TLM-PS-019', 'TLM-PS-020', 'TLM-PS-061', 'TLM-PS-062', 'TLM-PS-063', 'TLM-PS-066', 'TLM-PS-067',
  'TLM-PU-040',
  'TLM-TB-006', 'TLM-TB-007', 'TLM-TB-008', 'TLM-TB-039',
  'TLM-TR-043', 'TLM-TR-044', 'TLM-TR-045', 'TLM-TR-046', 'TLM-TR-047', 'TLM-TR-048',
  'TLM-VP-003'
];

/**
 * ตรวจสอบว่ารหัสอุปกรณ์มีอยู่ใน sheet GSE MASTER หรือไม่
 * @param {string} equipmentCode - รหัสอุปกรณ์ที่ต้องการตรวจสอบ
 * @returns {boolean} true ถ้ามีอยู่ในระบบ, false ถ้าไม่มี
 */
function isEquipmentInMaster(equipmentCode) {
  if (!equipmentCode) return false;
  const norm = equipmentCode.toString().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!norm) return false;

  try {
    const list = getEquipmentList();
    if (!list || list.length === 0) return true; // หากชีตขัดข้อง อนุญาตเป็น fallback
    for (let i = 0; i < list.length; i++) {
      const itemNorm = (list[i].gseNo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (norm === itemNorm) {
        return true;
      }
    }
  } catch (err) {
    Logger.log('Error in isEquipmentInMaster: ' + err.message);
    return true;
  }
  return false;
}

/**
 * ดึงข้อมูลอุปกรณ์จาก GSE MASTER ตามรหัส (Normalized)
 * @param {string} equipmentCode
 * @returns {Object|null} {gseNo, description, emroStatus, isInactive}
 */
function getEquipmentItemFromMaster(equipmentCode) {
  if (!equipmentCode) return null;
  const norm = equipmentCode.toString().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!norm) return null;

  try {
    const list = getEquipmentList();
    for (let i = 0; i < list.length; i++) {
      const itemNorm = (list[i].gseNo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (norm === itemNorm) {
        return list[i];
      }
    }
  } catch (err) {
    Logger.log('Error in getEquipmentItemFromMaster: ' + err.message);
  }
  return null;
}

/**
 * ตรวจสอบว่ารหัสอุปกรณ์อยู่ในสถานะ Inactive หรือไม่ (ตรวจจาก Master Sheet Real-time)
 */
function isEquipmentInactive(equipmentCode) {
  if (!equipmentCode) return false;
  const norm = equipmentCode.toString().toUpperCase().replace(/[^A-Z0-9]/g, '');

  try {
    const list = getEquipmentList();
    for (let i = 0; i < list.length; i++) {
      const itemNorm = (list[i].gseNo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (norm === itemNorm) {
        return !!list[i].isInactive;
      }
    }
  } catch (err) {
    Logger.log('Error in isEquipmentInactive: ' + err.message);
  }

  return isEquipmentInactiveFallback(equipmentCode);
}

/**
 * Fallback ตรวจสอบจากรายการคงที่เดิม
 */
function isEquipmentInactiveFallback(equipmentCode) {
  if (!equipmentCode) return false;
  const norm = equipmentCode.toString().toUpperCase().replace(/[^A-Z0-9]/g, '');
  for (let i = 0; i < INACTIVE_EQUIPMENTS.length; i++) {
    if (norm === INACTIVE_EQUIPMENTS[i].replace(/[^A-Z0-9]/g, '')) return true;
  }
  return false;
}

/**
 * checkDuplicateEquipment - ตรวจสอบว่ามีใบแจ้งซ่อมที่ยังเปิดอยู่สำหรับอุปกรณ์นี้ไหม
 * @param {string} equipmentCode - รหัสอุปกรณ์
 * @param {string} excludeUuid  - UUID ที่ต้องการยกเว้น (กรณีแก้ไข)
 * @returns {Object} { hasDuplicate: boolean, existingRequests: Array }
 */
function checkDuplicateEquipment(equipmentCode, excludeUuid) {
  try {
    if (!equipmentCode || !equipmentCode.trim()) {
      return { hasDuplicate: false, existingRequests: [] };
    }
    const sheet = getRequestsSheet();
    const data = sheet.getDataRange().getValues();
    const codeToCheck = equipmentCode.toString().trim().toUpperCase();
    const existing = [];

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row[0] && !row[1]) continue;
      const uuid = (row[0] || '').toString();
      if (excludeUuid && uuid === excludeUuid) continue;

      const eqCode = (row[5] || '').toString().trim().toUpperCase(); // F - รหัสอุปกรณ์
      const status = (row[13] || '').toString().trim(); // N - สถานะ

      // เฉพาะใบที่ยังไม่ "เสร็จสิ้น"
      if (eqCode === codeToCheck && status !== 'เสร็จสิ้น') {
        existing.push({
          requestId: (row[1] || '').toString(),
          informDate: formatDateDMY(row[2]),
          status: status,
          damageAppearance: (row[8] || '').toString()
        });
      }
    }
    return { hasDuplicate: existing.length > 0, existingRequests: existing };
  } catch (e) {
    Logger.log('Error in checkDuplicateEquipment: ' + e.message);
    return { hasDuplicate: false, existingRequests: [] };
  }
}

// ============================================================
// === SYNC TO "บันทึกการเปิด W/O" SPREADSHEET ===
// ============================================================

/**
 * parseDateString - แปลง string วันที่ (dd/MM/yyyy หรือ yyyy-MM-dd) เป็น Date object
 */
function parseDateString(dateVal) {
  if (!dateVal) return new Date();
  if (dateVal instanceof Date) return isNaN(dateVal.getTime()) ? new Date() : dateVal;
  const s = dateVal.toString().trim();
  if (s.indexOf('/') !== -1) {
    const parts = s.split('/');
    if (parts.length === 3) {
      const p0 = parseInt(parts[0], 10);
      const p1 = parseInt(parts[1], 10);
      let year = parseInt(parts[2], 10);
      if (year > 2400) year -= 543;
      if (p0 >= 1 && p0 <= 12 && p1 > 12 && p1 <= 31) {
        return new Date(year, p0 - 1, p1);
      }
      return new Date(year, p1 - 1, p0);
    }
  } else if (s.indexOf('-') !== -1) {
    const parts = s.split('-');
    if (parts.length === 3) {
      let year = parseInt(parts[0], 10);
      if (year > 2400) year -= 543;
      return new Date(year, parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
  }
  return new Date();
}

/**
 * getWoSheetTabName - สร้างชื่อแท็บตามเดือน/ปี เช่น "หน้าเก็บข้อมูล SEP 2026"
 */
function getWoSheetTabName(dateObj) {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const monthStr = months[dateObj.getMonth()];
  const yearStr = dateObj.getFullYear();
  return 'หน้าเก็บข้อมูล ' + monthStr + ' ' + yearStr;
}

/**
 * getOrCreateWoMonthSheet - ค้นหาหรือสร้างแท็บเดือนในไฟล์ บันทึกการเปิด W/O
 * หากไม่มีแท็บ (เช่น ถูกลบ) จะสร้างใหม่และกู้คืนข้อมูลเดิมจาก Requests sheet ให้อัตโนมัติทันที
 */
function getOrCreateWoMonthSheet(dateObj) {
  try {
    const ss = SpreadsheetApp.openById(WO_SPREADSHEET_ID);
    const targetTabName = getWoSheetTabName(dateObj);
    let sheet = ss.getSheetByName(targetTabName);
    if (sheet) return sheet;

    // หาแท็บ template เพื่อคัดลอก
    let templateSheet = ss.getSheetByName('template') || ss.getSheetByName('Template') || ss.getSheetByName('TEMPLATE');
    if (!templateSheet) {
      templateSheet = ss.getSheets()[0];
    }

    const newSheet = templateSheet.copyTo(ss);
    newSheet.setName(targetTabName);
    ss.setActiveSheet(newSheet);
    ss.moveActiveSheet(1); // เลื่อนแท็บใหม่มาไว้ด้านหน้าสุด

    // เคลียร์ข้อมูลเดิมที่ติดมากับการคัดลอก (เก็บโครงสร้างตารางและ dropdown ไว้)
    const headerRow = findWoHeaderRow(newSheet);
    const lastRow = newSheet.getLastRow();
    if (lastRow > headerRow) {
      newSheet.getRange(headerRow + 1, 1, lastRow - headerRow, 13).clearContent();
      newSheet.getRange(headerRow + 1, 1, lastRow - headerRow, 1).clearNote();
    }

    // กู้คืนข้อมูลอัตโนมัติจากฐานข้อมูลหลัก Requests ทันที (ป้องกันข้อมูลสูญหายกรณีชีตถูกลบแล้วสร้างใหม่)
    try {
      rebuildWoRowsForMonth(newSheet, dateObj, headerRow);
    } catch (rebErr) {
      Logger.log('Warning rebuildWoRowsForMonth on new sheet: ' + rebErr.message);
    }

    return newSheet;
  } catch (e) {
    Logger.log('Error in getOrCreateWoMonthSheet: ' + e.message);
    return null;
  }
}

/**
 * rebuildWoRowsForMonth - กวาดข้อมูลจาก Requests sheet มาเขียนลงในแท็บ W/O ประจำเดือน
 * ปลอดภัยต่อ Google Sheets Table (format ทีละ 1 คอลัมน์, ไม่ล้างข้อมูลก่อนเขียนสำเร็จ, รักษาค่าเดิมใน W/O)
 * @param {Sheet} sheet - แท็บเดือนในไฟล์ W/O
 * @param {Date} dateObj - วันที่ของเดือนที่ต้องการกู้คืน
 * @param {number} [headerRow] - แถวหัวตาราง
 * @returns {number} จำนวนแถวที่กู้คืนได้
 */
function rebuildWoRowsForMonth(sheet, dateObj, headerRow) {
  if (!sheet) return 0;
  if (!headerRow) headerRow = findWoHeaderRow(sheet);

  const reqSheet = getRequestsSheet();
  const data = reqSheet.getDataRange().getValues();
  if (data.length <= 1) return 0;

  const headers = data[0];
  const targetMonth = dateObj.getMonth(); // 0-11
  const targetYear = dateObj.getFullYear();

  const uuidIdx = headers.indexOf('UUID');
  const reqIdIdx = headers.indexOf('RequestID');
  const priorityIdx = headers.indexOf('Priority');
  const informDateIdx = headers.indexOf('InformDate');
  const eqCodeIdx = headers.indexOf('EquipmentCode');
  const damageIdx = headers.indexOf('DamageAppearance');
  const woIdx = headers.indexOf('WorkOrderNo');
  const statusIdx = headers.indexOf('Status');
  const recDateIdx = headers.indexOf('ReceivedDate');
  const recByIdx = headers.indexOf('ReceivedBy');
  const compDateIdx = headers.indexOf('CompleteDate');
  const a1Idx = headers.indexOf('ActionBy1');
  const a2Idx = headers.indexOf('ActionBy2');
  const a3Idx = headers.indexOf('ActionBy3');
  const woSheetStatusIdx = headers.indexOf('WoSheetStatus');
  const woClosedDateIdx = headers.indexOf('WoClosedDate');
  const woScanDocIdx = headers.indexOf('WoScanDoc');

  const matchedItems = [];
  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const uuid = (row[uuidIdx] || '').toString().trim();
    if (!uuid) continue;

    const infDateVal = row[informDateIdx];
    const dObj = parseDateString(infDateVal);
    if (dObj && dObj.getMonth() === targetMonth && dObj.getFullYear() === targetYear) {
      const reqIdVal = reqIdIdx !== -1 ? (row[reqIdIdx] || '').toString().trim() : '';
      const prioVal = priorityIdx !== -1 ? (row[priorityIdx] || '').toString().trim() : '';
      matchedItems.push({
        uuid: uuid,
        requestId: reqIdVal,
        priority: prioVal,
        equipmentCode: (row[eqCodeIdx] || '').toString().trim(),
        damageAppearance: (row[damageIdx] || '').toString().trim(),
        workOrderNo: (row[woIdx] || '').toString().trim().replace(/\D/g, ''),
        status: (row[statusIdx] || '').toString().trim(),
        receivedDate: row[recDateIdx],
        receivedBy: (row[recByIdx] || '').toString().trim(),
        informDate: infDateVal,
        completeDate: row[compDateIdx],
        actionBy1: (row[a1Idx] || '').toString().trim(),
        actionBy2: (row[a2Idx] || '').toString().trim(),
        actionBy3: (row[a3Idx] || '').toString().trim(),
        woSheetStatus: woSheetStatusIdx !== -1 ? (row[woSheetStatusIdx] || '').toString().trim().toUpperCase() : '',
        woClosedDate: woClosedDateIdx !== -1 ? row[woClosedDateIdx] : '',
        woScanDoc: woScanDocIdx !== -1 ? (row[woScanDocIdx] || '').toString().trim().toUpperCase() : ''
      });
    }
  }

  if (matchedItems.length === 0) return 0;

  // อ่านข้อมูลและ Note เดิมในชีต W/O ก่อนเขียน เพื่อรักษาสถานะ Printed / คนเปิดใบงาน / สแกนเอกสาร / วันที่ปิด
  const oldLastRow = sheet.getLastRow();
  const existingByUuid = {};
  const existingByWo = {};
  if (oldLastRow > headerRow) {
    const existingNumRows = oldLastRow - headerRow;
    const existingRows = sheet.getRange(headerRow + 1, 1, existingNumRows, 13).getValues();
    const existingNotes = sheet.getRange(headerRow + 1, 1, existingNumRows, 1).getNotes();
    for (let er = 0; er < existingNumRows; er++) {
      const eRow = existingRows[er];
      const eNote = (existingNotes[er] && existingNotes[er][0]) ? existingNotes[er][0].toString().trim() : '';
      const meta = {
        scanDoc: (eRow[5] || '').toString().trim().toUpperCase(),
        printStatus: (eRow[6] || '').toString().trim(),
        openedBy: (eRow[7] || '').toString().trim(),
        closeDate: eRow[9]
      };
      const mNote = eNote.match(/UUID:([^\s\n]+)/);
      if (mNote && mNote[1]) {
        existingByUuid[mNote[1].trim()] = meta;
      }
      const eWo = (eRow[3] || '').toString().trim().replace(/\D/g, '');
      if (eWo && !existingByWo[eWo]) {
        existingByWo[eWo] = meta;
      }
    }
  }

  // เตรียม 2D array สำหรับ batch write
  const nameToIdMap = buildUserNameToIdMap_();
  const rowsValues = [];
  const notesValues = [];

  for (let i = 0; i < matchedItems.length; i++) {
    const item = matchedItems[i];
    const existing = existingByUuid[item.uuid] || (item.workOrderNo ? existingByWo[item.workOrderNo] : null) || {};

    let woStatus = 'OPEN';
    let closeDateStr = '';
    if (item.status === 'เสร็จสิ้น' || item.status === 'เสร็จสิ้น (Return to Service)' || item.woSheetStatus === 'CLOSED') {
      woStatus = 'CLOSED';
      const cdVal = item.completeDate || item.woClosedDate;
      if (cdVal) {
        const cd = parseDateString(cdVal);
        if (cd) closeDateStr = (cd.getMonth() + 1) + '/' + cd.getDate() + '/' + cd.getFullYear();
      }
    } else if (item.status === 'รอตรวจสอบ' || item.status === 'รอ Supervisor ตรวจสอบ' || item.status === 'รอ Manager อนุมัติ' || item.status === 'รอผู้รับอุปกรณ์ลงนาม' || item.status === 'COMPLETE') {
      woStatus = 'COMPLETE';
      if (item.completeDate) {
        const cd = parseDateString(item.completeDate);
        if (cd) closeDateStr = (cd.getMonth() + 1) + '/' + cd.getDate() + '/' + cd.getFullYear();
      }
    }
    if (!closeDateStr && (woStatus === 'CLOSED' || woStatus === 'COMPLETE') && existing.closeDate !== undefined && existing.closeDate !== null && existing.closeDate !== '') {
      if (existing.closeDate instanceof Date && !isNaN(existing.closeDate.getTime())) {
        closeDateStr = (existing.closeDate.getMonth() + 1) + '/' + existing.closeDate.getDate() + '/' + existing.closeDate.getFullYear();
      } else {
        closeDateStr = existing.closeDate.toString().trim();
      }
    }

    let openDateStr = '';
    if (item.receivedDate) {
      const rd = parseDateString(item.receivedDate);
      if (rd) openDateStr = (rd.getMonth() + 1) + '/' + rd.getDate() + '/' + rd.getFullYear();
    } else if (item.informDate) {
      const id = parseDateString(item.informDate);
      if (id) openDateStr = (id.getMonth() + 1) + '/' + id.getDate() + '/' + id.getFullYear();
    }

    const scanDoc = (item.woScanDoc === 'YES' || item.woScanDoc === 'NO')
      ? item.woScanDoc
      : ((existing.scanDoc === 'YES' || existing.scanDoc === 'NO')
        ? existing.scanDoc
        : ((item.workOrderNo || woStatus === 'CLOSED') ? 'NO' : ''));
    const printStatus = existing.printStatus ? existing.printStatus : 'Not Print';
    const resolvedOpenedBy = resolveOpenedByEmployeeId_(item.receivedBy, nameToIdMap);
    const openedBy = resolvedOpenedBy || (existing.openedBy ? existing.openedBy : '');

    const isItemPm = (item.priority === 'PM' || (item.requestId && item.requestId.toString().startsWith('PM')) || (item.damageAppearance && item.damageAppearance.toString().startsWith('PM')));
    const itemPriority = isItemPm ? 'PM' : 'CM';

    rowsValues.push([
      toSheetPlainTextValue(item.equipmentCode),    // Col 1: EQ NO.
      toSheetPlainTextValue(item.damageAppearance), // Col 2: อาการ
      itemPriority,                                 // Col 3: Priority
      item.workOrderNo,                             // Col 4: W/O
      woStatus,                                     // Col 5: สถานะ W/O
      scanDoc,                                      // Col 6: สแกนเอกสาร
      printStatus,                                  // Col 7: สถานะปริ้นท์
      openedBy,                                     // Col 8: คนเปิดใบงาน
      openDateStr,                                  // Col 9: วันที่เปิดใบงาน
      closeDateStr,                                 // Col 10: วันที่ปิด
      item.actionBy1,                               // Col 11: ช่าง 1
      item.actionBy2,                               // Col 12: ช่าง 2
      item.actionBy3                                // Col 13: ช่าง 3
    ]);

    notesValues.push(['UUID:' + item.uuid]);
  }

  // ขยายจำนวนแถวของชีตอัตโนมัติหากมีรายการมากกว่า 100+ แถว
  const neededWoRows = headerRow + rowsValues.length + 10;
  if (sheet.getMaxRows() < neededWoRows) {
    sheet.insertRowsAfter(sheet.getMaxRows(), neededWoRows - sheet.getMaxRows());
  }

  // เขียนข้อมูลลงตารางก่อน แล้วค่อยล้างเฉพาะแถวส่วนเกินท้ายตารางเมื่อเขียนสำเร็จแล้ว (ป้องกันข้อมูลหาย)
  safeSetSingleColumnFormat_(sheet, headerRow + 1, rowsValues.length, 1, 'General');
  safeSetSingleColumnFormat_(sheet, headerRow + 1, rowsValues.length, 2, 'General');
  sheet.getRange(headerRow + 1, 1, rowsValues.length, 13).setValues(rowsValues);
  sheet.getRange(headerRow + 1, 1, notesValues.length, 1).setNotes(notesValues);
  SpreadsheetApp.flush();
  safeSetSingleColumnFormat_(sheet, headerRow + 1, rowsValues.length, 1, '@STRING@');
  safeSetSingleColumnFormat_(sheet, headerRow + 1, rowsValues.length, 2, '@STRING@');

  const newEndRow = headerRow + rowsValues.length;
  if (oldLastRow > newEndRow) {
    const trailingRows = oldLastRow - newEndRow;
    sheet.getRange(newEndRow + 1, 1, trailingRows, 13).clearContent();
    sheet.getRange(newEndRow + 1, 1, trailingRows, 1).clearNote();
  }

  return matchedItems.length;
}

/**
 * appendBatchItemsToWoSheet_ - ต่อท้ายรายการ PM ที่นำเข้าใหม่ลงในแท็บ W/O แบบไม่แตะต้องแถวเดิม
 * ป้องกันข้อมูลเดิมสูญหาย รักษาสถานะ Printed/สี/หมายเหตุเดิม และข้าม UUID ที่มีอยู่แล้วในชีต
 * @returns {number} จำนวนแถวที่ต่อท้ายเพิ่ม
 */
function appendBatchItemsToWoSheet_(woSheet, items) {
  if (!woSheet || !items || items.length === 0) return 0;

  const headerRow = findWoHeaderRow(woSheet);
  const lastRow = woSheet.getLastRow();
  const existingUuids = {};
  let lastPopulatedRow = headerRow;

  if (lastRow > headerRow) {
    const numRows = lastRow - headerRow;
    const colVals = woSheet.getRange(headerRow + 1, 1, numRows, 4).getValues();
    const colNotes = woSheet.getRange(headerRow + 1, 1, numRows, 1).getNotes();
    for (let i = 0; i < numRows; i++) {
      const noteStr = (colNotes[i] && colNotes[i][0]) ? colNotes[i][0].toString().trim() : '';
      const mNote = noteStr.match(/UUID:([^\s\n]+)/);
      if (mNote && mNote[1]) {
        existingUuids[mNote[1].trim()] = true;
      }
      const rVals = colVals[i];
      if ((rVals[0] !== '' && rVals[0] !== null) ||
          (rVals[1] !== '' && rVals[1] !== null) ||
          (rVals[2] !== '' && rVals[2] !== null) ||
          (rVals[3] !== '' && rVals[3] !== null)) {
        lastPopulatedRow = headerRow + 1 + i;
      }
    }
  }

  const nameToIdMap = buildUserNameToIdMap_();
  const rowsValues = [];
  const notesValues = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item || !item.UUID || existingUuids[item.UUID]) continue;
    existingUuids[item.UUID] = true;

    const cleanWo = (item.WorkOrderNo || '').toString().trim().replace(/\D/g, '');
    let openDateStr = '';
    const dateSrc = item.ReceivedDate || item.InformDate;
    if (dateSrc) {
      const rd = parseDateString(dateSrc);
      if (rd) openDateStr = (rd.getMonth() + 1) + '/' + rd.getDate() + '/' + rd.getFullYear();
    }
    const openedBy = resolveOpenedByEmployeeId_(item.ReceivedBy, nameToIdMap);
    const scanDoc = cleanWo ? 'NO' : '';

    rowsValues.push([
      toSheetPlainTextValue(item.EquipmentCode || ''),    // Col 1: EQ NO.
      toSheetPlainTextValue(item.DamageAppearance || ''), // Col 2: อาการ
      'PM',                                               // Col 3: Priority
      cleanWo,                                            // Col 4: W/O
      'OPEN',                                             // Col 5: สถานะ W/O
      scanDoc,                                            // Col 6: สแกนเอกสาร
      'Not Print',                                        // Col 7: สถานะปริ้นท์
      openedBy,                                           // Col 8: คนเปิดใบงาน
      openDateStr,                                        // Col 9: วันที่เปิดใบงาน
      '',                                                 // Col 10: วันที่ปิด
      '',                                                 // Col 11: ช่าง 1
      '',                                                 // Col 12: ช่าง 2
      ''                                                  // Col 13: ช่าง 3
    ]);
    notesValues.push(['UUID:' + item.UUID]);
  }

  if (rowsValues.length === 0) return 0;

  const startRow = lastPopulatedRow + 1;
  const neededMaxRows = startRow + rowsValues.length + 10;
  if (woSheet.getMaxRows() < neededMaxRows) {
    woSheet.insertRowsAfter(woSheet.getMaxRows(), neededMaxRows - woSheet.getMaxRows());
  }

  safeSetSingleColumnFormat_(woSheet, startRow, rowsValues.length, 1, 'General');
  safeSetSingleColumnFormat_(woSheet, startRow, rowsValues.length, 2, 'General');
  woSheet.getRange(startRow, 1, rowsValues.length, 13).setValues(rowsValues);
  woSheet.getRange(startRow, 1, notesValues.length, 1).setNotes(notesValues);
  SpreadsheetApp.flush();
  safeSetSingleColumnFormat_(woSheet, startRow, rowsValues.length, 1, '@STRING@');
  safeSetSingleColumnFormat_(woSheet, startRow, rowsValues.length, 2, '@STRING@');

  return rowsValues.length;
}

/**
 * adminRestoreWoMonthSheet - แอดมินสั่งซิงค์/กู้คืนข้อมูล W/O ประจำเดือนจาก Requests Sheet
 */
function adminRestoreWoMonthSheet(monthNum, yearNum, adminEmpId) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังมีการทำงาน กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'คุณไม่มีสิทธิ์ในการสั่งกู้คืนข้อมูล (เฉพาะ Admin)' };
    }

    const m = parseInt(monthNum, 10);
    const y = parseInt(yearNum, 10);
    if (isNaN(m) || isNaN(y) || m < 1 || m > 12) {
      return { success: false, message: 'กรุณาระบุเดือนและปีให้ถูกต้อง' };
    }

    const targetDate = new Date(y, m - 1, 1);
    const targetTabName = getWoSheetTabName(targetDate);

    // เปิดหรือสร้างแท็บเดือน
    const targetSheet = getOrCreateWoMonthSheet(targetDate);
    if (!targetSheet) {
      return { success: false, message: 'ไม่สามารถเปิดหรือสร้างแท็บ "' + targetTabName + '" ในไฟล์ W/O ได้' };
    }

    const headerRow = findWoHeaderRow(targetSheet);
    const count = rebuildWoRowsForMonth(targetSheet, targetDate, headerRow);

    clearDashboardCache();

    return {
      success: true,
      tabName: targetTabName,
      count: count,
      message: 'ซิงค์และกู้คืนข้อมูลแท็บ "' + targetTabName + '" สำเร็จทั้งหมด ' + count + ' รายการ'
    };
  } catch (err) {
    Logger.log('Error in adminRestoreWoMonthSheet: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * inspectAndRepairWoMonth_ - ตรวจสอบหรือซ่อมแซม Col H (คนเปิดใบงาน) และรายการตกหล่นแบบ In-Place
 * ไม่ล้างข้อมูลเดิม รักษาสถานะ Printed / สี / หมายเหตุ / ลำดับแถวเดิม 100%
 */
function inspectAndRepairWoMonth_(monthNum, yearNum, mode) {
  const opMode = (mode || 'inspect').toString().trim().toLowerCase();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังมีการทำงาน กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const m = parseInt(monthNum, 10) || 11;
    const y = parseInt(yearNum, 10) || 2026;
    const targetDate = new Date(y, m - 1, 1);
    const targetMonth = targetDate.getMonth();
    const targetYear = targetDate.getFullYear();
    const targetTabName = getWoSheetTabName(targetDate);

    const reqSheet = getRequestsSheet();
    const reqData = reqSheet ? reqSheet.getDataRange().getValues() : [];
    if (reqData.length <= 1) {
      return { success: false, message: 'ไม่พบข้อมูลในชีต Requests' };
    }

    const headers = reqData[0];
    const uuidIdx = headers.indexOf('UUID');
    const reqIdIdx = headers.indexOf('RequestID');
    const priorityIdx = headers.indexOf('Priority');
    const informDateIdx = headers.indexOf('InformDate');
    const eqCodeIdx = headers.indexOf('EquipmentCode');
    const damageIdx = headers.indexOf('DamageAppearance');
    const woIdx = headers.indexOf('WorkOrderNo');
    const statusIdx = headers.indexOf('Status');
    const recDateIdx = headers.indexOf('ReceivedDate');
    const recByIdx = headers.indexOf('ReceivedBy');
    const compDateIdx = headers.indexOf('CompleteDate');
    const a1Idx = headers.indexOf('ActionBy1');
    const a2Idx = headers.indexOf('ActionBy2');
    const a3Idx = headers.indexOf('ActionBy3');
    const woSheetStatusIdx = headers.indexOf('WoSheetStatus');
    const woClosedDateIdx = headers.indexOf('WoClosedDate');
    const woScanDocIdx = headers.indexOf('WoScanDoc');

    const nameToIdMap = buildUserNameToIdMap_();
    const matchedByInformDate = [];
    const reqByUuid = {};
    const reqByWo = {};
    const unmappedSet = {};
    let blankReceivedByCount = 0;
    const receivedInMonthButInformedOtherMonth = [];

    for (let r = 1; r < reqData.length; r++) {
      const row = reqData[r];
      const uuid = (row[uuidIdx] || '').toString().trim();
      if (!uuid) continue;

      const infDateVal = row[informDateIdx];
      const dObj = infDateVal ? parseDateString(infDateVal) : null;
      const inTargetInform = !!(dObj && dObj.getMonth() === targetMonth && dObj.getFullYear() === targetYear);
      const reqIdVal = reqIdIdx !== -1 ? (row[reqIdIdx] || '').toString().trim() : '';
      const cleanWo = (row[woIdx] || '').toString().trim().replace(/\D/g, '');
      const eqCodeVal = (row[eqCodeIdx] || '').toString().trim();

      if (!inTargetInform) {
        const recVal = recDateIdx !== -1 ? row[recDateIdx] : '';
        if (recVal) {
          const rdObj = parseDateString(recVal);
          if (rdObj && rdObj.getMonth() === targetMonth && rdObj.getFullYear() === targetYear) {
            receivedInMonthButInformedOtherMonth.push({
              requestId: reqIdVal,
              workOrderNo: cleanWo,
              equipmentCode: eqCodeVal,
              informDate: formatDateDMY(infDateVal) || String(infDateVal || ''),
              receivedDate: formatDateDMY(recVal) || String(recVal || '')
            });
          }
        }
        continue;
      }

      const rawRecBy = recByIdx !== -1 ? (row[recByIdx] || '').toString().trim() : '';
      const resolvedId = resolveOpenedByEmployeeId_(rawRecBy, nameToIdMap);
      if (!rawRecBy) {
        blankReceivedByCount++;
      } else if (!resolvedId) {
        unmappedSet[rawRecBy] = true;
      }

      const itemObj = {
        uuid: uuid,
        requestId: reqIdVal,
        priority: priorityIdx !== -1 ? (row[priorityIdx] || '').toString().trim() : '',
        equipmentCode: eqCodeVal,
        damageAppearance: (row[damageIdx] || '').toString().trim(),
        workOrderNo: cleanWo,
        status: (row[statusIdx] || '').toString().trim(),
        receivedDate: recDateIdx !== -1 ? row[recDateIdx] : '',
        receivedBy: rawRecBy,
        resolvedOpenedBy: resolvedId,
        informDate: infDateVal,
        completeDate: compDateIdx !== -1 ? row[compDateIdx] : '',
        actionBy1: a1Idx !== -1 ? (row[a1Idx] || '').toString().trim() : '',
        actionBy2: a2Idx !== -1 ? (row[a2Idx] || '').toString().trim() : '',
        actionBy3: a3Idx !== -1 ? (row[a3Idx] || '').toString().trim() : '',
        woSheetStatus: woSheetStatusIdx !== -1 ? (row[woSheetStatusIdx] || '').toString().trim().toUpperCase() : '',
        woClosedDate: woClosedDateIdx !== -1 ? row[woClosedDateIdx] : '',
        woScanDoc: woScanDocIdx !== -1 ? (row[woScanDocIdx] || '').toString().trim().toUpperCase() : ''
      };
      matchedByInformDate.push(itemObj);
      reqByUuid[uuid] = itemObj;
      if (cleanWo && !reqByWo[cleanWo]) reqByWo[cleanWo] = itemObj;
    }

    const woSS = SpreadsheetApp.openById(WO_SPREADSHEET_ID);
    const woSheet = woSS.getSheetByName(targetTabName);
    if (!woSheet) {
      return {
        success: true,
        mode: opMode,
        tabName: targetTabName,
        tabExists: false,
        requestsMatchedCount: matchedByInformDate.length,
        blankReceivedByCount: blankReceivedByCount,
        unmappedReceivedBySamples: Object.keys(unmappedSet).slice(0, 30),
        receivedInMonthButInformedOtherMonthCount: receivedInMonthButInformedOtherMonth.length,
        receivedInMonthButInformedOtherMonthSamples: receivedInMonthButInformedOtherMonth.slice(0, 15)
      };
    }

    const headerRow = findWoHeaderRow(woSheet);
    const lastRow = woSheet.getLastRow();
    const woUuids = {};
    const woNumbers = {};
    let woRowCount = 0;
    let woPrintedCount = 0;
    let woBlankOpenedByCount = 0;
    let woHasOpenedByCount = 0;
    let lastPopulatedRow = headerRow;
    const resolvableRows = [];

    if (lastRow > headerRow) {
      const numRows = lastRow - headerRow;
      const rows = woSheet.getRange(headerRow + 1, 1, numRows, 13).getValues();
      const notes = woSheet.getRange(headerRow + 1, 1, numRows, 1).getNotes();
      for (let i = 0; i < numRows; i++) {
        const r = rows[i];
        const hasContent = (r[0] !== '' && r[0] !== null) ||
                           (r[1] !== '' && r[1] !== null) ||
                           (r[3] !== '' && r[3] !== null);
        if (!hasContent) continue;

        const sheetRowNum = headerRow + 1 + i;
        lastPopulatedRow = sheetRowNum;
        woRowCount++;

        const printSt = (r[6] || '').toString().trim();
        if (printSt.toLowerCase() === 'printed') woPrintedCount++;

        const curOpenedBy = (r[7] || '').toString().trim().toUpperCase();
        const isCurValidTl = /^TL\d{5,7}$/.test(curOpenedBy);
        if (curOpenedBy) woHasOpenedByCount++;
        else woBlankOpenedByCount++;

        const noteStr = (notes[i] && notes[i][0]) ? notes[i][0].toString().trim() : '';
        const mNote = noteStr.match(/UUID:([^\s\n]+)/);
        const rowUuid = mNote && mNote[1] ? mNote[1].trim() : '';
        const rowWo = (r[3] || '').toString().trim().replace(/\D/g, '');
        if (rowUuid) woUuids[rowUuid] = true;
        if (rowWo) woNumbers[rowWo] = true;

        const matchedReq = (rowUuid && reqByUuid[rowUuid]) || (rowWo && reqByWo[rowWo]) || null;
        if (!isCurValidTl && matchedReq && matchedReq.resolvedOpenedBy) {
          resolvableRows.push({
            rowNum: sheetRowNum,
            resolvedId: matchedReq.resolvedOpenedBy,
            requestId: matchedReq.requestId,
            workOrderNo: rowWo || matchedReq.workOrderNo,
            receivedByRaw: matchedReq.receivedBy
          });
        }
      }
    }

    const missingItems = [];
    for (let i = 0; i < matchedByInformDate.length; i++) {
      const it = matchedByInformDate[i];
      const hasByUuid = !!woUuids[it.uuid];
      const hasByWo = !!(it.workOrderNo && woNumbers[it.workOrderNo]);
      if (!hasByUuid && !hasByWo) {
        missingItems.push(it);
      }
    }

    let openedByRestored = 0;
    let missingAppended = 0;

    if (opMode === 'repair_inplace') {
      for (let i = 0; i < resolvableRows.length; i++) {
        woSheet.getRange(resolvableRows[i].rowNum, 8).setValue(resolvableRows[i].resolvedId);
        openedByRestored++;
      }

      if (missingItems.length > 0) {
        const appendRows = [];
        const appendNotes = [];
        for (let i = 0; i < missingItems.length; i++) {
          const item = missingItems[i];
          let woStatus = 'OPEN';
          let closeDateStr = '';
          if (item.status === 'เสร็จสิ้น' || item.status === 'เสร็จสิ้น (Return to Service)' || item.woSheetStatus === 'CLOSED') {
            woStatus = 'CLOSED';
            const cdVal = item.completeDate || item.woClosedDate;
            if (cdVal) {
              const cd = parseDateString(cdVal);
              if (cd) closeDateStr = (cd.getMonth() + 1) + '/' + cd.getDate() + '/' + cd.getFullYear();
            }
          } else if (item.status === 'รอตรวจสอบ' || item.status === 'รอ Supervisor ตรวจสอบ' || item.status === 'รอ Manager อนุมัติ' || item.status === 'รอผู้รับอุปกรณ์ลงนาม' || item.status === 'COMPLETE') {
            woStatus = 'COMPLETE';
            if (item.completeDate) {
              const cd = parseDateString(item.completeDate);
              if (cd) closeDateStr = (cd.getMonth() + 1) + '/' + cd.getDate() + '/' + cd.getFullYear();
            }
          }

          let openDateStr = '';
          if (item.receivedDate) {
            const rd = parseDateString(item.receivedDate);
            if (rd) openDateStr = (rd.getMonth() + 1) + '/' + rd.getDate() + '/' + rd.getFullYear();
          } else if (item.informDate) {
            const id = parseDateString(item.informDate);
            if (id) openDateStr = (id.getMonth() + 1) + '/' + id.getDate() + '/' + id.getFullYear();
          }

          const scanDoc = (item.woScanDoc === 'YES' || item.woScanDoc === 'NO')
            ? item.woScanDoc
            : ((item.workOrderNo || woStatus === 'CLOSED') ? 'NO' : '');
          const isItemPm = (item.priority === 'PM' || (item.requestId && item.requestId.toString().startsWith('PM')) || (item.damageAppearance && item.damageAppearance.toString().startsWith('PM')));

          appendRows.push([
            toSheetPlainTextValue(item.equipmentCode),
            toSheetPlainTextValue(item.damageAppearance),
            isItemPm ? 'PM' : 'CM',
            item.workOrderNo,
            woStatus,
            scanDoc,
            'Not Print',
            item.resolvedOpenedBy || '',
            openDateStr,
            closeDateStr,
            item.actionBy1,
            item.actionBy2,
            item.actionBy3
          ]);
          appendNotes.push(['UUID:' + item.uuid]);
        }

        const startRow = lastPopulatedRow + 1;
        const neededMaxRows = startRow + appendRows.length + 10;
        if (woSheet.getMaxRows() < neededMaxRows) {
          woSheet.insertRowsAfter(woSheet.getMaxRows(), neededMaxRows - woSheet.getMaxRows());
        }
        safeSetSingleColumnFormat_(woSheet, startRow, appendRows.length, 1, 'General');
        safeSetSingleColumnFormat_(woSheet, startRow, appendRows.length, 2, 'General');
        woSheet.getRange(startRow, 1, appendRows.length, 13).setValues(appendRows);
        woSheet.getRange(startRow, 1, appendNotes.length, 1).setNotes(appendNotes);
        SpreadsheetApp.flush();
        safeSetSingleColumnFormat_(woSheet, startRow, appendRows.length, 1, '@STRING@');
        safeSetSingleColumnFormat_(woSheet, startRow, appendRows.length, 2, '@STRING@');
        missingAppended = appendRows.length;
      }

      SpreadsheetApp.flush();
      clearDashboardCache();
    }

    return {
      success: true,
      mode: opMode,
      tabName: targetTabName,
      tabExists: true,
      headerRow: headerRow,
      requestsMatchedCount: matchedByInformDate.length,
      woRowCount: woRowCount,
      woPrintedCount: woPrintedCount,
      woHasOpenedByCount: woHasOpenedByCount,
      woBlankOpenedByCount: woBlankOpenedByCount,
      resolvableExistingRowsCount: resolvableRows.length,
      openedByRestored: openedByRestored,
      missingFromWoCount: missingItems.length,
      missingFromWoSamples: missingItems.slice(0, 15).map(function(x) {
        return { requestId: x.requestId, workOrderNo: x.workOrderNo, equipmentCode: x.equipmentCode, informDate: formatDateDMY(x.informDate) || String(x.informDate || '') };
      }),
      missingAppended: missingAppended,
      stillBlankOpenedBy: (opMode === 'repair_inplace') ? Math.max(0, woBlankOpenedByCount - openedByRestored) : woBlankOpenedByCount,
      blankReceivedByCount: blankReceivedByCount,
      unmappedReceivedBySamples: Object.keys(unmappedSet).slice(0, 30),
      receivedInMonthButInformedOtherMonthCount: receivedInMonthButInformedOtherMonth.length,
      receivedInMonthButInformedOtherMonthSamples: receivedInMonthButInformedOtherMonth.slice(0, 15),
      woRowCountAfter: woRowCount + missingAppended
    };
  } catch (err) {
    Logger.log('Error in inspectAndRepairWoMonth_: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch (eL) {}
  }
}

/**
 * repairWoMonthSheetNotes - ตรวจสอบและแก้ไข Note UUID ใน Sheet W/O ให้ตรงกับรหัสอุปกรณ์จริงใน Requests Sheet
 * แก้ไขปัญหาเมื่อมีคน copy แถวใน Google Sheet แล้วติด Note UUID เดิมของรถคันอื่นมา (เช่น TLM-PS-030 ติด UUID ของ TLM-TR-028)
 */
/**
 * ดึงวันที่ช่างปิดใบงาน (CompleteDate / TechnicianDate / PmChecklistData.completeDate) ในรูปแบบ M/D/YYYY สำหรับชีต W/O
 */
function resolveTechnicianWoCloseDateStr(rowData, fallbackDate) {
  if (rowData) {
    let rawDate = rowData[25] || rowData[28] || '';
    if (!rawDate) {
      const jsonStr = rowData[52] || rowData[20] || '';
      if (jsonStr && typeof jsonStr === 'string' && jsonStr.trim().indexOf('{') === 0) {
        try {
          const parsed = JSON.parse(jsonStr);
          rawDate = parsed.completeDate || parsed.completedAt || '';
        } catch (e) {}
      }
    }
    if (rawDate) {
      const d = parseDateString(rawDate);
      if (d) {
        return (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear();
      }
    }
  }
  if (fallbackDate instanceof Date && !isNaN(fallbackDate.getTime())) {
    return (fallbackDate.getMonth() + 1) + '/' + fallbackDate.getDate() + '/' + fallbackDate.getFullYear();
  }
  return '';
}

function repairWoMonthSheetNotes(dateObj) {
  try {
    const targetDate = dateObj || new Date();
    const sheet = getOrCreateWoMonthSheet(targetDate);
    if (!sheet) return { success: false, message: 'ไม่พบชีต W/O ประจำเดือน' };

    const headerRow = findWoHeaderRow(sheet);
    const lastRow = sheet.getLastRow();
    const numRows = lastRow - headerRow;
    if (numRows <= 0) return { success: true, fixedCount: 0 };

    const woGrid = sheet.getRange(headerRow + 1, 1, numRows, 10).getValues();
    const notesRange = sheet.getRange(headerRow + 1, 1, numRows, 1);
    const notes = notesRange.getNotes();

    const reqSheet = getRequestsSheet();
    ensureRequestHeaders(reqSheet);
    const reqData = reqSheet.getDataRange().getValues();
    if (reqData.length <= 1) return { success: true, fixedCount: 0 };

    const headers = reqData[0];
    const uuidIdx = headers.indexOf('UUID');
    const eqIdx = headers.indexOf('EquipmentCode');
    const dmgIdx = headers.indexOf('DamageAppearance');
    const woIdx = headers.indexOf('WorkOrderNo');
    const woScanIdx = headers.indexOf('WoScanDoc');

    // สร้าง Map: UUID -> EqCode และ EqCode+Dmg -> UUID
    const uuidToEq = {};
    const uuidToRow = {};
    const uuidToScan = {};
    const uuidToTechCloseDate = {};
    const eqDmgToUuid = {};
    const eqToUuid = {};
    const woToUuid = {};

    for (let r = 1; r < reqData.length; r++) {
      const u = (reqData[r][uuidIdx] != null) ? reqData[r][uuidIdx].toString().trim() : '';
      const eq = (reqData[r][eqIdx] != null) ? reqData[r][eqIdx].toString().trim().toUpperCase() : '';
      const dmg = (reqData[r][dmgIdx] != null) ? reqData[r][dmgIdx].toString().trim() : '';
      const wo = (woIdx !== -1 && reqData[r][woIdx] != null) ? reqData[r][woIdx].toString().trim().replace(/\D/g, '') : '';
      const sc = (woScanIdx !== -1 && reqData[r][woScanIdx] != null) ? reqData[r][woScanIdx].toString().trim().toUpperCase() : '';
      if (u) {
        uuidToRow[u] = r + 1;
        uuidToScan[u] = sc;
        const techCloseDateStr = resolveTechnicianWoCloseDateStr(reqData[r], null);
        if (techCloseDateStr) {
          uuidToTechCloseDate[u] = techCloseDateStr;
        }
        if (eq) uuidToEq[u] = eq;
        if (eq && dmg) eqDmgToUuid[eq + '||' + dmg] = u;
        if (eq) eqToUuid[eq] = u;
        if (wo) woToUuid[wo] = u;
      }
    }

    let fixedCount = 0;
    const newNotes = [];
    const orphanCandidates = []; // แถวที่ติด UUID: ของระบบแต่ไม่มีอยู่ใน Requests และยังไม่มีเลข W/O

    for (let i = 0; i < numRows; i++) {
      const row = woGrid[i];
      const cellEq = (row[0] != null) ? row[0].toString().trim().toUpperCase() : '';
      const cellDmg = (row[1] != null) ? row[1].toString().trim() : '';
      const cellWo = (row[3] != null) ? row[3].toString().trim().replace(/\D/g, '') : '';
      const cellStatus = (row[4] != null) ? row[4].toString().trim().toUpperCase() : '';
      const cellScan = (row[5] != null) ? row[5].toString().trim().toUpperCase() : '';
      const cellCloseDate = (row[9] != null) ? row[9].toString().trim() : '';
      let currentNote = (notes[i][0] != null) ? notes[i][0].toString().trim() : '';
      let curUuid = '';
      if (currentNote.indexOf('UUID:') === 0) {
        curUuid = currentNote.substring(5).trim();
      }

      let needFix = false;
      let correctUuid = curUuid;
      const isSystemUuid = curUuid && (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(curUuid) || curUuid.indexOf('MOCK-') === 0);

      if (cellEq) {
        // ตรวจสอบว่า UUID ปัจจุบันเป็นของรถคันอื่นหรือไม่ หรือไม่มีใน Requests แล้ว
        if (curUuid && uuidToEq[curUuid] && uuidToEq[curUuid] !== cellEq) {
          // Note นี้เป็นของรถคันอื่น! (เกิดจาก Copy แถวใน Google Sheet)
          needFix = true;
          correctUuid = (cellWo && woToUuid[cellWo]) || eqDmgToUuid[cellEq + '||' + cellDmg] || eqToUuid[cellEq] || '';
        } else if (!curUuid) {
          // แถวนี้ยังไม่มี Note
          needFix = true;
          correctUuid = (cellWo && woToUuid[cellWo]) || eqDmgToUuid[cellEq + '||' + cellDmg] || eqToUuid[cellEq] || '';
        } else if (isSystemUuid && !uuidToRow[curUuid]) {
          // UUID นี้ถูกลบออกจาก Requests แล้ว — ลองเช็คก่อนว่ามีเลข W/O หรืออาการตรงกับใบอื่นหรือไม่
          const rematchUuid = (cellWo && woToUuid[cellWo]) || eqDmgToUuid[cellEq + '||' + cellDmg] || '';
          if (rematchUuid) {
            needFix = true;
            correctUuid = rematchUuid;
          } else if (!cellWo) {
            // แถวกำพร้าจากใบงานที่ถูกลบไปแล้ว และยังไม่มีการเปิดเลข W/O
            orphanCandidates.push({ rowNum: headerRow + 1 + i, uuid: curUuid });
          }
        }
      }

      if (needFix && correctUuid) {
        newNotes.push(['UUID:' + correctUuid]);
        fixedCount++;
      } else {
        newNotes.push([currentNote]);
      }

      // เติม "วันที่ปิด" (Col 10) อัตโนมัติจากวันที่ช่างปิดใบงาน หากในชีต W/O ยังว่างอยู่
      if (correctUuid && uuidToTechCloseDate[correctUuid] && !cellCloseDate && (cellStatus === 'COMPLETE' || cellStatus === 'CLOSED' || uuidToTechCloseDate[correctUuid])) {
        sheet.getRange(headerRow + 1 + i, 10).setValue(uuidToTechCloseDate[correctUuid]);
        fixedCount++;
      }

      // ซิงค์สถานะสแกนเอกสาร (Col 6: YES/NO) กลับมาที่ Requests sheet หากมีการแก้ไขในชีต W/O
      if (correctUuid && uuidToRow[correctUuid] && woScanIdx !== -1 && (cellScan === 'YES' || cellScan === 'NO')) {
        if (uuidToScan[correctUuid] !== cellScan) {
          reqSheet.getRange(uuidToRow[correctUuid], woScanIdx + 1).setValue(cellScan);
          uuidToScan[correctUuid] = cellScan;
        }
      }
    }

    if (fixedCount > 0) {
      notesRange.setNotes(newNotes);
      SpreadsheetApp.flush();
    }

    // ลบแถวกำพร้าหลังจาก notesRange.setNotes() เพื่อไม่ให้ตำแหน่งแถวเลื่อน และ re-check UUID ใน Requests อีกครั้งกัน race condition
    let orphanDeletedCount = 0;
    if (orphanCandidates.length > 0) {
      const freshLastRow = reqSheet.getLastRow();
      const freshUuidSet = {};
      if (freshLastRow > 1) {
        const freshUuids = reqSheet.getRange(2, uuidIdx + 1, freshLastRow - 1, 1).getValues();
        for (let f = 0; f < freshUuids.length; f++) {
          const fu = (freshUuids[f][0] != null) ? freshUuids[f][0].toString().trim() : '';
          if (fu) freshUuidSet[fu] = true;
        }
      }
      const rowsToDel = [];
      for (let o = 0; o < orphanCandidates.length; o++) {
        if (!freshUuidSet[orphanCandidates[o].uuid]) {
          rowsToDel.push(orphanCandidates[o].rowNum);
        }
      }
      rowsToDel.sort(function(a, b) { return b - a; });
      for (let d = 0; d < rowsToDel.length; d++) {
        sheet.deleteRow(rowsToDel[d]);
        orphanDeletedCount++;
      }
      if (orphanDeletedCount > 0) {
        SpreadsheetApp.flush();
      }
    }

    return { success: true, fixedCount: fixedCount, orphanDeletedCount: orphanDeletedCount };
  } catch (err) {
    Logger.log('Error in repairWoMonthSheetNotes: ' + err.message);
    return { success: false, error: err.message };
  }
}

/**
 * protectWoSheetTabs - ตั้งค่าป้องกันชีต (Protect Sheets) ในไฟล์ W/O เพื่อแจ้งเตือนและป้องกันการเผลอลบ
 */
function protectWoSheetTabs() {
  try {
    const ss = SpreadsheetApp.openById(WO_SPREADSHEET_ID);
    const sheets = ss.getSheets();
    let count = 0;

    sheets.forEach(function(sh) {
      const name = sh.getName();
      if (name.toLowerCase().includes('template') || name.startsWith('หน้าเก็บข้อมูล')) {
        let protections = sh.getProtections(SpreadsheetApp.ProtectionType.SHEET);
        let protection = (protections && protections.length > 0) ? protections[0] : null;
        if (!protection) {
          protection = sh.protect().setDescription('ระบบป้องกันแผ่นงาน: ' + name);
        }
        protection.setWarningOnly(true);
        count++;
      }
    });

    return { success: true, message: 'ตั้งค่าการป้องกันแจ้งเตือนสำหรับ ' + count + ' แผ่นงานเรียบร้อยแล้ว' };
  } catch(e) {
    Logger.log('Error in protectWoSheetTabs: ' + e.message);
    return { success: false, message: e.message };
  }
}

/**
 * findWoHeaderRow - ค้นหาแถวหัวตาราง (หาคำว่า "EQ NO.")
 */
function findWoHeaderRow(sheet) {
  try {
    const maxSearch = Math.min(sheet.getLastRow(), 350);
    if (maxSearch <= 0) return 2;
    const values = sheet.getRange(1, 1, maxSearch, 2).getValues();
    for (let r = 0; r < values.length; r++) {
      const val = (values[r][0] || '').toString().trim().toUpperCase();
      if (val === 'EQ NO.' || val === 'EQ NO' || val === 'EQ.NO') {
        return r + 1; // 1-based row
      }
    }
  } catch (e) {
    Logger.log('Error in findWoHeaderRow: ' + e.message);
  }
  return 2;
}

/**
 * findWoNextEmptyRow - หาแถวว่างแถวถัดไปใต้หัวตาราง
 */
function findWoNextEmptyRow(sheet, headerRow) {
  try {
    const lastRow = Math.max(sheet.getLastRow(), headerRow + 1);
    const numRows = lastRow - headerRow;
    if (numRows > 0) {
      const colA = sheet.getRange(headerRow + 1, 1, numRows, 1).getValues();
      for (let i = 0; i < colA.length; i++) {
        if (!colA[i][0] || colA[i][0].toString().trim() === '') {
          return headerRow + 1 + i;
        }
      }
    }
    return lastRow + 1;
  } catch (e) {
    return sheet.getLastRow() + 1;
  }
}

/**
 * findWoRowByUUID - หาแถวใน Sheet W/O จาก Note UUID หรือ fallback
 * รองรับการจับคู่จาก Note UUID, เลข W/O, หรือ รหัสอุปกรณ์ + อาการเสีย (ค้นหาจากล่างขึ้นบน)
 */
function findWoRowByUUID(sheet, headerRow, uuid, optWoNo, optEqNo, optDamage) {
  try {
    const lastRow = Math.max(sheet.getLastRow(), headerRow + 1);
    const numRows = lastRow - headerRow;
    if (numRows <= 0) return null;

    // อ่านคอลัมน์ A–D (EQ NO., อาการ, Priority, W/O) และ Note ใน Col A รวดเดียว ลดรอบเรียก Google Sheets API
    const grid = sheet.getRange(headerRow + 1, 1, numRows, 4).getValues();
    const notes = (uuid || optEqNo) ? sheet.getRange(headerRow + 1, 1, numRows, 1).getNotes() : null;
    const cleanUuid = (uuid != null) ? uuid.toString().trim() : '';
    const searchNote = cleanUuid ? ('UUID:' + cleanUuid) : '';
    const searchEq = (optEqNo != null) ? optEqNo.toString().trim().toUpperCase() : '';

    // 1. ค้นหาจาก Note ใน Column A
    if (searchNote && notes) {
      for (let i = numRows - 1; i >= 0; i--) {
        if (notes[i][0] && notes[i][0].indexOf(searchNote) !== -1) {
          // ตรวจสอบว่ารหัสอุปกรณ์ตรงกันหรือไม่ (ป้องกันกรณี User copy แถวใน Google Sheet แล้วติด Note UUID เดิมมา)
          if (searchEq) {
            const rowEq = (grid[i][0] || '').toString().trim().toUpperCase();
            if (rowEq && rowEq !== searchEq) {
              continue;
            }
          }
          return headerRow + 1 + i;
        }
      }
    }

    // 2. Fallback: หาจาก W/O No. ใน Column D (ค้นหาจากล่างขึ้นบน)
    if (optWoNo && optWoNo.toString().trim()) {
      const searchWo = optWoNo.toString().trim().replace(/\D/g, '');
      if (searchWo) {
        for (let i = numRows - 1; i >= 0; i--) {
          const cellWo = (grid[i][3] || '').toString().trim().replace(/\D/g, '');
          if (cellWo === searchWo) {
            if (searchNote) sheet.getRange(headerRow + 1 + i, 1).setNote(searchNote);
            return headerRow + 1 + i;
          }
        }
      }
    }

    // 3. Fallback: หาจาก EQ NO. (Column A) + อาการเสีย (Column B) (ค้นหาจากล่างขึ้นบนเพื่อจับแถวล่าสุด)
    if (searchEq) {
      const searchDmg = optDamage ? optDamage.toString().trim() : '';

      // 3.1 ลองหารหัสอุปกรณ์และอาการเสียที่ตรงกัน (ล่างขึ้นบน)
      if (searchDmg) {
        for (let i = numRows - 1; i >= 0; i--) {
          const rowEq = (grid[i][0] || '').toString().trim().toUpperCase();
          const rowDmg = (grid[i][1] || '').toString().trim();
          if (rowEq === searchEq && rowDmg === searchDmg) {
            if (searchNote) sheet.getRange(headerRow + 1 + i, 1).setNote(searchNote);
            return headerRow + 1 + i;
          }
        }
      }

      // 3.2 ถอยหลังจากล่างขึ้นบน หารหัสอุปกรณ์ที่ตรงกันและยังไม่มี Note (หรือกรณี Note หลุด)
      for (let i = numRows - 1; i >= 0; i--) {
        const rowEq = (grid[i][0] || '').toString().trim().toUpperCase();
        if (rowEq === searchEq && (!notes || !notes[i][0] || notes[i][0] === '')) {
          if (searchNote) sheet.getRange(headerRow + 1 + i, 1).setNote(searchNote);
          return headerRow + 1 + i;
        }
      }
    }
  } catch (e) {
    Logger.log('Error in findWoRowByUUID: ' + e.message);
  }
  return null;
}

/**
 * syncToWoSheetOnCreate - บันทึกข้อมูลลง Sheet บันทึกการเปิด W/O เมื่อผู้ใช้แจ้งซ่อม
 */
function syncToWoSheetOnCreate(uuid, data) {
  try {
    const dateObj = parseDateString(data.informDate);
    const sheet = getOrCreateWoMonthSheet(dateObj);
    if (!sheet) return;

    const headerRow = findWoHeaderRow(sheet);
    const cleanUuid = (uuid != null) ? uuid.toString().trim() : '';
    const cleanWo = (data.workOrderNo || '').toString().trim().replace(/\D/g, '');
    const cleanEq = (data.equipmentCode || '').toString().trim().toUpperCase();

    // ป้องกันการเขียนเบิ้ล (เช่น ใบแรกของเดือนใหม่ที่ getOrCreateWoMonthSheet เพิ่ง rebuild มาให้แล้ว)
    const lastRow = sheet.getLastRow();
    if (lastRow > headerRow) {
      const numRows = lastRow - headerRow;
      const grid = sheet.getRange(headerRow + 1, 1, numRows, 4).getValues();
      const notes = sheet.getRange(headerRow + 1, 1, numRows, 1).getNotes();
      let existingRow = -1;
      for (let i = 0; i < numRows; i++) {
        const rowEq = (grid[i][0] || '').toString().trim().toUpperCase();
        const cellWo = (grid[i][3] != null ? grid[i][3].toString().trim().replace(/\D/g, '') : '');
        const noteStr = (notes[i] && notes[i][0]) ? notes[i][0].toString() : '';

        if (cleanUuid && noteStr.indexOf('UUID:' + cleanUuid) !== -1 && (!cleanEq || !rowEq || rowEq === cleanEq)) {
          existingRow = headerRow + 1 + i;
          break;
        }
        if (cleanWo && cleanEq && rowEq === cleanEq && cellWo === cleanWo) {
          existingRow = headerRow + 1 + i;
          break;
        }
      }
      if (existingRow > 0) {
        if (cleanUuid) {
          const existingNote = notes[existingRow - headerRow - 1] && notes[existingRow - headerRow - 1][0]
            ? notes[existingRow - headerRow - 1][0].toString().trim()
            : '';
          if (!existingNote) {
            sheet.getRange(existingRow, 1).setNote('UUID:' + cleanUuid);
          }
        }
        return;
      }
    }

    const targetRow = findWoNextEmptyRow(sheet, headerRow);

    // Columns:
    // A (1): EQ NO.
    // B (2): อาการ
    // C (3): Priority -> "CM"
    // D (4): W/O
    // E (5): สถานะ W/O -> "OPEN"
    // F (6): สแกนเอกสาร -> ว่างไว้ให้ admin กรอก
    // G (7): สถานะปริ้นท์ -> "Not Print"
    setPlainTextCell(sheet, targetRow, 1, data.equipmentCode || '');
    setPlainTextCell(sheet, targetRow, 2, data.damageAppearance || '');
    const isPm = (data.priority === 'PM' || (data.requestId && data.requestId.toString().startsWith('PM')) || data.isPm);
    sheet.getRange(targetRow, 3).setValue(isPm ? 'PM' : 'CM');
    sheet.getRange(targetRow, 4).setValue(cleanWo);
    sheet.getRange(targetRow, 5).setValue('OPEN');
    if (cleanWo) {
      sheet.getRange(targetRow, 6).setValue('NO');
    }
    sheet.getRange(targetRow, 7).setValue('Not Print');
    if (data.openedBy && data.openedBy.toString().trim().toUpperCase().startsWith('TL')) {
      sheet.getRange(targetRow, 8).setValue(data.openedBy.toString().trim().toUpperCase());
    }
    if (data.openedBy || cleanWo || isPm) {
      const openD = parseDateString(data.receivedDate || data.informDate);
      if (openD) {
        sheet.getRange(targetRow, 9).setValue((openD.getMonth() + 1) + '/' + openD.getDate() + '/' + openD.getFullYear());
      }
    }

    // บันทึก Note ซ่อน UUID ไว้อ้างอิง
    sheet.getRange(targetRow, 1).setNote('UUID:' + uuid);
  } catch (e) {
    Logger.log('Error in syncToWoSheetOnCreate: ' + e.message);
  }
}

/**
 * syncToWoSheetOnUpdate - อัปเดตข้อมูลใน Sheet บันทึกการเปิด W/O
 * @param {string} uuid - UUID ของใบแจ้งซ่อม
 * @param {Object} data - ข้อมูลใบแจ้งซ่อม
 * @param {string} currentAdminId - รหัสพนักงาน Admin (ถ้ามี)
 * @param {string} role - บทบาทของผู้ที่ทำการบันทึก ('admin' หรือ อื่นๆ)
 * @param {Object} [oldMeta] - { oldEquipmentCode, oldInformDate } ก่อนแก้ไข เพื่ออัปเดตแถวเดิมแทนการสร้างซ้ำ
 */
function syncToWoSheetOnUpdate(uuid, data, currentAdminId, role, oldMeta) {
  try {
    const dateObj = parseDateString(data.informDate || (oldMeta && oldMeta.oldInformDate));
    const newTabName = getWoSheetTabName(dateObj);

    // หากมีการแก้ไข InformDate ข้ามเดือน ให้ลบแถวในแท็บเดือนเดิมก่อนเพื่อไม่ให้เกิดแถวค้าง
    if (oldMeta && oldMeta.oldInformDate) {
      const oldDateObj = parseDateString(oldMeta.oldInformDate);
      const oldTabName = getWoSheetTabName(oldDateObj);
      if (oldTabName && oldTabName !== newTabName) {
        deleteFromWoSheet(uuid, oldMeta.oldInformDate, data.workOrderNo, oldMeta.oldEquipmentCode || data.equipmentCode);
      }
    }

    const sheet = getOrCreateWoMonthSheet(dateObj);
    if (!sheet) return;

    const headerRow = findWoHeaderRow(sheet);
    const searchEq = (oldMeta && oldMeta.oldEquipmentCode) ? oldMeta.oldEquipmentCode : data.equipmentCode;
    let targetRow = findWoRowByUUID(sheet, headerRow, uuid, data.workOrderNo, searchEq, data.damageAppearance);
    if (!targetRow && searchEq !== data.equipmentCode) {
      targetRow = findWoRowByUUID(sheet, headerRow, uuid, data.workOrderNo, data.equipmentCode, data.damageAppearance);
    }

    if (!targetRow) {
      targetRow = findWoNextEmptyRow(sheet, headerRow);
      sheet.getRange(targetRow, 1).setNote('UUID:' + uuid);
      sheet.getRange(targetRow, 5).setValue('OPEN');
      sheet.getRange(targetRow, 7).setValue('Not Print');
    }

    if (data.equipmentCode) setPlainTextCell(sheet, targetRow, 1, data.equipmentCode);
    if (data.damageAppearance) setPlainTextCell(sheet, targetRow, 2, data.damageAppearance);
    const isPm = (data.priority === 'PM' || (data.requestId && data.requestId.toString().startsWith('PM')) || data.isPm);
    sheet.getRange(targetRow, 3).setValue(isPm ? 'PM' : 'CM');

    const isAdmin = (role === 'admin');
    const cleanWo = (data.workOrderNo != null) ? data.workOrderNo.toString().trim().replace(/\D/g, '') : '';

    if (isAdmin || cleanWo) {
      // 1. W/O (Col D = 4)
      if (cleanWo) {
        sheet.getRange(targetRow, 4).setValue(cleanWo);
        const curScanVal = (sheet.getRange(targetRow, 6).getValue() || '').toString().trim().toUpperCase();
        if (curScanVal !== 'YES') {
          sheet.getRange(targetRow, 6).setValue('NO'); // สแกนเอกสาร (Col F = 6)
        }
      } else if (isAdmin) {
        sheet.getRange(targetRow, 4).setValue('');
      }

      // 2. สถานะ W/O (Col E = 5)
      if (data.status === 'เสร็จสิ้น' || data.status === 'เสร็จสิ้น (Return to Service)') {
        sheet.getRange(targetRow, 5).setValue('CLOSED');
        const curCloseVal = sheet.getRange(targetRow, 10).getValue();
        const techCloseCd = data.completeDate ? parseDateString(data.completeDate) : null;
        if (techCloseCd) {
          sheet.getRange(targetRow, 10).setValue((techCloseCd.getMonth() + 1) + '/' + techCloseCd.getDate() + '/' + techCloseCd.getFullYear());
        } else if (!curCloseVal || curCloseVal.toString().trim() === '') {
          const now = new Date();
          const closeDateStr = (now.getMonth() + 1) + '/' + now.getDate() + '/' + now.getFullYear();
          sheet.getRange(targetRow, 10).setValue(closeDateStr); // วันที่ปิด (Col J = 10)
        }
      } else if (data.status === 'รอตรวจสอบ' || data.status === 'รอ Supervisor ตรวจสอบ' || data.status === 'รอ Manager อนุมัติ' || data.status === 'รอผู้รับอุปกรณ์ลงนาม' || data.status === 'COMPLETE') {
        sheet.getRange(targetRow, 5).setValue('COMPLETE');
        if (data.completeDate) {
          const curCloseVal = sheet.getRange(targetRow, 10).getValue();
          if (!curCloseVal || curCloseVal.toString().trim() === '') {
            const techCloseCd = parseDateString(data.completeDate);
            if (techCloseCd) {
              sheet.getRange(targetRow, 10).setValue((techCloseCd.getMonth() + 1) + '/' + techCloseCd.getDate() + '/' + techCloseCd.getFullYear());
            }
          }
        }
      } else if (data.status) {
        sheet.getRange(targetRow, 5).setValue('OPEN');
      }

      // 3. วันที่เปิดใบงาน (Col I = 9) - วันที่รับแจ้ง หรือวันที่ Admin เข้ามาเปิดงาน
      if (data.receivedDate && data.receivedDate.toString().trim()) {
        const recDate = parseDateString(data.receivedDate);
        const openDateStr = (recDate.getMonth() + 1) + '/' + recDate.getDate() + '/' + recDate.getFullYear();
        sheet.getRange(targetRow, 9).setValue(openDateStr);
      } else if (data.workOrderNo && data.workOrderNo.toString().trim()) {
        const now = new Date();
        const openDateStr = (now.getMonth() + 1) + '/' + now.getDate() + '/' + now.getFullYear();
        sheet.getRange(targetRow, 9).setValue(openDateStr);
      }

      // 4. คนเปิดใบงาน (Col H = 8) - อัปเดตเป็นรหัส Admin ผู้เปิดใบงานทันที เช่น TL260006, TL186205
      if (currentAdminId && currentAdminId.toString().trim().toUpperCase().startsWith('TL')) {
        sheet.getRange(targetRow, 8).setValue(currentAdminId.toString().trim().toUpperCase());
      }
    } else {
      // สำหรับ User ทั่วไป (Requester) ที่มาแก้ไขใบงานตัวเอง:
      // ห้ามแตะต้องช่อง คนเปิดใบงาน (Col H), วันที่เปิด (Col I), หรือ W/O (Col D)
      // และหาก Col D (W/O) ยังว่างอยู่ ให้ตรวจสอบว่า Col H มีค่าหลุดค้างไว้หรือไม่ ถ้ามีให้ล้างออกทันที
      const currentWo = sheet.getRange(targetRow, 4).getValue();
      if (!currentWo || currentWo.toString().trim() === '') {
        const currentH = sheet.getRange(targetRow, 8).getValue();
        if (currentH && currentH.toString().trim()) {
          sheet.getRange(targetRow, 8).setValue(''); // ล้างรหัส user ออกจากช่องคนเปิดใบงาน รอ Admin
        }
      }
    }
  } catch (e) {
    Logger.log('Error in syncToWoSheetOnUpdate: ' + e.message);
  }
}

/**
 * cleanupInvalidWoSheetRequesters - ล้างรหัส user ที่อาจหลุดไปอยู่ในช่อง "คนเปิดใบงาน" (Col H) ขณะที่ยังไม่มี W/O
 */
function cleanupInvalidWoSheetRequesters() {
  try {
    const now = new Date();
    const sheet = getOrCreateWoMonthSheet(now);
    if (!sheet) return;

    const headerRow = findWoHeaderRow(sheet);
    const lastRow = sheet.getLastRow();
    if (lastRow <= headerRow) return;

    const numRows = lastRow - headerRow;
    const values = sheet.getRange(headerRow + 1, 1, numRows, 8).getValues();

    for (let i = 0; i < values.length; i++) {
      const wo = (values[i][3] || '').toString().trim(); // Col D = 4
      const openedBy = (values[i][7] || '').toString().trim(); // Col H = 8

      // หากยังไม่มีเลข W/O แต่มีคนเปิดใบงานเป็น TL130150 หรือผู้แจ้งซ่อม ให้เคลียร์ Col H ออก
      if (!wo && openedBy === 'TL130150') {
        sheet.getRange(headerRow + 1 + i, 8).setValue('');
      }
    }
  } catch(e) {
    Logger.log('Error in cleanupInvalidWoSheetRequesters: ' + e.message);
  }
}

/**
 * markWoSheetPrinted - อัปเดตสถานะปริ้นท์ใน Sheet เป็น "Printed" เมื่อกดพิมพ์
 */
function markWoSheetPrinted(uuid) {
  try {
    if (!uuid) return { success: false };
    const req = getRequestByUUID(uuid);
    if (!req) return { success: false };

    const dateObj = parseDateString(req.InformDate);
    const sheet = getOrCreateWoMonthSheet(dateObj);
    if (!sheet) return { success: false };

    const headerRow = findWoHeaderRow(sheet);
    const targetRow = findWoRowByUUID(sheet, headerRow, uuid, req.WorkOrderNo, req.EquipmentCode);
    if (targetRow) {
      sheet.getRange(targetRow, 7).setValue('Printed'); // Col G (7)
      return { success: true };
    }
    return { success: false };
  } catch (e) {
    Logger.log('Error in markWoSheetPrinted: ' + e.message);
    return { success: false, error: e.message };
  }
}

function markRequestPrinted(uuid) {
  return markWoSheetPrinted(uuid);
}

// ============================================================
// === TECHNICIAN REPAIR & SPARE PARTS MANAGEMENT ===
// ============================================================

const REQUEST_HEADERS = [
  'UUID', 'RequestID', 'InformDate', 'InformTime', 'EquipmentName',
  'EquipmentCode', 'HrKm', 'DueDate', 'DamageAppearance', 'RequesterName',
  'RequesterID', 'ApproverName', 'ApproverTel', 'Status', 'ReceivedDate',
  'ReceivedTime', 'ReceivedBy', 'WorkOrderNo', 'Timestamp', 'LastModified',
  'MaintenanceDetails', 'ActionBy1', 'ActionBy2', 'ActionBy3',
  'ActualRepairTime', 'CompleteDate', 'CompleteTime',
  'TechnicianName', 'TechnicianDate', 'TechnicianTime',
  'EstimateDate', 'EstimateTime',
  'SupervisorName', 'SupervisorId', 'SupervisorDate', 'SupervisorTime', 'SupervisorNotes',
  'ManagerName', 'ManagerId', 'ManagerDate', 'ManagerTime', 'ManagerNotes',
  'AcceptedByName', 'AcceptedById', 'AcceptedDate', 'AcceptedTime',
  'ReworkReason',
  'WoSheetStatus', 'WoClosedDate',
  'Priority', 'PmCheckLevel', 'PmTaskCardTemplate', 'PmChecklistData',
  'WoScanDoc', 'BeforePhotoIds', 'AfterPhotoIds',
  'AssignedTechIds', 'AssignedTechNames', 'AssignedBy', 'AssignedAt'
];

/**
 * ensureRequestHeaders - ตรวจสอบและสร้างหัวตารางเพิ่มเติมใน Requests sheet
 */
function ensureRequestHeaders(sheet) {
  try {
    if (!sheet) return;
    const maxCol = sheet.getMaxColumns();
    if (maxCol < REQUEST_HEADERS.length) {
      sheet.insertColumnsAfter(maxCol, REQUEST_HEADERS.length - maxCol);
    }
    const lastCol = sheet.getLastColumn();
    if (lastCol < REQUEST_HEADERS.length) {
      sheet.getRange(1, 1, 1, REQUEST_HEADERS.length).setValues([REQUEST_HEADERS]);
    } else {
      const currentHeaders = sheet.getRange(1, 1, 1, REQUEST_HEADERS.length).getValues()[0];
      let needUpdate = false;
      for (let i = 0; i < REQUEST_HEADERS.length; i++) {
        if (currentHeaders[i] !== REQUEST_HEADERS[i]) {
          currentHeaders[i] = REQUEST_HEADERS[i];
          needUpdate = true;
        }
      }
      if (needUpdate) {
        sheet.getRange(1, 1, 1, REQUEST_HEADERS.length).setValues([currentHeaders]);
      }
    }
  } catch(e) {
    Logger.log('Error in ensureRequestHeaders: ' + e.message);
  }
}

const SPARE_PARTS_HEADERS = [
  'UUID', 'RequestID', 'WorkOrderNo', 'ItemNo', 'SparePartName',
  'PartNo', 'TypeModel', 'Qty', 'Price', 'RecordedBy', 'Timestamp'
];

/**
 * getOrCreateSparePartsSheet - ค้นหาหรือสร้าง Sheet "SpareParts" สำหรับเก็บชิ้นส่วนอะไหล่ที่เปลี่ยน
 */
function getOrCreateSparePartsSheet() {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName('SpareParts');
  if (!sheet) {
    sheet = ss.insertSheet('SpareParts');
    sheet.getRange(1, 1, 1, SPARE_PARTS_HEADERS.length).setValues([SPARE_PARTS_HEADERS]);
    sheet.getRange(1, 1, 1, SPARE_PARTS_HEADERS.length).setFontWeight('bold').setBackground('#E31837').setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
  // ตั้งค่าคอลัมน์ Part No. (คอลัมน์ F / 6) ให้เป็น Plain Text เสมอ เพื่อรักษาเลข 0 นำหน้า
  try {
    sheet.getRange('F:F').setNumberFormat('@STRING@');
  } catch(e) {}
  return sheet;
}

/**
 * saveSpareParts - บันทึกรายการอะไหล่ลง Sheet SpareParts
 */
function saveSpareParts(uuid, requestId, workOrderNo, sparePartsList, recordedBy) {
  try {
    const sheet = getOrCreateSparePartsSheet();
    const data = sheet.getDataRange().getValues();

    // ลบรายการเดิมของ UUID นี้ออกก่อน (ถ้ามี)
    for (let r = data.length - 1; r >= 1; r--) {
      if (data[r][0] && data[r][0].toString().trim() === uuid.toString().trim()) {
        sheet.deleteRow(r + 1);
      }
    }

    if (!sparePartsList || !Array.isArray(sparePartsList) || sparePartsList.length === 0) {
      SpreadsheetApp.flush();
      return;
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');

    let itemNo = 1;
    sparePartsList.forEach(function(p) {
      const partName = (p.sparePartName || '').toString().trim();
      const partNo = (p.partNo != null ? p.partNo : '').toString().trim();
      const typeModel = (p.typeModel || '').toString().trim();
      const qty = (p.qty || '').toString().trim();
      const price = (p.price || '').toString().trim();

      // บันทึกเฉพาะแถวที่มีข้อมูล
      if (partName || partNo || typeModel || qty || price) {
        sheet.appendRow([
          uuid,
          toSheetPlainTextValue(requestId),
          toSheetPlainTextValue(workOrderNo),
          itemNo,
          toSheetPlainTextValue(partName),
          toSheetPlainTextValue(partNo),
          toSheetPlainTextValue(typeModel),
          toSheetPlainTextValue(qty),
          toSheetPlainTextValue(price),
          toSheetPlainTextValue(recordedBy || ''),
          timestamp
        ]);
        const newRow = sheet.getLastRow();
        // กำหนดฟอร์แมต Plain Text (@STRING@) เพื่อป้องกัน Sheets ตีความเป็นสูตรและรักษาเลข 0 นำหน้า
        setPlainTextCell(sheet, newRow, 5, partName);
        setPlainTextCell(sheet, newRow, 6, partNo);
        setPlainTextCell(sheet, newRow, 7, typeModel);
        itemNo++;
      }
    });
    SpreadsheetApp.flush();
  } catch(e) {
    Logger.log('Error in saveSpareParts: ' + e.message);
  }
}

/**
 * getSparePartsByUUID - ดึงรายการอะไหล่ตาม UUID
 */
function getSparePartsByUUID(uuid) {
  try {
    if (!uuid) return [];
    const sheet = getOrCreateSparePartsSheet();
    const dataRange = sheet.getDataRange();
    const data = dataRange.getValues();
    const displayData = dataRange.getDisplayValues();
    if (data.length <= 1) return [];

    const parts = [];
    for (let r = 1; r < data.length; r++) {
      if (data[r][0] && data[r][0].toString().trim() === uuid.toString().trim()) {
        // ใช้ getDisplayValues เพื่อรักษา string format (เช่น "00049") ไม่ให้กลายเป็น number
        const rawPartNo = (displayData[r] && displayData[r][5] !== '')
          ? displayData[r][5].toString()
          : (data[r][5] != null ? data[r][5].toString() : '');
        parts.push({
          sparePartName: ((displayData[r] && displayData[r][4]) || data[r][4] || '').toString().trim(),
          partNo: rawPartNo.trim(),
          typeModel: ((displayData[r] && displayData[r][6]) || data[r][6] || '').toString().trim(),
          qty: ((displayData[r] && displayData[r][7]) || data[r][7] || '').toString().trim(),
          price: ((displayData[r] && displayData[r][8]) || data[r][8] || '').toString().trim()
        });
      }
    }
    return parts;
  } catch(e) {
    Logger.log('Error in getSparePartsByUUID: ' + e.message);
    return [];
  }
}

function formatIsoDateToMonthDayYear(dateVal) {
  if (!dateVal) {
    const now = new Date();
    return (now.getMonth() + 1) + '/' + now.getDate() + '/' + now.getFullYear();
  }
  const s = dateVal.toString().trim();
  if (s.indexOf('-') !== -1) {
    const parts = s.split('-');
    if (parts.length === 3) {
      return parseInt(parts[1], 10) + '/' + parseInt(parts[2], 10) + '/' + parts[0];
    }
  } else if (s.indexOf('/') !== -1) {
    const parts = s.split('/');
    if (parts.length === 3) {
      return parseInt(parts[1], 10) + '/' + parseInt(parts[0], 10) + '/' + parts[2];
    }
  }
  return s;
}

/**
 * syncToWoSheetOnTechnicianReport - ซิงค์ข้อมูลงานช่างไปยัง Sheet บันทึกการเปิด W/O
 */
function syncToWoSheetOnTechnicianReport(uuid, reqData, techData) {
  try {
    const dateObj = parseDateString(reqData.InformDate || reqData.informDate);
    const sheet = getOrCreateWoMonthSheet(dateObj);
    if (!sheet) return;

    const headerRow = findWoHeaderRow(sheet);
    let targetRow = findWoRowByUUID(sheet, headerRow, uuid, reqData.WorkOrderNo || reqData.workOrderNo, reqData.EquipmentCode || reqData.equipmentCode);
    if (!targetRow) {
      targetRow = findWoNextEmptyRow(sheet, headerRow);
      sheet.getRange(targetRow, 1).setNote('UUID:' + uuid);
      sheet.getRange(targetRow, 5).setValue('OPEN');
      sheet.getRange(targetRow, 7).setValue('Not Print');
    }

    // Col 3: Priority -> "CM" เหมือนเดิม
    sheet.getRange(targetRow, 3).setValue('CM');
    // Col 5: สถานะ W/O -> "COMPLETE"
    sheet.getRange(targetRow, 5).setValue('COMPLETE');

    // Col 10: วันที่ปิด
    const closeDateStr = techData.completeDate
      ? formatIsoDateToMonthDayYear(techData.completeDate)
      : (function() {
          const now = new Date();
          return (now.getMonth() + 1) + '/' + now.getDate() + '/' + now.getFullYear();
        })();
    sheet.getRange(targetRow, 10).setValue(closeDateStr);

    // Col 11: ช่างที่ทำคนที่ 1 (Action By 1)
    sheet.getRange(targetRow, 11).setValue(techData.actionBy1 || '');
    // Col 12: ช่างที่ทำคนที่ 2 (Action By 2)
    sheet.getRange(targetRow, 12).setValue(techData.actionBy2 || '');
    // Col 13: ช่างที่ทำคนที่ 3 (Action By 3)
    sheet.getRange(targetRow, 13).setValue(techData.actionBy3 || '');
  } catch(e) {
    Logger.log('Error in syncToWoSheetOnTechnicianReport: ' + e.message);
  }
}

/**
 * toDayKey_ - แปลงวันที่ใดๆ (Date / yyyy-MM-dd / dd/MM/yyyy) เป็น key 'YYYY-MM-DD' สำหรับเปรียบเทียบวันแบบแม่นยำ
 */
function toDayKey_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    return Utilities.formatDate(val, 'Asia/Bangkok', 'yyyy-MM-dd');
  }
  const s = val.toString().trim();
  if (!s || s.indexOf('1899') !== -1) return '';
  const isoM = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoM) {
    let y = parseInt(isoM[1], 10);
    if (y > 2400) y -= 543;
    const m = parseInt(isoM[2], 10);
    const d = parseInt(isoM[3], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return String(y).padStart(4, '0') + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    }
  }
  const dmyM = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyM) {
    let d = parseInt(dmyM[1], 10);
    let m = parseInt(dmyM[2], 10);
    let y = parseInt(dmyM[3], 10);
    if (y > 2400) y -= 543;
    if (m > 12 && d <= 12) { const tmp = d; d = m; m = tmp; }
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return String(y).padStart(4, '0') + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    }
  }
  return '';
}

/**
 * resolveAndValidateActionDate_ - ตรวจสอบและแปลงวัน/เวลาปิดหรืออนุมัติใบงาน (รองรับปิดย้อนหลัง แต่ห้ามเกินวันนี้และห้ามก่อนวันแจ้งซ่อม)
 */
function resolveAndValidateActionDate_(customDateStr, customTimeStr, informDateVal, now) {
  const curNow = now || new Date();
  const todayKey = Utilities.formatDate(curNow, 'Asia/Bangkok', 'yyyy-MM-dd');
  const todayStr = Utilities.formatDate(curNow, 'Asia/Bangkok', 'dd/MM/yyyy');
  const nowTimeStr = Utilities.formatDate(curNow, 'Asia/Bangkok', 'HH:mm');
  const resolvedTime = (customTimeStr && String(customTimeStr).trim()) ? formatTime24(customTimeStr) : nowTimeStr;

  const rawDate = (customDateStr != null) ? String(customDateStr).trim() : '';
  if (!rawDate) {
    return { valid: true, isBackdated: false, dateStr: todayStr, timeStr: resolvedTime };
  }

  const targetKey = toDayKey_(rawDate);
  if (!targetKey) {
    return { valid: false, message: 'รูปแบบวันที่ไม่ถูกต้อง (' + rawDate + ')' };
  }
  const p = targetKey.split('-');
  const formattedDate = p[2] + '/' + p[1] + '/' + p[0];

  if (targetKey > todayKey) {
    return { valid: false, message: 'ไม่สามารถเลือกวันที่ในอนาคตได้ (เกินวันที่ปัจจุบัน ' + todayStr + ')' };
  }

  if (informDateVal) {
    const informKey = toDayKey_(informDateVal);
    if (informKey && targetKey < informKey) {
      const ip = informKey.split('-');
      const informFormatted = ip[2] + '/' + ip[1] + '/' + ip[0];
      return {
        valid: false,
        message: 'วันที่ปิด/อนุมัติ (' + formattedDate + ') ต้องไม่ก่อนวันที่แจ้งซ่อม/วันตามแผน (' + informFormatted + ')'
      };
    }
  }

  return {
    valid: true,
    isBackdated: targetKey < todayKey,
    dateStr: formattedDate,
    timeStr: resolvedTime
  };
}

/**
 * saveTechnicianReport - ช่าง หรือ Supervisor บันทึกผลการซ่อมบำรุงและปิดงาน (ส่งรอตรวจสอบ)
 */
function saveTechnicianReport(uuid, techData, actorEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบ UUID ของใบแจ้งซ่อม' };
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    for (let i = 1; i < allData.length; i++) {
      const rowUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      if (rowUuid === uuid) {
        rowIndex = i + 1; // 1-based
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลใบแจ้งซ่อม' };
    }

    // ตรวจสอบสิทธิ์ล็อกงานที่ถูก Assign (ฝั่ง Server)
    const headersRow = allData[0] || [];
    const assignedIdsColIdx = headersRow.indexOf('AssignedTechIds');
    const assignedNamesColIdx = headersRow.indexOf('AssignedTechNames');
    const existingAssignedIds = assignedIdsColIdx !== -1 ? (allData[rowIndex - 1][assignedIdsColIdx] || '').toString().trim() : '';
    const existingAssignedNames = assignedNamesColIdx !== -1 ? (allData[rowIndex - 1][assignedNamesColIdx] || '').toString().trim() : '';
    const callerId = (actorEmpId || (techData && techData.actorEmpId) || '').toString().trim().toUpperCase();
    if (existingAssignedIds && callerId) {
      const callerRole = resolveEmployeeRole_(callerId);
      if (!canActorCloseAssignedJob_(existingAssignedIds, callerId, callerRole)) {
        return {
          success: false,
          message: 'ไม่สามารถบันทึกปิดงานได้: ใบงานนี้ถูกมอบหมายให้ ' + (existingAssignedNames || existingAssignedIds) + ' เป็นผู้ปิดงาน (หากต้องการเปลี่ยนผู้รับผิดชอบ กรุณาติดต่อ Senior / Lead Technician)'
        };
      }
    }

    // ตรวจสอบและป้องกันช่างซ้ำ
    const act1 = (techData.actionBy1 || '').toString().trim();
    let act2 = (techData.actionBy2 || '').toString().trim();
    let act3 = (techData.actionBy3 || '').toString().trim();

    if (!act1) {
      return { success: false, message: 'กรุณาระบุช่างผู้รับผิดชอบหลัก (คนที่ 1)' };
    }

    if (act2 && act2 === act1) act2 = '';
    if (act3 && (act3 === act1 || act3 === act2)) act3 = '';

    // แปลงชื่อผู้ซ่อมจากรหัสพนักงานช่างคนที่ 1 เพื่อให้ตรงกันเสมอ
    const resolvedTechName = resolveAnyProfileName_(act1) ||
                             techData.technicianName ||
                             act1;

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informDate = allData[rowIndex - 1][2] || '';
    const dateCheck = resolveAndValidateActionDate_(techData.completeDate, techData.completeTime, informDate, now);
    if (!dateCheck.valid) {
      return { success: false, message: dateCheck.message };
    }
    const completeDate = dateCheck.dateStr;
    const completeTime = dateCheck.timeStr;

    // Update Request row: สถานะ -> 'รอ Supervisor ตรวจสอบ'
    sheet.getRange(rowIndex, 14).setValue('รอ Supervisor ตรวจสอบ');
    sheet.getRange(rowIndex, 20).setValue(timestamp); // LastModified

    // ข้อมูลช่าง (Cols 21 - 30)
    setPlainTextCell(sheet, rowIndex, 21, techData.maintenanceDetails || ''); // Col U - รายละเอียดซ่อม (Plain Text กันสูตร)
    setPlainTextCell(sheet, rowIndex, 22, act1);                               // Col V - ผู้ปฏิบัติงาน 1
    setPlainTextCell(sheet, rowIndex, 23, act2);                               // Col W - ผู้ปฏิบัติงาน 2
    setPlainTextCell(sheet, rowIndex, 24, act3);                               // Col X - ผู้ปฏิบัติงาน 3
    setPlainTextCell(sheet, rowIndex, 25, techData.actualRepairTime || '');    // Col Y - เวลาที่ใช้ซ่อมจริง
    sheet.getRange(rowIndex, 26).setValue(completeDate);                       // Col Z - วันเสร็จ
    sheet.getRange(rowIndex, 27).setNumberFormat('@STRING@').setValue(completeTime); // Col AA - เวลาเสร็จ
    setPlainTextCell(sheet, rowIndex, 28, resolvedTechName);                   // Col AB - ผู้ซ่อม
    sheet.getRange(rowIndex, 29).setValue(completeDate);                      // Col AC - วันที่ลงชื่อ
    sheet.getRange(rowIndex, 30).setNumberFormat('@STRING@').setValue(completeTime); // Col AD - เวลาลงชื่อ

    if (techData.estimateDate !== undefined && techData.estimateDate !== '') {
      sheet.getRange(rowIndex, 31).setValue(formatDateDMY(techData.estimateDate));     // Col AE - กำหนดวันเสร็จ
    }
    if (techData.estimateTime !== undefined && techData.estimateTime !== '') {
      sheet.getRange(rowIndex, 32).setNumberFormat('@STRING@').setValue(formatTime24(techData.estimateTime || '')); // Col AF - เวลากำหนดเสร็จ
    }

    // ล้างข้อความ ReworkReason เมื่อช่างแก้ไขและส่งใหม่ (Col 47 / AU)
    sheet.getRange(rowIndex, 47).setValue('');

    const reqId = allData[rowIndex - 1][1] || '';
    const woNo = allData[rowIndex - 1][17] || '';
    const eqCode = allData[rowIndex - 1][5] || '';

    // บันทึกอะไหล่ลง Sheet SpareParts
    saveSpareParts(uuid, reqId, woNo, techData.spareParts, act1);

    // ซิงค์ไปยัง Sheet "บันทึกการเปิด W/O"
    syncToWoSheetOnTechnicianReport(uuid, {
      InformDate: informDate,
      WorkOrderNo: woNo,
      EquipmentCode: eqCode
    }, {
      completeDate: completeDate,
      actionBy1: act1,
      actionBy2: act2,
      actionBy3: act3
    });

    clearDashboardCache();
    return {
      success: true,
      message: 'บันทึกข้อมูลการซ่อมบำรุงและส่งให้ Supervisor ตรวจสอบเรียบร้อยแล้ว',
      status: 'รอ Supervisor ตรวจสอบ'
    };
  } catch(err) {
    Logger.log('Error in saveTechnicianReport: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * supervisorApprove - Supervisor ยืนยันผ่านการตรวจสอบงานซ่อม (ส่งต่อให้ Manager อนุมัติ)
 */
function supervisorApprove(uuid, supervisorEmpId, notes, optActionDate, optActionTime) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบ UUID ของใบแจ้งซ่อม' };
    const empId = (supervisorEmpId || '').toString().trim().toUpperCase();
    const isSup = SUPERVISOR_IDS.includes(empId);
    const isAdmin = ADMIN_IDS.includes(empId);
    if (!isSup && !isAdmin) {
      return { success: false, message: 'คุณไม่มีสิทธิ์ในการตรวจสอบงานซ่อม (เฉพาะ Supervisor หรือ Admin)' };
    }

    const supName = SUPERVISOR_PROFILES[empId] || ADMIN_PROFILES[empId] || empId;
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลใบแจ้งซ่อม' };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informDate = allData[rowIndex - 1][2] || '';
    const dateCheck = resolveAndValidateActionDate_(optActionDate, optActionTime, informDate, now);
    if (!dateCheck.valid) {
      return { success: false, message: dateCheck.message };
    }
    const todayStr = dateCheck.dateStr;
    const timeStr = dateCheck.timeStr;

    // อัพเดตสถานะ -> 'รอ Manager อนุมัติ'
    sheet.getRange(rowIndex, 14).setValue('รอ Manager อนุมัติ');
    sheet.getRange(rowIndex, 20).setValue(timestamp); // LastModified

    // ช่อง Col 33-37: ข้อมูล Supervisor (Checked By)
    setPlainTextCell(sheet, rowIndex, 33, supName);
    setPlainTextCell(sheet, rowIndex, 34, empId);
    sheet.getRange(rowIndex, 35).setValue(todayStr);
    sheet.getRange(rowIndex, 36).setNumberFormat('@STRING@').setValue(timeStr);
    setPlainTextCell(sheet, rowIndex, 37, notes || '');

    // เคลียร์ ReworkReason (ถ้ามี)
    sheet.getRange(rowIndex, 47).setValue('');

    clearDashboardCache();
    return {
      success: true,
      message: 'ยืนยันผ่านการตรวจสอบแล้ว และส่งต่อให้ Manager อนุมัติเรียบร้อยแล้ว',
      status: 'รอ Manager อนุมัติ'
    };
  } catch(err) {
    Logger.log('Error in supervisorApprove: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * supervisorReject - Supervisor ส่งกลับให้ช่างแก้ไข (Rework)
 */
function supervisorReject(uuid, supervisorEmpId, reason) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบ UUID ของใบแจ้งซ่อม' };
    if (!reason || !reason.trim()) return { success: false, message: 'กรุณาระบุเหตุผลที่ส่งกลับให้แก้ไข' };
    const empId = (supervisorEmpId || '').toString().trim().toUpperCase();
    const isSup = SUPERVISOR_IDS.includes(empId);
    const isAdmin = ADMIN_IDS.includes(empId);
    if (!isSup && !isAdmin) {
      return { success: false, message: 'คุณไม่มีสิทธิ์ในการส่งกลับใบงาน (เฉพาะ Supervisor หรือ Admin)' };
    }

    const supName = SUPERVISOR_PROFILES[empId] || ADMIN_PROFILES[empId] || empId;
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลใบแจ้งซ่อม' };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');

    // ส่งกลับไปสถานะ 'กำลังซ่อม'
    sheet.getRange(rowIndex, 14).setValue('กำลังซ่อม');
    sheet.getRange(rowIndex, 20).setValue(timestamp); // LastModified
    setPlainTextCell(sheet, rowIndex, 47, 'Supervisor (' + supName + '): ' + reason.trim());

    // ซิงค์กลับไปยัง Sheet W/O ให้สถานะกลับเป็น OPEN ด้วย
    const informDate = allData[rowIndex - 1][2] || '';
    const woNo = allData[rowIndex - 1][17] || '';
    const eqCode = allData[rowIndex - 1][5] || '';
    rollbackWoSheetToOpen(uuid, {
      InformDate: informDate,
      WorkOrderNo: woNo,
      EquipmentCode: eqCode
    });

    clearDashboardCache();
    return {
      success: true,
      message: 'ส่งกลับใบงานให้ช่างดำเนินการแก้ไขเรียบร้อยแล้ว',
      status: 'กำลังซ่อม'
    };
  } catch(err) {
    Logger.log('Error in supervisorReject: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * rollbackWoSheetToOpen - คืนสถานะใน Sheet บันทึกการเปิด W/O กลับเป็น OPEN พร้อมล้างวันที่เสร็จและช่าง
 */
function rollbackWoSheetToOpen(uuid, reqData) {
  try {
    const dateObj = parseDateString(reqData.InformDate || reqData.informDate);
    const sheet = getOrCreateWoMonthSheet(dateObj);
    if (!sheet) return;

    const headerRow = findWoHeaderRow(sheet);
    let targetRow = findWoRowByUUID(sheet, headerRow, uuid, reqData.WorkOrderNo || reqData.workOrderNo, reqData.EquipmentCode || reqData.equipmentCode);
    if (!targetRow) return;

    // Col 5: สถานะ W/O -> "OPEN"
    sheet.getRange(targetRow, 5).setValue('OPEN');
    // Col 10: วันที่ปิด -> ล้างออก
    sheet.getRange(targetRow, 10).setValue('');
    // Col 11: ช่าง Action By 1 -> ล้างออก
    sheet.getRange(targetRow, 11).setValue('');
    // Col 12: ช่าง Action By 2 -> ล้างออก
    sheet.getRange(targetRow, 12).setValue('');
    // Col 13: ช่าง Action By 3 -> ล้างออก
    sheet.getRange(targetRow, 13).setValue('');
  } catch(e) {
    Logger.log('Error in rollbackWoSheetToOpen: ' + e.message);
  }
}

/**
 * resetTechnicianReport - ช่าง, Supervisor หรือ Admin รีเซ็ตใบงานที่กรอกผิดกลับเป็น "กำลังซ่อม"
 */
function resetTechnicianReport(uuid, userEmpId, reason) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบ UUID ของใบแจ้งซ่อม' };
    if (!reason || !reason.trim()) return { success: false, message: 'กรุณาระบุเหตุผลที่ต้องการรีเซ็ตใบงาน' };

    const empId = (userEmpId || '').toString().trim().toUpperCase();
    const isTech = TECHNICIAN_IDS.includes(empId) || SENIOR_TECHNICIAN_IDS.includes(empId) || LEAD_TECHNICIAN_IDS.includes(empId);
    const isSup = SUPERVISOR_IDS.includes(empId);
    const isAdmin = ADMIN_IDS.includes(empId);

    if (!isTech && !isSup && !isAdmin) {
      return { success: false, message: 'คุณไม่มีสิทธิ์ในการรีเซ็ตใบงาน (เฉพาะช่าง, Senior/Lead, Supervisor หรือ Admin เท่านั้น)' };
    }

    const resetterName = resolveAnyProfileName_(empId) || empId;
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลใบแจ้งซ่อม' };
    }

    const currentStatus = allData[rowIndex - 1][13] || '';
    if (currentStatus !== 'รอ Supervisor ตรวจสอบ') {
      return { success: false, message: 'สามารถรีเซ็ตได้เฉพาะใบงานที่อยู่ในสถานะ "รอ Supervisor ตรวจสอบ" เท่านั้น (สถานะปัจจุบัน: ' + currentStatus + ')' };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');

    // 1. ปรับสถานะใน Requests กลับเป็น 'กำลังซ่อม'
    sheet.getRange(rowIndex, 14).setValue('กำลังซ่อม');
    sheet.getRange(rowIndex, 20).setValue(timestamp); // LastModified

    // 2. ล้างข้อมูลผลการซ่อมบำรุงของช่าง (Cols 21 - 32)
    sheet.getRange(rowIndex, 21).setValue(''); // MaintenanceDetails
    sheet.getRange(rowIndex, 22).setValue(''); // ActionBy1
    sheet.getRange(rowIndex, 23).setValue(''); // ActionBy2
    sheet.getRange(rowIndex, 24).setValue(''); // ActionBy3
    sheet.getRange(rowIndex, 25).setValue(''); // ActualRepairTime
    sheet.getRange(rowIndex, 26).setValue(''); // CompleteDate
    sheet.getRange(rowIndex, 27).setValue(''); // CompleteTime
    sheet.getRange(rowIndex, 28).setValue(''); // TechnicianName
    sheet.getRange(rowIndex, 29).setValue(''); // TechSignDate
    sheet.getRange(rowIndex, 30).setValue(''); // TechSignTime
    sheet.getRange(rowIndex, 31).setValue(''); // EstimateDate
    sheet.getRange(rowIndex, 32).setValue(''); // EstimateTime

    // 3. บันทึกประวัติการรีเซ็ตลง Col 47 (ReworkReason)
    const resetNote = 'รีเซ็ตโดย ' + resetterName + ' (' + empId + ') เมื่อ ' + timestamp + ' เหตุผล: ' + reason.trim();
    setPlainTextCell(sheet, rowIndex, 47, resetNote);

    // 4. ลบรายการอะไหล่เดิม
    saveSpareParts(uuid, '', '', [], '');

    const reqId = allData[rowIndex - 1][1] || '';
    const woNo = allData[rowIndex - 1][17] || '';
    const eqCode = allData[rowIndex - 1][5] || '';
    const eqName = allData[rowIndex - 1][4] || '';
    const damage = allData[rowIndex - 1][8] || '';
    const informDate = allData[rowIndex - 1][2] || '';

    // 5. ปรับสถานะใน Sheet W/O กลับเป็น OPEN และล้างวันที่เสร็จ + รายชื่อช่าง
    rollbackWoSheetToOpen(uuid, {
      InformDate: informDate,
      WorkOrderNo: woNo,
      EquipmentCode: eqCode
    });

    // 6. ส่งแจ้งเตือน LINE
    try {
      sendLineResetNotification({
        requestId: reqId,
        workOrderNo: woNo,
        equipmentCode: eqCode,
        equipmentName: eqName,
        damageAppearance: damage,
        resetByName: resetterName + ' (' + empId + ')',
        resetReason: reason.trim()
      });
    } catch(lineErr) {
      Logger.log('Line notification error on reset: ' + lineErr.message);
    }

    clearDashboardCache();
    return {
      success: true,
      message: 'รีเซ็ตใบงาน ' + (woNo || eqCode) + ' กลับเป็นสถานะ "กำลังซ่อม" เรียบร้อยแล้ว',
      status: 'กำลังซ่อม'
    };
  } catch(err) {
    Logger.log('Error in resetTechnicianReport: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}


/**
 * managerApprove - Manager อนุมัติงานซ่อม (รอผู้รับมอบอุปกรณ์ลงนาม)
 */
function managerApprove(uuid, managerEmpId, notes, optActionDate, optActionTime) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    ensureDynamicUserProfilesLoaded();
    if (!uuid) return { success: false, message: 'ไม่พบ UUID ของใบแจ้งซ่อม' };
    const empId = (managerEmpId || '').toString().trim().toUpperCase();
    const isMgr = MANAGER_IDS.includes(empId);
    if (!isMgr) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: ขั้นตอนอนุมัติ (Manager) สงวนสิทธิ์เฉพาะบัญชี Manager เท่านั้น (Admin ไม่สามารถกดอนุมัติแทนได้)' };
    }

    const mgrName = MANAGER_PROFILES[empId] || empId;
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลใบแจ้งซ่อม' };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informDate = allData[rowIndex - 1][2] || '';
    const dateCheck = resolveAndValidateActionDate_(optActionDate, optActionTime, informDate, now);
    if (!dateCheck.valid) {
      return { success: false, message: dateCheck.message };
    }
    const todayStr = dateCheck.dateStr;
    const timeStr = dateCheck.timeStr;

    // อัพเดตสถานะ -> 'รอผู้รับอุปกรณ์ลงนาม'
    sheet.getRange(rowIndex, 14).setValue('รอผู้รับอุปกรณ์ลงนาม');
    sheet.getRange(rowIndex, 20).setValue(timestamp); // LastModified

    // ช่อง Col 38-42: ข้อมูล Manager (Approved By)
    setPlainTextCell(sheet, rowIndex, 38, mgrName);
    setPlainTextCell(sheet, rowIndex, 39, empId);
    sheet.getRange(rowIndex, 40).setValue(todayStr);
    sheet.getRange(rowIndex, 41).setNumberFormat('@STRING@').setValue(timeStr);
    setPlainTextCell(sheet, rowIndex, 42, notes || '');

    // เคลียร์ ReworkReason (ถ้ามี)
    sheet.getRange(rowIndex, 47).setValue('');

    clearDashboardCache();
    return {
      success: true,
      message: 'อนุมัติงานซ่อมเรียบร้อยแล้ว สถานะเปลี่ยนเป็น รอผู้รับอุปกรณ์ลงนาม',
      status: 'รอผู้รับอุปกรณ์ลงนาม'
    };
  } catch(err) {
    Logger.log('Error in managerApprove: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * managerReject - Manager ส่งกลับให้ช่างแก้ไข (Rework)
 */
function managerReject(uuid, managerEmpId, reason) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    ensureDynamicUserProfilesLoaded();
    if (!uuid) return { success: false, message: 'ไม่พบ UUID ของใบแจ้งซ่อม' };
    if (!reason || !reason.trim()) return { success: false, message: 'กรุณาระบุเหตุผลที่ส่งกลับให้แก้ไข' };
    const empId = (managerEmpId || '').toString().trim().toUpperCase();
    const isMgr = MANAGER_IDS.includes(empId);
    if (!isMgr) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: การส่งกลับแก้ไขขั้น Manager สงวนสิทธิ์เฉพาะบัญชี Manager เท่านั้น' };
    }

    const mgrName = MANAGER_PROFILES[empId] || empId;
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลใบแจ้งซ่อม' };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');

    sheet.getRange(rowIndex, 14).setValue('กำลังซ่อม');
    sheet.getRange(rowIndex, 20).setValue(timestamp);
    setPlainTextCell(sheet, rowIndex, 47, 'Manager (' + mgrName + '): ' + reason.trim());

    // ซิงค์กลับไปยัง Sheet W/O ให้สถานะกลับเป็น OPEN ด้วย
    const informDate = allData[rowIndex - 1][2] || '';
    const woNo = allData[rowIndex - 1][17] || '';
    const eqCode = allData[rowIndex - 1][5] || '';
    rollbackWoSheetToOpen(uuid, {
      InformDate: informDate,
      WorkOrderNo: woNo,
      EquipmentCode: eqCode
    });

    clearDashboardCache();
    return {
      success: true,
      message: 'ส่งกลับใบงานให้ช่างดำเนินการแก้ไขเรียบร้อยแล้ว',
      status: 'กำลังซ่อม'
    };
  } catch(err) {
    Logger.log('Error in managerReject: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * requesterAcceptEquipment - ผู้แจ้งซ่อมลงนามรับมอบอุปกรณ์ (Return to Service)
 */
function requesterAcceptEquipment(uuid, userEmpId, optUserName, optActionDate, optActionTime) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบ UUID ของใบแจ้งซ่อม' };
    const empId = (userEmpId || '').toString().trim().toUpperCase();
    const isAdmin = ADMIN_IDS.includes(empId);

    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลใบแจ้งซ่อม' };
    }

    const rowData = allData[rowIndex - 1];
    const currentStatus = (rowData[13] || '').toString().trim();
    if (currentStatus !== 'รอผู้รับอุปกรณ์ลงนาม' && !isAdmin) {
      return { success: false, message: 'ใบแจ้งซ่อมนี้ไม่ได้อยู่ในสถานะ รอผู้รับอุปกรณ์ลงนาม' };
    }

    // กำหนดชื่อผู้ลงนามรับมอบ (อนุญาตให้ผู้ใช้ท่านอื่นมารับมอบแทนได้)
    let acceptorName = (optUserName || '').toString().trim();
    if (!acceptorName || acceptorName === empId) {
      acceptorName = resolveAnyProfileName_(empId) || '';
      if (!acceptorName) {
        try {
          const uSheet = getUsersSheet();
          const uData = uSheet ? uSheet.getDataRange().getValues() : [];
          for (let u = 1; u < uData.length; u++) {
            if (uData[u][0] && uData[u][0].toString().trim().toUpperCase() === empId) {
              acceptorName = (uData[u][1] || '').toString().trim();
              break;
            }
          }
        } catch(eU) {}
      }
      if (!acceptorName) acceptorName = empId;
    }
    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informDate = rowData[2] || '';
    const dateCheck = resolveAndValidateActionDate_(optActionDate, optActionTime, informDate, now);
    if (!dateCheck.valid) {
      return { success: false, message: dateCheck.message };
    }
    const todayStr = dateCheck.dateStr;
    const timeStr = dateCheck.timeStr;

    // อัพเดตสถานะ -> 'เสร็จสิ้น (Return to Service)'
    sheet.getRange(rowIndex, 14).setValue('เสร็จสิ้น (Return to Service)');
    sheet.getRange(rowIndex, 20).setValue(timestamp); // LastModified

    // ช่อง Col 43-46: ข้อมูลผู้รับมอบ (Admited By)
    sheet.getRange(rowIndex, 43).setValue(acceptorName);
    sheet.getRange(rowIndex, 44).setValue(empId);
    sheet.getRange(rowIndex, 45).setValue(todayStr);
    sheet.getRange(rowIndex, 46).setNumberFormat('@STRING@').setValue(timeStr);

    // ปิดสถานะใน Sheet "บันทึกการเปิด W/O"
    try {
      const informDate = rowData[2];
      const woNo = rowData[17];
      const eqCode = rowData[5];
      const dateObj = parseDateString(informDate);
      const woSheet = getOrCreateWoMonthSheet(dateObj);
      if (woSheet) {
        const headerRow = findWoHeaderRow(woSheet);
        let targetRow = findWoRowByUUID(woSheet, headerRow, uuid, woNo, eqCode);
        if (targetRow) {
          woSheet.getRange(targetRow, 5).setValue('CLOSED');
          const curScan = (woSheet.getRange(targetRow, 6).getValue() || '').toString().trim().toUpperCase();
          if (curScan !== 'YES') {
            woSheet.getRange(targetRow, 6).setValue('NO');
          }
          const closeDateStr = resolveTechnicianWoCloseDateStr(rowData, now);
          woSheet.getRange(targetRow, 10).setValue(closeDateStr);
        }
      }
    } catch(eWo) {
      Logger.log('Error closing WO sheet: ' + eWo.message);
    }

    // บันทึกสถานะ W/O Sheet ลงใน Requests sheet ด้วย (Cols 48, 49, 54)
    sheet.getRange(rowIndex, 48).setValue('CLOSED');
    sheet.getRange(rowIndex, 49).setValue(todayStr);
    const curReqScan = (rowData[53] || '').toString().trim().toUpperCase();
    const finalScanVal = curReqScan === 'YES' ? 'YES' : 'NO';
    sheet.getRange(rowIndex, 54).setValue(finalScanVal);

    clearDashboardCache();
    return {
      success: true,
      message: 'ลงนามรับมอบอุปกรณ์เรียบร้อยแล้ว สถานะเปลี่ยนเป็น เสร็จสิ้น (Return to Service)',
      status: 'เสร็จสิ้น (Return to Service)',
      woSheetStatus: 'CLOSED',
      woScanDoc: finalScanVal
    };
  } catch(err) {
    Logger.log('Error in requesterAcceptEquipment: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * adminCloseWorkOrder - แอดมินกดปิด W/O ใน Sheet บันทึกการเปิด W/O โดยตรง (ตั้งแต่สถานะ รอ Manager อนุมัติ เป็นต้นไป)
 */
function adminCloseWorkOrder(uuid, adminEmpId) {
  ensureDynamicUserProfilesLoaded();
  try {
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'เฉพาะ Admin เท่านั้นที่สามารถปิด W/O ใน Sheet ได้' };
    }
    const req = getRequestByUUID(uuid);
    if (!req) return { success: false, message: 'ไม่พบใบแจ้งซ่อม' };

    const now = new Date();
    const techDateObj = parseDateString(req.CompleteDate || req.TechnicianDate) || now;
    const closeDateStr = (techDateObj.getMonth() + 1) + '/' + techDateObj.getDate() + '/' + techDateObj.getFullYear();
    const todayStr = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy');
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');

    let finalScanDoc = (req.WoScanDoc || '').toString().trim().toUpperCase() === 'YES' ? 'YES' : 'NO';

    try {
      const dateObj = parseDateString(req.InformDate);
      const sheet = getOrCreateWoMonthSheet(dateObj);
      if (sheet) {
        const headerRow = findWoHeaderRow(sheet);
        let targetRow = findWoRowByUUID(sheet, headerRow, uuid, req.WorkOrderNo, req.EquipmentCode, req.DamageAppearance);
        if (!targetRow) {
          targetRow = findWoNextEmptyRow(sheet, headerRow);
          sheet.getRange(targetRow, 1).setValue(req.EquipmentCode || '');
          sheet.getRange(targetRow, 2).setValue(req.DamageAppearance || '');
          sheet.getRange(targetRow, 3).setValue(req.Priority === 'PM' ? 'PM' : 'CM');
          if (req.WorkOrderNo) sheet.getRange(targetRow, 4).setValue(req.WorkOrderNo);
          sheet.getRange(targetRow, 7).setValue('Not Print');
          sheet.getRange(targetRow, 1).setNote('UUID:' + uuid);
        }
        sheet.getRange(targetRow, 5).setValue('CLOSED');
        const curWoScan = (sheet.getRange(targetRow, 6).getValue() || '').toString().trim().toUpperCase();
        if (curWoScan === 'YES') {
          finalScanDoc = 'YES';
        } else {
          sheet.getRange(targetRow, 6).setValue('NO');
        }
        sheet.getRange(targetRow, 10).setValue(closeDateStr);
      }
    } catch (woErr) {
      Logger.log('Warning syncing CM close to WO sheet: ' + woErr.message);
    }

    // บันทึกสถานะ Status, WoSheetStatus, WoClosedDate, WoScanDoc ลงใน Requests sheet
    const reqSheet = getRequestsSheet();
    ensureRequestHeaders(reqSheet);
    const allData = reqSheet.getDataRange().getValues();
    let updatedStatus = req.Status || 'เสร็จสิ้น';
    for (let i = 1; i < allData.length; i++) {
      if ((allData[i][0] != null) && allData[i][0].toString().trim() === uuid) {
        const curSt = (allData[i][13] || '').toString().trim();
        if (curSt !== 'เสร็จสิ้น (Return to Service)') {
          updatedStatus = 'เสร็จสิ้น';
          reqSheet.getRange(i + 1, 14).setValue('เสร็จสิ้น');
        } else {
          updatedStatus = curSt;
        }
        reqSheet.getRange(i + 1, 20).setValue(timestamp);
        reqSheet.getRange(i + 1, 48).setValue('CLOSED');
        reqSheet.getRange(i + 1, 49).setValue(todayStr);
        reqSheet.getRange(i + 1, 54).setValue(finalScanDoc);
        break;
      }
    }

    SpreadsheetApp.flush();
    clearDashboardCache();
    return {
      success: true,
      message: 'ปิดใบงานและอัปเดตสถานะใน Sheet W/O เป็น CLOSED (รอสแกน: ' + finalScanDoc + ') เรียบร้อยแล้ว',
      status: updatedStatus,
      woSheetStatus: 'CLOSED',
      woClosedDate: todayStr,
      woScanDoc: finalScanDoc
    };
  } catch(e) {
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + e.message };
  }
}

/**
 * toggleScanDocumentStatus - Admin สลับสถานะการสแกนเอกสารเก็บลง Drive กลาง (YES / NO)
 */
function toggleScanDocumentStatus(uuid, newStatus, adminEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'คุณไม่มีสิทธิ์เปลี่ยนสถานะสแกนเอกสาร (เฉพาะ Admin)' };
    }
    if (!uuid) {
      return { success: false, message: 'ไม่พบรหัสใบงาน (UUID)' };
    }

    const normalizedScan = (newStatus && newStatus.toString().trim().toUpperCase() === 'YES') ? 'YES' : 'NO';

    const reqSheet = getRequestsSheet();
    ensureRequestHeaders(reqSheet);
    const allData = reqSheet.getDataRange().getValues();
    let rowIndex = -1;
    const targetKey = uuid.toString().trim();

    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลใบงานในระบบ' };
    }

    const rowData = allData[rowIndex - 1];
    const realUuid = (rowData[0] != null) ? rowData[0].toString().trim() : targetKey;
    const informDate = rowData[2] || '';
    const eqCode = rowData[5] || '';
    const damage = rowData[8] || '';
    const woNo = rowData[17] || '';
    const prio = rowData[49] || '';

    // บันทึกลง Requests sheet (Col 54 = WoScanDoc)
    reqSheet.getRange(rowIndex, 54).setValue(normalizedScan);

    // ซิงค์ไปยัง Sheet "บันทึกการเปิด W/O" (Col 6 = สแกนเอกสาร)
    try {
      const dateObj = parseDateString(informDate);
      const woSheet = getOrCreateWoMonthSheet(dateObj);
      if (woSheet) {
        const headerRow = findWoHeaderRow(woSheet);
        let targetRow = findWoRowByUUID(woSheet, headerRow, realUuid, woNo, eqCode, damage);
        if (!targetRow) {
          targetRow = findWoNextEmptyRow(woSheet, headerRow);
          woSheet.getRange(targetRow, 1).setValue(eqCode || '');
          woSheet.getRange(targetRow, 2).setValue(damage || '');
          woSheet.getRange(targetRow, 3).setValue(prio === 'PM' ? 'PM' : 'CM');
          if (woNo) woSheet.getRange(targetRow, 4).setValue(woNo);
          woSheet.getRange(targetRow, 5).setValue('CLOSED');
          woSheet.getRange(targetRow, 7).setValue('Not Print');
          woSheet.getRange(targetRow, 1).setNote('UUID:' + realUuid);
        }
        woSheet.getRange(targetRow, 6).setValue(normalizedScan);
      }
    } catch (woErr) {
      Logger.log('Warning syncing scan status to WO sheet: ' + woErr.message);
    }

    SpreadsheetApp.flush();
    clearDashboardCache();

    return {
      success: true,
      uuid: realUuid,
      woScanDoc: normalizedScan,
      message: normalizedScan === 'YES'
        ? 'อัปเดตสถานะ: สแกนเก็บลง Drive กลางแล้ว (YES)'
        : 'อัปเดตสถานะ: รอสแกนเก็บลง Drive กลาง (NO)'
    };
  } catch (err) {
    Logger.log('Error in toggleScanDocumentStatus: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

// ============================================================
// === DEMO & MOCKUP DATA MANAGEMENT (ลบย้อนหลังได้ 100%) ===
// ============================================================

/**
 * generateMockupData - สร้างชุดข้อมูลจำลองครบทั้ง 7 เงื่อนไข พร้อมอะไหล่ และทดสอบแจ้งเตือน LINE
 * @param {boolean} sendLine - ต้องการส่ง Flex Notification เข้ากลุ่ม LINE หรือไม่
 */
function generateMockupData(sendLine, empId) {
  if (empId && !ADMIN_IDS.includes(empId.toString().trim().toUpperCase())) {
    return { success: false, message: 'สิทธิ์ไม่ถูกต้อง: ฟังก์ชันนี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น' };
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังทำงาน กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    // 1. ล้างข้อมูล Mockup เดิมออกก่อนเพื่อไม่ให้ซ้ำซ้อน
    clearMockupDataInternal();

    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);

    const now = new Date();
    const todayStr = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy');
    const timeStr = Utilities.formatDate(now, 'Asia/Bangkok', 'HH:mm');
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const tomorrow = new Date(now.getTime() + 86400000);
    const tomorrowStr = Utilities.formatDate(tomorrow, 'Asia/Bangkok', 'dd/MM/yyyy');
    const yesterday = new Date(now.getTime() - 86400000);
    const yesterdayStr = Utilities.formatDate(yesterday, 'Asia/Bangkok', 'dd/MM/yyyy');

    // รายการ Mockup ทั้ง 7 เงื่อนไข
    const mockItems = [
      // 1. กำลังซ่อม (เพิ่งแจ้งซ่อมใหม่)
      {
        UUID: 'MOCK-001',
        RequestID: 'MCK-001',
        InformDate: todayStr,
        InformTime: '08:30',
        EquipmentName: 'CONVEYOR BELT (รถสายพานลำเลียงสัมภาระ)',
        EquipmentCode: 'TLM-CB-015',
        HrKm: '3,450 Hr',
        DueDate: tomorrowStr,
        DamageAppearance: 'สายพานลำเลียงไม่หมุน มอเตอร์ขับสายพานมีเสียงดังผิดปกติ',
        RequesterName: 'Mr. Nuttasit Tippayanggoon',
        RequesterID: 'TL206992',
        ApproverName: 'Mr. Chaiwat Panseethong',
        ApproverTel: '081-234-5678',
        Status: 'กำลังซ่อม',
        Timestamp: timestamp,
        LastModified: timestamp
      },
      // 2. กำลังซ่อม
      {
        UUID: 'MOCK-002',
        RequestID: 'MCK-002',
        InformDate: yesterdayStr,
        InformTime: '09:15',
        EquipmentName: 'BAGGAGE TOWING TRACTOR (รถลากจูงสัมภาระ)',
        EquipmentCode: 'TLM-TR-005',
        HrKm: '12,800 Hr',
        DueDate: todayStr,
        DamageAppearance: 'ระบบไฮดรอลิกพวงมาลัยรั่วซึม เลี้ยวหนักผิดปกติ',
        RequesterName: 'Mr. Supanun Raksasuk',
        RequesterID: 'TL120015',
        ApproverName: 'Mr. Non Vismitananda',
        ApproverTel: '089-876-5432',
        Status: 'กำลังซ่อม',
        ReceivedDate: todayStr,
        ReceivedTime: '08:00',
        ReceivedBy: 'TL184518 Mr. Attapong Romyen',
        WorkOrderNo: 'WO-69/09-001',
        Timestamp: timestamp,
        LastModified: timestamp
      },
      // 3. รอ Supervisor ตรวจสอบ (ช่างซ่อมเสร็จ + เบิกอะไหล่)
      {
        UUID: 'MOCK-003',
        RequestID: 'MCK-003',
        InformDate: yesterdayStr,
        InformTime: '10:00',
        EquipmentName: 'Passenger Step (รถบันไดผู้โดยสาร)',
        EquipmentCode: 'TLM-PS-008',
        HrKm: '5,210 Hr',
        DueDate: todayStr,
        DamageAppearance: 'บันไดปรับระดับไม่ขึ้นลง กระบอกไฮดรอลิกตัวยกติดขัด',
        RequesterName: 'Mr. Chaiyaporn Songprom',
        RequesterID: 'TL173663',
        ApproverName: 'Mr. Chaiwat Panseethong',
        ApproverTel: '081-234-5678',
        Status: 'รอ Supervisor ตรวจสอบ',
        ReceivedDate: yesterdayStr,
        ReceivedTime: '10:30',
        ReceivedBy: 'TL173663',
        WorkOrderNo: 'WO-69/09-002',
        MaintenanceDetails: 'เปลี่ยนชุดซีลกระบอกไฮดรอลิกยกบันได ไล่ฟองอากาศในระบบ และเติมน้ำมันไฮดรอลิก ISO 46 ทดสอบยกขึ้น-ลง 5 รอบ ทำงานปกติ',
        ActionBy1: 'TL173663 Mr. Chaiyaporn Songprom',
        ActionBy2: 'TL184711 Mr. Sittichai Sirimart',
        ActualRepairTime: '3 ชม. 30 นาที',
        CompleteDate: todayStr,
        CompleteTime: '11:45',
        TechnicianName: 'Mr. Chaiyaporn Songprom',
        TechnicianDate: todayStr,
        TechnicianTime: '11:45',
        EstimateDate: tomorrowStr,
        EstimateTime: '12:00',
        Timestamp: timestamp,
        LastModified: timestamp,
        spareParts: [
          { sparePartName: 'ชุดซีลไฮดรอลิกยกบันได (Hydraulic Seal Kit)', partNo: 'HYD-SK-08', typeModel: 'Passenger Step', qty: '1', price: '1850' },
          { sparePartName: 'น้ำมันไฮดรอลิก ISO 46 (Hydraulic Oil)', partNo: 'OIL-HYD-46', typeModel: '4L', qty: '4', price: '320' }
        ]
      },
      // 4. รอ Manager อนุมัติ (Supervisor อนุมัติแล้ว + แอดมินปิด W/O ได้)
      {
        UUID: 'MOCK-004',
        RequestID: 'MCK-004',
        InformDate: yesterdayStr,
        InformTime: '13:00',
        EquipmentName: 'Pushback Tractor (รถดันเครื่องบิน)',
        EquipmentCode: 'TLM-PB-005',
        HrKm: '8,950 Hr',
        DueDate: todayStr,
        DamageAppearance: 'เครื่องยนต์สะดุดขณะดันเครื่องบิน กำลังตก แรงดันคอมมอนเรลต่ำ',
        RequesterName: 'Mr. Nuttasit Tippayanggoon',
        RequesterID: 'TL206992',
        ApproverName: 'Mr. Cherdchu Chaimuan',
        ApproverTel: '081-345-6789',
        Status: 'รอ Manager อนุมัติ',
        ReceivedDate: yesterdayStr,
        ReceivedTime: '13:30',
        ReceivedBy: 'TL184717',
        WorkOrderNo: 'WO-69/09-003',
        MaintenanceDetails: 'ตรวจเช็คแรงดันปั๊มเชื้อเพลิง พบกรองดักน้ำและกรองโซล่าตัน ทำการเปลี่ยนไส้กรองโซล่าลูกหลักและลูกดักน้ำ ล้างถังพัก และทดสอบรอบเดินเบา-เร่งโหลดปกติ',
        ActionBy1: 'TL184717 Mr. Teerapong Promsorn',
        ActionBy2: 'TL195537 Mr. Worawut Kaewyoo',
        ActualRepairTime: '4 ชม. 00 นาที',
        CompleteDate: todayStr,
        CompleteTime: '10:00',
        TechnicianName: 'Mr. Teerapong Promsorn',
        TechnicianDate: todayStr,
        TechnicianTime: '10:00',
        EstimateDate: todayStr,
        EstimateTime: '16:00',
        SupervisorName: 'Mr. Chaiwat Panseethong',
        SupervisorId: 'TL130201',
        SupervisorDate: todayStr,
        SupervisorTime: '10:30',
        SupervisorNotes: 'ตรวจสอบแล้ว ช่างทดสอบแรงดันน้ำมันเชื้อเพลิงตามสเปก อะไหล่ถูกต้อง สมบูรณ์',
        Timestamp: timestamp,
        LastModified: timestamp,
        spareParts: [
          { sparePartName: 'ไส้กรองน้ำมันเชื้อเพลิง (Fuel Filter)', partNo: 'FF-CAT-320', typeModel: 'CAT Engine', qty: '1', price: '950' },
          { sparePartName: 'กรองดักน้ำโซล่า (Water Separator)', partNo: 'WS-5502', typeModel: 'Universal', qty: '1', price: '720' }
        ]
      },
      // 5. รอผู้รับอุปกรณ์ลงนาม (Manager อนุมัติแล้ว + คนอื่นรับแทนได้)
      {
        UUID: 'MOCK-005',
        RequestID: 'MCK-005',
        InformDate: yesterdayStr,
        InformTime: '14:20',
        EquipmentName: 'Luggage Van (รถกระบะบรรทุกสัมภาระ)',
        EquipmentCode: 'TLM-LV-002',
        HrKm: '45,200 Km',
        DueDate: todayStr,
        DamageAppearance: 'ไฟหน้ารถด้านขวาไม่ติด และไฟเลี้ยวหลังซ้ายกะพริบเร็วผิดปกติ',
        RequesterName: 'Mr. Supanun Raksasuk',
        RequesterID: 'TL120015',
        ApproverName: 'Mr. Paitoon Mongkolsutaporn',
        ApproverTel: '085-678-9012',
        Status: 'รอผู้รับอุปกรณ์ลงนาม',
        ReceivedDate: yesterdayStr,
        ReceivedTime: '15:00',
        ReceivedBy: 'TL237227',
        WorkOrderNo: 'WO-69/09-004',
        MaintenanceDetails: 'เปลี่ยนหลอดไฟหน้า H4 ด้านขวา และเปลี่ยนรีเลย์ไฟเลี้ยวใหม่ ทดสอบระบบไฟส่องสว่างและสัญญาณไฟทั้งหมดทำงานสมบูรณ์',
        ActionBy1: 'TL237227 Mr. Watcharapong Singsathit',
        ActualRepairTime: '1 ชม. 15 นาที',
        CompleteDate: todayStr,
        CompleteTime: '09:30',
        TechnicianName: 'Mr. Watcharapong Singsathit',
        TechnicianDate: todayStr,
        TechnicianTime: '09:30',
        EstimateDate: todayStr,
        EstimateTime: '14:00',
        SupervisorName: 'Mr. Cherdchu Chaimuan',
        SupervisorId: 'TL140729',
        SupervisorDate: todayStr,
        SupervisorTime: '10:00',
        SupervisorNotes: 'ตรวจสอบระบบไฟส่องสว่างเรียบร้อย ปลอดภัยตามมาตรฐาน',
        ManagerName: 'Mr. Non Vismitananda',
        ManagerId: 'TL130056',
        ManagerDate: todayStr,
        ManagerTime: '11:00',
        ManagerNotes: 'อนุมัติส่งมอบอุปกรณ์กลับสู่การใช้งาน',
        Timestamp: timestamp,
        LastModified: timestamp,
        spareParts: [
          { sparePartName: 'หลอดไฟหน้า H4 12V 60/55W', partNo: 'BULB-H4-12V', typeModel: 'Halogen', qty: '1', price: '150' },
          { sparePartName: 'รีเลย์ไฟเลี้ยว 12V 3 ขา', partNo: 'RELAY-FL-12V', typeModel: '3-Pin', qty: '1', price: '220' }
        ]
      },
      // 6. เสร็จสิ้น (Return to Service - RTS รับมอบและปิด W/O เรียบร้อย)
      {
        UUID: 'MOCK-006',
        RequestID: 'MCK-006',
        InformDate: yesterdayStr,
        InformTime: '08:00',
        EquipmentName: 'Forklift (รถยก)',
        EquipmentCode: 'TLM-FL-003',
        HrKm: '6,120 Hr',
        DueDate: yesterdayStr,
        DamageAppearance: 'โซ่ยกเสาหลวม มีระยะฟรีมากเกินกำหนด',
        RequesterName: 'Mr. Nuttasit Tippayanggoon',
        RequesterID: 'TL206992',
        ApproverName: 'Mr. Non Vismitananda',
        ApproverTel: '089-876-5432',
        Status: 'เสร็จสิ้น (Return to Service)',
        ReceivedDate: yesterdayStr,
        ReceivedTime: '08:30',
        ReceivedBy: 'TL247471',
        WorkOrderNo: 'WO-69/09-005',
        MaintenanceDetails: 'ปรับตั้งความตึงโซ่ยกคู่หน้าตามคู่มือ และทาจารบีหล่อลื่นรางเสายก ทดสอบยกโหลดน้ำหนัก 2 ตัน ยกราบรื่นปลอดภัย',
        ActionBy1: 'TL247471 Mr. Theeraphon Ketphukhiao',
        ActualRepairTime: '2 ชม. 00 นาที',
        CompleteDate: yesterdayStr,
        CompleteTime: '11:00',
        TechnicianName: 'Mr. Theeraphon Ketphukhiao',
        TechnicianDate: yesterdayStr,
        TechnicianTime: '11:00',
        EstimateDate: yesterdayStr,
        EstimateTime: '13:00',
        SupervisorName: 'Mr. Paitoon Mongkolsutaporn',
        SupervisorId: 'TL237209',
        SupervisorDate: yesterdayStr,
        SupervisorTime: '11:30',
        SupervisorNotes: 'ตรวจสอบแล้ว ความตึงโซ่และระยะเสายกได้มาตรฐาน ปลอดภัย',
        ManagerName: 'Mr. Non Vismitananda',
        ManagerId: 'TL130056',
        ManagerDate: yesterdayStr,
        ManagerTime: '12:00',
        ManagerNotes: 'อนุมัติส่งมอบอุปกรณ์',
        AcceptedByName: 'Mr. Chaiyaporn Songprom',
        AcceptedById: 'TL173663',
        AcceptedDate: yesterdayStr,
        AcceptedTime: '13:15',
        WoSheetStatus: 'CLOSED',
        WoClosedDate: yesterdayStr,
        Timestamp: timestamp,
        LastModified: timestamp
      },
      // 7. งานถูกส่งกลับแก้ไข (Rework จาก Supervisor)
      {
        UUID: 'MOCK-007',
        RequestID: 'MCK-007',
        InformDate: todayStr,
        InformTime: '07:45',
        EquipmentName: 'Air Conditioning Unit (รถแอร์ภาคพื้น)',
        EquipmentCode: 'TLM-AC-001',
        HrKm: '7,800 Hr',
        DueDate: todayStr,
        DamageAppearance: 'แอร์ไม่เย็น ลมเป่าออกมาร้อนผิดปกติ',
        RequesterName: 'Mr. Supanun Raksasuk',
        RequesterID: 'TL120015',
        ApproverName: 'Mr. Chaiwat Panseethong',
        ApproverTel: '081-234-5678',
        Status: 'กำลังซ่อม',
        ReceivedDate: todayStr,
        ReceivedTime: '08:00',
        ReceivedBy: 'TL184711',
        WorkOrderNo: 'WO-69/09-006',
        MaintenanceDetails: 'ตรวจเช็คเบื้องต้น เติมน้ำยาแอร์ไป 1 กิโลกรัม',
        ActionBy1: 'TL184711 Mr. Sittichai Sirimart',
        ActualRepairTime: '1 ชม. 30 นาที',
        CompleteDate: todayStr,
        CompleteTime: '09:30',
        TechnicianName: 'Mr. Sittichai Sirimart',
        TechnicianDate: todayStr,
        TechnicianTime: '09:30',
        ReworkReason: 'Supervisor (Mr. Chaiwat Panseethong): ช่างยังไม่ได้ตรวจเช็คแรงดันน้ำยาแอร์ R134a และสายพานคอมเพรสเซอร์แอร์หย่อน ให้ปรับตั้งสายพานและวัดแรงดันน้ำยาแอร์ใหม่อีกครั้ง',
        Timestamp: timestamp,
        LastModified: timestamp
      }
    ];

    // เขียนลง Requests sheet
    mockItems.forEach(function(item) {
      const row = [
        item.UUID,
        item.RequestID,
        item.InformDate,
        item.InformTime,
        item.EquipmentName,
        item.EquipmentCode,
        item.HrKm,
        item.DueDate,
        item.DamageAppearance,
        item.RequesterName,
        item.RequesterID,
        item.ApproverName,
        item.ApproverTel,
        item.Status,
        item.ReceivedDate || '',
        item.ReceivedTime || '',
        item.ReceivedBy || '',
        item.WorkOrderNo || '',
        item.Timestamp || timestamp,
        item.LastModified || timestamp,
        item.MaintenanceDetails || '',
        item.ActionBy1 || '',
        item.ActionBy2 || '',
        item.ActionBy3 || '',
        item.ActualRepairTime || '',
        item.CompleteDate || '',
        item.CompleteTime || '',
        item.TechnicianName || '',
        item.TechnicianDate || '',
        item.TechnicianTime || '',
        item.EstimateDate || '',
        item.EstimateTime || '',
        item.SupervisorName || '',
        item.SupervisorId || '',
        item.SupervisorDate || '',
        item.SupervisorTime || '',
        item.SupervisorNotes || '',
        item.ManagerName || '',
        item.ManagerId || '',
        item.ManagerDate || '',
        item.ManagerTime || '',
        item.ManagerNotes || '',
        item.AcceptedByName || '',
        item.AcceptedById || '',
        item.AcceptedDate || '',
        item.AcceptedTime || '',
        item.ReworkReason || '',
        item.WoSheetStatus || '',
        item.WoClosedDate || ''
      ];
      sheet.appendRow(row);

      // บันทึกอะไหล่ (ถ้ามี)
      if (item.spareParts && item.spareParts.length > 0) {
        saveSpareParts(item.UUID, item.RequestID, item.WorkOrderNo, item.spareParts, item.TechnicianName || 'Technician');
      }

      // ซิงค์ไปยัง Sheet "บันทึกการเปิด W/O"
      try {
        syncToWoSheetOnCreate(item.UUID, {
          equipmentCode: item.EquipmentCode,
          damageAppearance: item.DamageAppearance,
          requesterName: item.RequesterName,
          informDate: item.InformDate,
          dueDate: item.DueDate,
          hrKm: item.HrKm,
          approverName: item.ApproverName,
          approverTel: item.ApproverTel
        });
        // อัปเดตเลข WO ใน Sheet W/O
        if (item.WorkOrderNo) {
          const dateObj = parseDateString(item.InformDate);
          const woSheet = getOrCreateWoMonthSheet(dateObj);
          if (woSheet) {
            const hRow = findWoHeaderRow(woSheet);
            let tRow = findWoRowByUUID(woSheet, hRow, item.UUID, item.WorkOrderNo, item.EquipmentCode);
            if (tRow) {
              woSheet.getRange(tRow, 6).setValue(item.WorkOrderNo);
              if (item.WoSheetStatus === 'CLOSED') {
                woSheet.getRange(tRow, 5).setValue('CLOSED');
                woSheet.getRange(tRow, 10).setValue((now.getMonth() + 1) + '/' + now.getDate() + '/' + now.getFullYear());
              }
            }
          }
        }
      } catch(eWo) {
        Logger.log('Error syncing mock to WO sheet: ' + eWo.message);
      }
    });

    // ส่งแจ้งเตือน LINE สำหรับ MCK-001 (ถ้าเลือก)
    let lineResult = null;
    if (sendLine) {
      try {
        lineResult = sendLineFlexNotification({
          requestId: 'MCK-001',
          equipmentCode: 'TLM-CB-015',
          equipmentName: 'CONVEYOR BELT (รถสายพานลำเลียงสัมภาระ)',
          damageAppearance: 'สายพานลำเลียงไม่หมุน มอเตอร์ขับสายพานมีเสียงดังผิดปกติ [ข้อมูลจำลอง Mockup]',
          requesterName: 'Mr. Nuttasit Tippayanggoon',
          requesterId: 'TL206992',
          approverTel: '081-234-5678',
          informDate: todayStr,
          informTime: '08:30',
          uuid: 'MOCK-001'
        });
      } catch(eLine) {
        Logger.log('Line notification error: ' + eLine.message);
      }
    }

    clearDashboardCache();
    return {
      success: true,
      count: mockItems.length,
      message: 'สร้างข้อมูลจำลองครบทั้ง 7 สถานะเรียบร้อยแล้ว (สามารถลบออกได้ตลอดเวลา)',
      lineResult: lineResult
    };
  } catch(error) {
    Logger.log('Error generating mockup data: ' + error.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการสร้าง Mockup: ' + error.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * clearMockupDataInternal - ฟังก์ชันภายในสำหรับลบข้อมูล Mockup ทั้งหมด
 */
function clearMockupDataInternal() {
  try {
    const sheet = getRequestsSheet();
    const data = sheet.getDataRange().getValues();
    let deletedCount = 0;

    for (let r = data.length - 1; r >= 1; r--) {
      const rowUuid = (data[r][0] != null) ? data[r][0].toString().trim() : '';
      const rowReqId = (data[r][1] != null) ? data[r][1].toString().trim() : '';

      if (rowUuid.indexOf('MOCK-') === 0 || rowReqId.indexOf('MCK-') === 0) {
        const informDate = data[r][2];
        const eqCode = data[r][5];
        const woNo = data[r][17];

        sheet.deleteRow(r + 1);
        deletedCount++;

        // ลบออกจาก Sheet "บันทึกการเปิด W/O"
        try {
          deleteFromWoSheet(rowUuid, informDate, woNo, eqCode);
        } catch(eWo) {}
      }
    }

    // ล้างรายการอะไหล่ใน SpareParts sheet ด้วย
    try {
      const spSheet = getOrCreateSparePartsSheet();
      const spData = spSheet.getDataRange().getValues();
      for (let s = spData.length - 1; s >= 1; s--) {
        const spUuid = (spData[s][0] != null) ? spData[s][0].toString().trim() : '';
        const spReqId = (spData[s][1] != null) ? spData[s][1].toString().trim() : '';
        if (spUuid.indexOf('MOCK-') === 0 || spReqId.indexOf('MCK-') === 0) {
          spSheet.deleteRow(s + 1);
        }
      }
    } catch(eSp) {}

    return deletedCount;
  } catch(e) {
    Logger.log('Error in clearMockupDataInternal: ' + e.message);
    return 0;
  }
}

/**
 * clearMockupData - ฟังก์ชันที่ถูกเรียกจาก Web App เพื่อล้างข้อมูลจำลองทั้งหมด
 */
function clearMockupData(empId) {
  if (empId && !ADMIN_IDS.includes(empId.toString().trim().toUpperCase())) {
    return { success: false, message: 'สิทธิ์ไม่ถูกต้อง: ฟังก์ชันนี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น' };
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังทำงาน กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const count = clearMockupDataInternal();
    clearDashboardCache();
    return {
      success: true,
      count: count,
      message: 'ลบข้อมูลจำลองทั้งหมดเรียบร้อยแล้ว (' + count + ' รายการ)'
    };
  } catch(error) {
    return { success: false, message: 'เกิดข้อผิดพลาดในการล้าง Mockup: ' + error.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * sendTestLineMockupNotification - ส่งการแจ้งเตือน LINE ทดสอบสำหรับการสาธิต
 */
function sendTestLineMockupNotification(empId) {
  if (empId && !ADMIN_IDS.includes(empId.toString().trim().toUpperCase())) {
    return { success: false, message: 'สิทธิ์ไม่ถูกต้อง: ฟังก์ชันนี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น' };
  }

  try {
    const now = new Date();
    const todayStr = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy');
    const timeStr = Utilities.formatDate(now, 'Asia/Bangkok', 'HH:mm');

    const result = sendLineFlexNotification({
      requestId: 'MCK-DEMO',
      equipmentCode: 'TLM-CB-015',
      equipmentName: 'CONVEYOR BELT (รถสายพานลำเลียงสัมภาระ)',
      damageAppearance: 'สายพานลำเลียงไม่หมุน มอเตอร์ขับสายพานมีเสียงดังผิดปกติ [ทดสอบระบบแจ้งเตือน LINE]',
      requesterName: 'Mr. Nuttasit Tippayanggoon',
      requesterId: 'TL206992',
      approverTel: '081-234-5678',
      informDate: todayStr,
      informTime: timeStr,
      uuid: 'MOCK-DEMO'
    });

    if (result && result.success) {
      return { success: true, message: 'ส่งแจ้งเตือน Flex Message เข้ากลุ่ม LINE สำเร็จเรียบร้อยแล้ว' };
    } else {
      return { success: false, message: 'ส่ง LINE ไม่สำเร็จ: ' + (result ? (result.message || result.error) : 'Unknown error') };
    }
  } catch(e) {
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + e.message };
  }
}

// ============================================================
// REAL-TIME ACTIVE USERS & GA4 ANALYTICS FUNCTIONS
// ============================================================

/**
 * recordUserHeartbeat - บันทึก Heartbeat ของผู้ใช้งานลงใน CacheService (รวดเร็ว ไม่กระทบ Quota ของ Sheet)
 */
function recordUserHeartbeat(clientData) {
  try {
    if (!clientData || !clientData.employeeId) {
      return { success: false, message: 'Invalid payload' };
    }

    const cache = CacheService.getScriptCache();
    const rawSessions = cache.get('ACTIVE_SESSIONS');
    let sessions = [];
    if (rawSessions) {
      try {
        sessions = JSON.parse(rawSessions);
      } catch (e) {
        sessions = [];
      }
    }

    const now = Date.now();
    const TIMEOUT_MS = 120000; // 2 minutes timeout

    // กรองเอาเฉพาะ Session ที่ยังไม่หมดอายุ (Active ภายใน 2 นาที)
    sessions = sessions.filter(function(s) {
      return (now - (s.lastPing || 0)) <= TIMEOUT_MS;
    });

    // อัปเดตหรือเพิ่มผู้ใช้นี้
    const empId = String(clientData.employeeId).toUpperCase();
    let found = false;
    for (let i = 0; i < sessions.length; i++) {
      if (String(sessions[i].employeeId).toUpperCase() === empId) {
        sessions[i].lastPing = now;
        sessions[i].fullName = clientData.fullName || sessions[i].fullName;
        sessions[i].role = clientData.role || sessions[i].role;
        sessions[i].deviceType = clientData.deviceType || sessions[i].deviceType;
        sessions[i].currentTab = clientData.currentTab || sessions[i].currentTab;
        found = true;
        break;
      }
    }

    if (!found) {
      sessions.push({
        employeeId: empId,
        fullName: clientData.fullName || empId,
        role: clientData.role || 'user',
        deviceType: clientData.deviceType || 'Desktop',
        currentTab: clientData.currentTab || 'requests',
        loginTime: now,
        lastPing: now
      });
    }

    // บันทึกกลับเข้า Cache ชั่วคราว 5 นาที (300 วินาที)
    cache.put('ACTIVE_SESSIONS', JSON.stringify(sessions), 300);

    const isAdmin = (clientData.role || '').toLowerCase() === 'admin';
    return {
      success: true,
      activeCount: sessions.length,
      activeUsers: isAdmin ? sessions : null,
      appVersionInfo: getAppVersionInfo()
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * removeUserHeartbeat - ลบผู้ใช้ออกจาก Active Sessions ทันทีที่กดออกจากระบบ (Logout)
 */
function removeUserHeartbeat(employeeId) {
  try {
    if (!employeeId) return { success: true };
    const cache = CacheService.getScriptCache();
    const rawSessions = cache.get('ACTIVE_SESSIONS');
    if (!rawSessions) return { success: true };
    let sessions = JSON.parse(rawSessions);
    const empId = String(employeeId).toUpperCase();
    sessions = sessions.filter(function(s) {
      return String(s.employeeId).toUpperCase() !== empId;
    });
    cache.put('ACTIVE_SESSIONS', JSON.stringify(sessions), 300);
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * getActiveUsersData - สำหรับ Admin กดรีเฟรชดูข้อมูลใน Modal
 */
function getActiveUsersData() {
  try {
    const cache = CacheService.getScriptCache();
    const rawSessions = cache.get('ACTIVE_SESSIONS');
    let sessions = [];
    if (rawSessions) {
      try {
        sessions = JSON.parse(rawSessions);
      } catch (e) {
        sessions = [];
      }
    }
    const now = Date.now();
    sessions = sessions.filter(function(s) {
      return (now - (s.lastPing || 0)) <= 120000;
    });

    const props = PropertiesService.getScriptProperties();
    const gaId = props.getProperty('GA_MEASUREMENT_ID') || '';

    return {
      success: true,
      activeCount: sessions.length,
      activeUsers: sessions,
      gaMeasurementId: gaId
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * saveGaMeasurementId - บันทึก GA4 Measurement ID ลงใน Script Properties
 */
function saveGaMeasurementId(measurementId) {
  try {
    const cleaned = (measurementId || '').trim().toUpperCase();
    const props = PropertiesService.getScriptProperties();
    if (!cleaned) {
      props.deleteProperty('GA_MEASUREMENT_ID');
      return { success: true, message: 'ลบ Measurement ID เรียบร้อย', gaMeasurementId: '' };
    }
    if (cleaned.indexOf('G-') !== 0) {
      return { success: false, message: 'รูปแบบ Measurement ID ไม่ถูกต้อง (ต้องขึ้นต้นด้วย G- เช่น G-ABC123XYZ)' };
    }
    props.setProperty('GA_MEASUREMENT_ID', cleaned);
    return { success: true, message: 'บันทึก Google Analytics Measurement ID สำเร็จ', gaMeasurementId: cleaned };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// ============================================================
// === PREVENTIVE MAINTENANCE (PM) MODULE ===
// ============================================================

/**
 * generateNextPmRequestId - สร้างเลขที่ใบงาน PM อัตโนมัติ (เช่น PM-202610-01)
 */
function generateNextPmRequestId(sheet, targetDate) {
  const d = targetDate || new Date();
  const yearStr = d.getFullYear().toString();
  const monthStr = String(d.getMonth() + 1).padStart(2, '0');
  const prefix = 'PM-' + yearStr + monthStr + '-';

  const data = sheet.getDataRange().getValues();
  let maxSeq = 0;
  for (let i = 1; i < data.length; i++) {
    const reqId = (data[i][1] || '').toString().trim().toUpperCase();
    if (reqId.startsWith(prefix)) {
      const seqStr = reqId.substring(prefix.length);
      const seq = parseInt(seqStr, 10);
      if (!isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return prefix + String(maxSeq + 1).padStart(2, '0');
}

/**
 * parsePmCheckLevelAndDamage_ - แยกแยะระดับ Check Level (A, B, C, MONTHLY) และข้อความ DamageAppearance
 * ตรวจ C/B/A (หลังตัด PM/CHECK/PLAN/SCHEDULE) ก่อนชื่อเดือน เพื่อให้ "PM DEC PLAN B" จับคู่ B-TLM ได้ถูกต้อง
 */
function parsePmCheckLevelAndDamage_(rawCheckLevel, eqCode, monthStr, explicitMonth) {
  const rawLvl = (rawCheckLevel || 'A').toString().trim().toUpperCase();
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  let detectedMonth = (explicitMonth || '').toString().trim().toUpperCase();
  if (!detectedMonth) {
    for (let mIdx = 0; mIdx < months.length; mIdx++) {
      const mName = months[mIdx];
      if (rawLvl === 'PM ' + mName || rawLvl === mName || new RegExp('\\b' + mName + '\\b').test(rawLvl)) {
        detectedMonth = mName;
        break;
      }
    }
  }

  const strippedLvl = rawLvl
    .replace(/\bPM\b/g, '')
    .replace(/\bCHECK\b/g, '')
    .replace(/\bPLAN\b/g, '')
    .replace(/\bSCHEDULE\b/g, '')
    .trim();

  let checkLevel = 'A';
  if (strippedLvl === 'C' || /\bC\b/.test(strippedLvl)) {
    checkLevel = 'C';
  } else if (strippedLvl === 'B' || /\bB\b/.test(strippedLvl)) {
    checkLevel = 'B';
  } else if (strippedLvl === 'A' || /\bA\b/.test(strippedLvl)) {
    checkLevel = 'A';
  } else if (detectedMonth || rawLvl.indexOf('MONTHLY') !== -1 || strippedLvl === 'M') {
    checkLevel = 'MONTHLY';
  }

  const isTb = (eqCode || '').toString().toUpperCase().indexOf('TLM-TB-') !== -1;
  let damageApp = 'PM ' + checkLevel;
  if (checkLevel === 'B' || checkLevel === 'C') {
    damageApp = detectedMonth ? ('PM ' + detectedMonth + ' PLAN ' + checkLevel) : ('PM ' + checkLevel);
  } else if (isTb || checkLevel === 'MONTHLY') {
    damageApp = 'PM ' + (detectedMonth || monthStr || '');
    if (isTb && checkLevel === 'A') {
      checkLevel = 'MONTHLY';
    }
  }

  return {
    checkLevel: checkLevel,
    damageApp: damageApp,
    explicitMonth: detectedMonth
  };
}

/**
 * createPmRequest - Admin สร้างใบงานแผน PM
 */
function createPmRequest(pmData, adminEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'คุณไม่มีสิทธิ์สร้างแผน PM (เฉพาะ Admin เท่านั้น)' };
    }

    const eqCode = (pmData.equipmentCode || '').toString().trim().toUpperCase();
    if (!eqCode) {
      return { success: false, message: 'กรุณาระบุรหัสอุปกรณ์' };
    }

    if (!isEquipmentInMaster(eqCode)) {
      return { success: false, message: 'รหัสอุปกรณ์ ' + eqCode + ' ไม่มีในระบบ GSE MASTER' };
    }

    const matchedEq = getEquipmentItemFromMaster(eqCode);
    const eqName = matchedEq ? (matchedEq.description || eqCode) : (pmData.equipmentName || eqCode);

    const rawLvl = (pmData.checkLevel || 'A').toString().trim().toUpperCase();
    const rawDate = pmData.planDate || pmData.targetDate || '';
    let planDateStr = '';
    if (rawDate) {
      const parsedD = parseDateString(rawDate);
      planDateStr = formatDateDMY(parsedD) || Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy');
    } else {
      planDateStr = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy');
    }
    const dObj = parseDateString(planDateStr);
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const monthStr = months[dObj.getMonth()];

    const parsedLvl = parsePmCheckLevelAndDamage_(rawLvl, eqCode, monthStr);
    const checkLevel = parsedLvl.checkLevel;
    const damageApp = parsedLvl.damageApp;

    // ค้นหาคีย์แม่แบบ Task Card
    let tplObj = null;
    try {
      tplObj = resolvePmTaskCard(eqCode, checkLevel === 'MONTHLY' ? 'A' : checkLevel, eqName);
    } catch(eTpl) {}
    const tplKeyStr = (tplObj && tplObj.folder) ? (tplObj.folder.replace(/-TLM$/, '') + '-' + (checkLevel === 'MONTHLY' ? 'A' : checkLevel) + '-TLM') : '';

    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const uuid = Utilities.getUuid();
    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informTime = Utilities.formatDate(now, 'Asia/Bangkok', 'HH:mm');

    const requestId = generateNextPmRequestId(sheet, dObj);
    const cleanWo = pmData.workOrderNo ? pmData.workOrderNo.toString().trim().replace(/\D/g, '') : '';

    const isNonEng = eqCode.indexOf('TLM-TB-') === 0 ||
                     eqCode.indexOf('TLM-BC-') === 0 ||
                     eqCode.indexOf('TLM-ES-') === 0 ||
                     eqCode.indexOf('TLM-N2-') === 0 ||
                     (eqCode.indexOf('TLM-PS-') === 0 && tplKeyStr.indexOf('PS-TLD-404') === -1);
    const hrKmVal = pmData.hrKm || (isNonEng ? 'N/A' : '');

    const rowData = [
      uuid,                                   // A - UUID
      requestId,                              // B - เลขที่ใบแจ้งซ่อม (PM-YYYYMM-XX)
      planDateStr,                            // C - วันที่แจ้งซ่อม / วันตามแผน
      informTime,                             // D - เวลา
      toSheetPlainTextValue(eqName),          // E - ชื่ออุปกรณ์
      toSheetPlainTextValue(eqCode),          // F - รหัสอุปกรณ์
      toSheetPlainTextValue(hrKmVal),         // G - ชม./กม.
      planDateStr,                            // H - วันที่ต้องการใช้
      toSheetPlainTextValue(damageApp),       // I - อาการเสีย ("PM A", "PM OCT" ฯลฯ)
      'Admin (แผน PM)',                       // J - ผู้แจ้ง
      empId,                                  // K - รหัสพนักงานผู้แจ้ง
      ADMIN_PROFILES[empId] || empId,         // L - ผู้อนุมัติ
      'GSE Maintenance',                      // M - Tel / แผนก
      'รอดำเนินการ',                           // N - สถานะ (default)
      planDateStr,                            // O - วันที่รับแจ้ง
      informTime,                             // P - เวลารับแจ้ง
      empId,                                  // Q - ผู้รับแจ้ง
      cleanWo,                                // R - เลขที่ใบสั่งงาน (W/O)
      timestamp,                              // S - Timestamp
      timestamp                               // T - LastModified
    ];

    const serialNo = matchedEq ? (matchedEq.serialNo || '') : '';
    const initialChecklistData = {
      gseNumber: eqCode,
      serialNo: serialNo,
      chaNo: 'N/A',
      engNo: 'N/A',
      hrMeter: hrKmVal,
      workOrderNo: cleanWo,
      checkLevel: checkLevel,
      notes: pmData.notes || '',
      sectionB: [],
      sectionC: [],
      checklist: [],
      defectFound: 'NO',
      rectification: '',
      materials: [],
      reportedBy: '',
      verifiedBy: '',
      completeDate: ''
    };

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const fullRow = new Array(headers.length).fill('');
    for (let c = 0; c < rowData.length && c < fullRow.length; c++) {
      fullRow[c] = rowData[c];
    }
    const setColVal = function(colName, val) {
      const idx = headers.indexOf(colName);
      if (idx >= 0) fullRow[idx] = val;
    };
    setColVal('Priority', 'PM');
    setColVal('PmCheckLevel', checkLevel);
    setColVal('PmTaskCardTemplate', tplKeyStr);
    setColVal('WoSheetStatus', 'OPEN');
    setColVal('PmChecklistData', JSON.stringify(initialChecklistData));

    sheet.appendRow(fullRow);

    // ซิงค์ไปยัง Sheet "บันทึกการเปิด W/O" พร้อมระบุคนเปิดใบงานและวันที่เปิดทันที
    syncToWoSheetOnCreate(uuid, {
      informDate: planDateStr,
      receivedDate: planDateStr,
      equipmentCode: eqCode,
      damageAppearance: damageApp,
      workOrderNo: cleanWo,
      openedBy: empId,
      priority: 'PM',
      requestId: requestId,
      isPm: true
    });

    SpreadsheetApp.flush();

    const createdReqObj = {
      UUID: uuid,
      RequestID: requestId,
      InformDate: planDateStr,
      InformTime: informTime,
      EquipmentName: eqName,
      EquipmentCode: eqCode,
      HrKm: hrKmVal,
      DueDate: planDateStr,
      DamageAppearance: damageApp,
      RequesterName: 'Admin (แผน PM)',
      RequesterID: empId,
      ApproverName: ADMIN_PROFILES[empId] || empId,
      ApproverTel: 'GSE Maintenance',
      Status: 'รอดำเนินการ',
      ReceivedDate: planDateStr,
      ReceivedTime: informTime,
      ReceivedBy: empId,
      WorkOrderNo: cleanWo,
      WoSheetStatus: 'OPEN',
      Timestamp: timestamp,
      LastModified: timestamp,
      Priority: 'PM',
      PmCheckLevel: checkLevel,
      PmTaskCardTemplate: tplKeyStr,
      SerialNo: serialNo,
      PmChecklistData: JSON.stringify(initialChecklistData)
    };

    clearDashboardCache();
    return {
      success: true,
      message: 'สร้างงานแผน PM เลขที่ ' + requestId + ' (' + eqCode + ' - ' + damageApp + ') เรียบร้อยแล้ว',
      uuid: uuid,
      requestId: requestId,
      request: createdReqObj
    };
  } catch(err) {
    Logger.log('Error in createPmRequest: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * updatePmWorkOrder - Admin แก้ไขข้อมูลแผน PM (รหัสอุปกรณ์, ระดับ Check, วันที่ตามแผน, เลข W/O, ชม./กม., หมายเหตุ) และซิงค์ลงชีต W/O ทันที
 */
function updatePmWorkOrder(uuid, workOrderNo, targetDate, checkLevel, adminEmpId, extraData) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const extra = extraData || {};
    const targetUuid = (uuid || '').toString().trim();
    const targetReqId = (extra.requestId || '').toString().trim();
    if (!targetUuid && !targetReqId) return { success: false, message: 'ไม่พบรหัสงาน PM' };

    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'เฉพาะ Admin เท่านั้นที่สามารถแก้ไขข้อมูลแผน PM ได้' };
    }

    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    const headers = allData[0];
    let rowIndex = -1;

    for (let i = 1; i < allData.length; i++) {
      const rowU = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const rowR = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if ((targetUuid && rowU === targetUuid) || (targetReqId && rowR === targetReqId)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลงาน PM ในระบบ' };
    }

    const actualUuid = (allData[rowIndex - 1][0] || targetUuid || Utilities.getUuid()).toString().trim();
    if (!allData[rowIndex - 1][0]) {
      sheet.getRange(rowIndex, 1).setValue(actualUuid);
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const cleanWo = (workOrderNo || '').toString().trim().replace(/\D/g, '');

    // 1. อัปเดตรหัสและชื่ออุปกรณ์ (หาก Admin แก้ไข)
    let eqCode = (extra.equipmentCode || allData[rowIndex - 1][5] || '').toString().trim().toUpperCase();
    let eqName = (extra.equipmentName || allData[rowIndex - 1][4] || eqCode).toString().trim();
    let serialNo = '';
    if (eqCode) {
      const matchedEq = getEquipmentItemFromMaster(eqCode);
      if (matchedEq) {
        eqCode = matchedEq.gseNo || eqCode;
        eqName = matchedEq.description || eqName;
        serialNo = matchedEq.serialNo || '';
      }
      sheet.getRange(rowIndex, 5).setValue(eqName); // Col E - EquipmentName
      sheet.getRange(rowIndex, 6).setValue(eqCode); // Col F - EquipmentCode
    }

    // 2. อัปเดตวันที่ตามแผน (Target Date)
    let informDateStr = formatDateDMY(allData[rowIndex - 1][2]);
    if (targetDate) {
      const parsedD = parseDateString(targetDate);
      if (parsedD) {
        informDateStr = formatDateDMY(parsedD);
        sheet.getRange(rowIndex, 3).setValue(informDateStr); // Col C - InformDate
        sheet.getRange(rowIndex, 8).setValue(informDateStr); // Col H - DueDate
      }
    }
    const dObj = parseDateString(informDateStr);
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const monthStr = months[dObj.getMonth()];

    // 3. อัปเดตระดับการตรวจ (Check Level) และ DamageAppearance (เช่น PM A, PM B, PM C, PM OCT)
    let damageApp = (allData[rowIndex - 1][8] || 'PM A').toString().trim();
    let normLvl = (allData[rowIndex - 1][headers.indexOf('PmCheckLevel')] || 'A').toString().trim();
    if (checkLevel) {
      const parsedLvl = parsePmCheckLevelAndDamage_(checkLevel, eqCode, monthStr);
      normLvl = parsedLvl.checkLevel;
      damageApp = parsedLvl.damageApp;
      sheet.getRange(rowIndex, 9).setValue(damageApp); // Col I - DamageAppearance
      const checkLevelCol = headers.indexOf('PmCheckLevel') + 1;
      if (checkLevelCol > 0) sheet.getRange(rowIndex, checkLevelCol).setValue(normLvl);

      let tplObj = null;
      try {
        tplObj = resolvePmTaskCard(eqCode, normLvl === 'MONTHLY' ? 'A' : normLvl, eqName);
      } catch(eTpl) {}
      const tplKeyStr = (tplObj && tplObj.folder) ? (tplObj.folder.replace(/-TLM$/, '') + '-' + (normLvl === 'MONTHLY' ? 'A' : normLvl) + '-TLM') : '';
      const tplCol = headers.indexOf('PmTaskCardTemplate') + 1;
      if (tplCol > 0 && tplKeyStr) sheet.getRange(rowIndex, tplCol).setValue(tplKeyStr);
    }
    const finalTplColIdx = headers.indexOf('PmTaskCardTemplate');
    const finalTplKey = (finalTplColIdx >= 0) ? (sheet.getRange(rowIndex, finalTplColIdx + 1).getValue() || '').toString().trim() : '';

    // 4. อัปเดตชม./กม. (HR / KM) และเลข W/O
    const isNonEngUpd = eqCode.indexOf('TLM-TB-') === 0 ||
                        eqCode.indexOf('TLM-BC-') === 0 ||
                        eqCode.indexOf('TLM-ES-') === 0 ||
                        eqCode.indexOf('TLM-N2-') === 0 ||
                        (eqCode.indexOf('TLM-PS-') === 0 && eqCode !== 'TLM-PS-072' && eqCode !== 'TLM-PS-073');
    let updHrVal = (extra.hrKm !== undefined && extra.hrKm !== null) ? extra.hrKm.toString().trim() : '';
    if (isNonEngUpd && (!updHrVal || updHrVal === '-' || updHrVal === '0')) {
      updHrVal = 'N/A';
    }
    if (extra.hrKm !== undefined && extra.hrKm !== null) {
      sheet.getRange(rowIndex, 7).setValue(updHrVal); // Col G - HrKm
    }
    sheet.getRange(rowIndex, 18).setValue(cleanWo); // Col R - WorkOrderNo
    sheet.getRange(rowIndex, 17).setValue(empId);   // Col Q - ReceivedBy
    sheet.getRange(rowIndex, 20).setValue(timestamp);

    // 5. อัปเดตข้อมูลใน PmChecklistData JSON
    const pmDataCol = headers.indexOf('PmChecklistData') + 1;
    let pmObj = {};
    if (pmDataCol > 0) {
      try {
        const curJson = sheet.getRange(rowIndex, pmDataCol).getValue();
        if (curJson) pmObj = JSON.parse(curJson);
      } catch(e) {}
      pmObj.gseNumber = eqCode;
      if (serialNo) pmObj.serialNo = serialNo;
      pmObj.workOrderNo = cleanWo;
      if (extra.hrKm !== undefined && extra.hrKm !== null) pmObj.hrMeter = updHrVal;
      else if (isNonEngUpd && (!pmObj.hrMeter || pmObj.hrMeter === '-')) pmObj.hrMeter = 'N/A';
      if (extra.notes !== undefined && extra.notes !== null) pmObj.notes = extra.notes;
      if (checkLevel) pmObj.checkLevel = normLvl;
      sheet.getRange(rowIndex, pmDataCol).setValue(JSON.stringify(pmObj));
    }

    // 6. ซิงค์ไปยัง Sheet "บันทึกการเปิด W/O"
    const curStatus = (allData[rowIndex - 1][13] || 'รอดำเนินการ').toString().trim();
    const oldEqCodePm = (allData[rowIndex - 1][5] || '').toString().trim();
    const oldInfDatePm = allData[rowIndex - 1][2];
    const techCompleteDatePm = allData[rowIndex - 1][25] || allData[rowIndex - 1][28] || '';
    syncToWoSheetOnUpdate(actualUuid, {
      informDate: informDateStr,
      receivedDate: formatDateDMY(allData[rowIndex - 1][14]) || informDateStr,
      equipmentCode: eqCode,
      damageAppearance: damageApp,
      workOrderNo: cleanWo,
      status: curStatus,
      completeDate: techCompleteDatePm,
      priority: 'PM',
      isPm: true
    }, empId, 'admin', {
      oldEquipmentCode: oldEqCodePm,
      oldInformDate: oldInfDatePm
    });

    SpreadsheetApp.flush();
    clearDashboardCache();

    return {
      success: true,
      uuid: actualUuid,
      equipmentCode: eqCode,
      equipmentName: eqName,
      workOrderNo: cleanWo,
      informDate: informDateStr,
      damageAppearance: damageApp,
      pmCheckLevel: normLvl,
      pmTaskCardTemplate: finalTplKey,
      hrKm: (extra.hrKm !== undefined) ? extra.hrKm : (allData[rowIndex - 1][6] || ''),
      pmChecklistData: JSON.stringify(pmObj),
      message: 'แก้ไขข้อมูลแผน PM (' + eqCode + ' - ' + damageApp + ') เรียบร้อยแล้ว'
    };
  } catch (err) {
    Logger.log('Error in updatePmWorkOrder: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * importPmMonthlyPlan - Admin นำเข้าแผน PM ประจำเดือนครั้งละหลายสิบ/หลายร้อยคันพร้อมกัน
 * ใช้ระบบ True Batch Write (setValues & setNotes รวดเดียว) ลงทั้ง:
 *   1. ชีต Requests (ในไฟล์ Spreadsheet ระบบหลัก)
 *   2. ชีต หน้าเก็บข้อมูล <เดือน> <ปี> (ในไฟล์ บันทึกการเปิด W/O)
 * ป้องกันปัญหา Google Apps Script ค้างหรือ Timeout เมื่อนำเข้ามากกว่า 100+ รายการ
 */
function importPmMonthlyPlan(planList, adminEmpId) {
  if (!planList || !Array.isArray(planList) || planList.length === 0) {
    return { success: false, message: 'ไม่พบรายการแผน PM ที่จะนำเข้า' };
  }

  ensureDynamicUserProfilesLoaded();
  const empId = (adminEmpId || '').toString().trim().toUpperCase();
  if (!ADMIN_IDS.includes(empId)) {
    return { success: false, message: 'คุณไม่มีสิทธิ์นำเข้าแผน PM (เฉพาะ Admin เท่านั้น)' };
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    // 1. โหลดข้อมูล GSE MASTER ครั้งเดียวเข้า Map ในหน่วยความจำ
    const masterList = getEquipmentList(false) || [];
    const masterMap = {};
    for (let m = 0; m < masterList.length; m++) {
      const normKey = (masterList[m].gseNo || '').toString().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (normKey) masterMap[normKey] = masterList[m];
    }

    // 2. เปิดชีต Requests และอ่าน Header + เลขลำดับ PM-YYYYMM-XX ล่าสุดครั้งเดียว
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const existingData = sheet.getDataRange().getValues();
    const headers = existingData[0] || [];
    const colIdxMap = {};
    for (let c = 0; c < headers.length; c++) {
      colIdxMap[headers[c]] = c;
    }

    // นับลำดับสูงสุดของแต่ละเดือน (เช่น PM-202611-) ในหน่วยความจำ
    const seqMap = {};
    for (let r = 1; r < existingData.length; r++) {
      const rid = (existingData[r][1] || '').toString().trim();
      const mSeq = rid.match(/^(PM-\d{6}-)(\d+)$/);
      if (mSeq) {
        const pfx = mSeq[1];
        const num = parseInt(mSeq[2], 10);
        if (!seqMap[pfx] || num > seqMap[pfx]) seqMap[pfx] = num;
      }
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informTime = Utilities.formatDate(now, 'Asia/Bangkok', 'HH:mm');
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

    const newRequestRows = [];
    const createdRequests = [];
    const errors = [];
    const affectedMonthsMap = {}; // เก็บเดือนที่มีการนำเข้าเพื่อซิงค์ลงชีต W/O รวดเดียว

    for (let i = 0; i < planList.length; i++) {
      const item = planList[i];
      if (!item || !item.equipmentCode || !item.equipmentCode.toString().trim()) continue;

      let eqCode = item.equipmentCode.toString().trim().toUpperCase();
      const normEq = eqCode.replace(/[^A-Z0-9]/g, '');
      const matchedEq = masterMap[normEq] || null;

      if (!matchedEq && !/^TLM-[A-Z0-9]{1,4}-\d{2,4}[A-Z]?$/i.test(eqCode)) {
        errors.push(eqCode + ': รหัสอุปกรณ์ไม่อยู่ในรูปแบบมาตรฐาน TLM-');
        continue;
      }

      if (matchedEq && matchedEq.gseNo) {
        eqCode = matchedEq.gseNo;
      }
      const eqName = matchedEq ? (matchedEq.description || eqCode) : (item.equipmentName || eqCode);
      const serialNo = matchedEq ? (matchedEq.serialNo || '') : (item.serialNo || '');

      const rawLvl = (item.checkLevel || 'A').toString().trim().toUpperCase();
      const rawDate = item.planDate || item.targetDate || '';
      let planDateStr = '';
      if (rawDate) {
        const parsedD = parseDateString(rawDate);
        planDateStr = formatDateDMY(parsedD) || Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy');
      } else {
        planDateStr = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy');
      }
      const dObj = parseDateString(planDateStr) || now;
      const monthStr = months[dObj.getMonth()];
      const yearStr = dObj.getFullYear();

      const parsedLvl = parsePmCheckLevelAndDamage_(rawLvl, eqCode, monthStr);
      const checkLevel = parsedLvl.checkLevel;
      const damageApp = parsedLvl.damageApp;

      let tplKeyStr = item.templateKey || '';
      if (!tplKeyStr) {
        try {
          const tplObj = resolvePmTaskCard(eqCode, checkLevel === 'MONTHLY' ? 'A' : checkLevel, eqName);
          if (tplObj && tplObj.folder) {
            tplKeyStr = tplObj.folder.replace(/-TLM$/, '') + '-' + (checkLevel === 'MONTHLY' ? 'A' : checkLevel) + '-TLM';
          }
        } catch (eTpl) {}
      }

      // สร้างเลขที่ใบงาน PM-YYYYMM-XX ต่อเนื่องกันในหน่วยความจำ
      const pfx = 'PM-' + yearStr + String(dObj.getMonth() + 1).padStart(2, '0') + '-';
      const nextSeq = (seqMap[pfx] || 0) + 1;
      seqMap[pfx] = nextSeq;
      const requestId = pfx + String(nextSeq).padStart(2, '0');

      const uuid = Utilities.getUuid();
      const cleanWo = item.workOrderNo ? item.workOrderNo.toString().trim().replace(/\D/g, '') : '';
      const isNonEng = eqCode.indexOf('TLM-TB-') === 0 ||
                       eqCode.indexOf('TLM-BC-') === 0 ||
                       eqCode.indexOf('TLM-ES-') === 0 ||
                       eqCode.indexOf('TLM-N2-') === 0 ||
                       (eqCode.indexOf('TLM-PS-') === 0 && tplKeyStr.indexOf('PS-TLD-404') === -1);
      const hrKmVal = item.hrKm || (isNonEng ? 'N/A' : '');

      const initialChecklistData = {
        gseNumber: eqCode,
        serialNo: serialNo,
        chaNo: 'N/A',
        engNo: 'N/A',
        hrMeter: hrKmVal,
        workOrderNo: cleanWo,
        checkLevel: checkLevel,
        notes: item.notes || '',
        sectionB: [],
        sectionC: [],
        checklist: [],
        defectFound: 'NO',
        rectification: '',
        materials: [],
        reportedBy: '',
        verifiedBy: '',
        completeDate: ''
      };
      const pmJsonStr = JSON.stringify(initialChecklistData);

      const baseRow = [
        uuid,                                   // A - UUID
        requestId,                              // B - เลขที่ใบแจ้งซ่อม (PM-YYYYMM-XX)
        planDateStr,                            // C - วันที่แจ้งซ่อม / วันตามแผน
        informTime,                             // D - เวลา
        eqName,                                 // E - ชื่ออุปกรณ์
        eqCode,                                 // F - รหัสอุปกรณ์
        hrKmVal,                                // G - ชม./กม.
        planDateStr,                            // H - วันที่ต้องการใช้
        damageApp,                              // I - อาการเสีย ("PM A", "PM NOV" ฯลฯ)
        'Admin (แผน PM)',                       // J - ผู้แจ้ง
        empId,                                  // K - รหัสพนักงานผู้แจ้ง
        ADMIN_PROFILES[empId] || empId,         // L - ผู้อนุมัติ
        'GSE Maintenance',                      // M - Tel / แผนก
        'รอดำเนินการ',                           // N - สถานะ (default)
        planDateStr,                            // O - วันที่รับแจ้ง
        informTime,                             // P - เวลารับแจ้ง
        empId,                                  // Q - ผู้รับแจ้ง
        cleanWo,                                // R - เลขที่ใบสั่งงาน (W/O)
        timestamp,                              // S - Timestamp
        timestamp                               // T - LastModified
      ];

      const fullRow = new Array(headers.length).fill('');
      for (let c = 0; c < baseRow.length && c < fullRow.length; c++) {
        fullRow[c] = baseRow[c];
      }
      if (colIdxMap['Priority'] !== undefined) fullRow[colIdxMap['Priority']] = 'PM';
      if (colIdxMap['PmCheckLevel'] !== undefined) fullRow[colIdxMap['PmCheckLevel']] = checkLevel;
      if (colIdxMap['PmTaskCardTemplate'] !== undefined) fullRow[colIdxMap['PmTaskCardTemplate']] = tplKeyStr;
      if (colIdxMap['WoSheetStatus'] !== undefined) fullRow[colIdxMap['WoSheetStatus']] = 'OPEN';
      if (colIdxMap['PmChecklistData'] !== undefined) fullRow[colIdxMap['PmChecklistData']] = pmJsonStr;

      newRequestRows.push(fullRow);

      const monthKey = dObj.getFullYear() + '-' + dObj.getMonth();
      if (!affectedMonthsMap[monthKey]) {
        affectedMonthsMap[monthKey] = { dateObj: dObj, items: [] };
      }
      const createdItem = {
        UUID: uuid,
        RequestID: requestId,
        InformDate: planDateStr,
        InformTime: informTime,
        EquipmentName: eqName,
        EquipmentCode: eqCode,
        SerialNo: serialNo,
        HrKm: hrKmVal,
        DueDate: planDateStr,
        DamageAppearance: damageApp,
        RequesterName: 'Admin (แผน PM)',
        RequesterID: empId,
        ApproverName: ADMIN_PROFILES[empId] || empId,
        ApproverTel: 'GSE Maintenance',
        Status: 'รอดำเนินการ',
        ReceivedDate: planDateStr,
        ReceivedTime: informTime,
        ReceivedBy: empId,
        WorkOrderNo: cleanWo,
        Priority: 'PM',
        PmCheckLevel: checkLevel,
        PmTaskCardTemplate: tplKeyStr,
        WoSheetStatus: 'OPEN',
        PmChecklistData: pmJsonStr
      };
      affectedMonthsMap[monthKey].items.push(createdItem);
      createdRequests.push(createdItem);
    }

    if (newRequestRows.length === 0) {
      return {
        success: false,
        count: 0,
        total: planList.length,
        message: 'ไม่มีรายการที่สามารถนำเข้าได้' + (errors.length > 0 ? (' (' + errors.slice(0, 3).join(', ') + ')') : '')
      };
    }

    // 3. เขียนลงชีต Requests รวดเดียวด้วย Batch setValues()
    const startRow = sheet.getLastRow() + 1;
    const neededMaxRow = startRow + newRequestRows.length + 5;
    if (sheet.getMaxRows() < neededMaxRow) {
      sheet.insertRowsAfter(sheet.getMaxRows(), neededMaxRow - sheet.getMaxRows());
    }
    sheet.getRange(startRow, 1, newRequestRows.length, headers.length).setValues(newRequestRows);
    SpreadsheetApp.flush();

    // 4. ต่อท้ายรายการใหม่ลงชีต "หน้าเก็บข้อมูล <เดือน> <ปี>" ในไฟล์ บันทึกการเปิด W/O โดยไม่ล้างข้อมูลเดิม
    const monthKeys = Object.keys(affectedMonthsMap);
    const woWarnings = [];
    for (let mk = 0; mk < monthKeys.length; mk++) {
      const entry = affectedMonthsMap[monthKeys[mk]];
      try {
        const woSheet = getOrCreateWoMonthSheet(entry.dateObj);
        if (woSheet) {
          appendBatchItemsToWoSheet_(woSheet, entry.items);
          SpreadsheetApp.flush();
        } else {
          woWarnings.push(getWoSheetTabName(entry.dateObj));
        }
      } catch (woErr) {
        Logger.log('Warning in batch W/O sync: ' + woErr.message);
        woWarnings.push(getWoSheetTabName(entry.dateObj) + ' (' + woErr.message + ')');
      }
    }

    clearDashboardCache();

    let resultMsg = 'นำเข้าแผน PM สำเร็จ ' + createdRequests.length + ' รายการ';
    if (woWarnings.length > 0) {
      resultMsg += ' (บันทึกลงชีต Requests สำเร็จ แต่ซิงค์ชีต W/O มีคำเตือน: ' + woWarnings.join(', ') + ')';
    } else {
      resultMsg += ' (บันทึกลงชีต Requests และต่อท้ายในชีตบันทึกการเปิด W/O เรียบร้อย)';
    }
    if (errors.length > 0) {
      resultMsg += ' [ข้าม ' + errors.length + ' รายการ]';
    }

    return {
      success: true,
      count: createdRequests.length,
      total: planList.length,
      requests: createdRequests,
      woWarnings: woWarnings,
      message: resultMsg
    };
  } catch (err) {
    Logger.log('Error in importPmMonthlyPlan: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการนำเข้าแบบกลุ่ม: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * getPmDashboardData - ดึงรายการงาน PM ทั้งหมด
 */
function getPmDashboardData(monthNum, yearNum) {
  try {
    const allRequests = getRequests();
    const pmRequests = [];
    const targetMonth = monthNum ? parseInt(monthNum, 10) - 1 : -1;
    const targetYear = yearNum ? parseInt(yearNum, 10) : -1;

    for (let i = 0; i < allRequests.length; i++) {
      const req = allRequests[i];
      const isPm = (req.Priority === 'PM' ||
                    (req.RequestID && req.RequestID.toString().startsWith('PM')) ||
                    (req.DamageAppearance && req.DamageAppearance.toString().startsWith('PM')));
      if (!isPm) continue;

      if (targetMonth !== -1 && targetYear !== -1) {
        const dObj = parseDateString(req.InformDate);
        if (dObj.getMonth() !== targetMonth || dObj.getFullYear() !== targetYear) {
          continue;
        }
      }

      let tpl = null;
      let checkLvl = req.PmCheckLevel || 'A';
      if (!req.PmCheckLevel && req.DamageAppearance) {
        const parts = req.DamageAppearance.toString().split(' ');
        if (parts.length >= 2) checkLvl = parts[1];
      }
      tpl = resolvePmTaskCard(req.EquipmentCode, checkLvl, req.EquipmentName);

      let checklistProgress = { total: tpl ? tpl.itemCount : 0, completed: 0, defects: 0 };
      const rawJson = req.PmChecklistData || req.MaintenanceDetails;
      if (rawJson && typeof rawJson === 'string' && rawJson.startsWith('{')) {
        try {
          const detail = JSON.parse(rawJson);
          req._pmDetail = detail;
          if (detail.checklist && Array.isArray(detail.checklist)) {
            let passCount = 0, defectCount = 0;
            detail.checklist.forEach(function(item) {
              if (item.checked === true || item.status === 'PASS' || item.status === 'NA') passCount++;
              if (item.status === 'DEFECT') defectCount++;
            });
            checklistProgress.completed = passCount + defectCount;
            checklistProgress.defects = defectCount;
            if (detail.checklist.length > checklistProgress.total) {
              checklistProgress.total = detail.checklist.length;
            }
          }
        } catch(e) {}
      }

      req._checklistProgress = checklistProgress;
      req._taskCardTemplate = tpl;
      pmRequests.push(req);
    }

    return {
      success: true,
      requests: pmRequests
    };
  } catch(err) {
    Logger.log('Error in getPmDashboardData: ' + err.message);
    return { success: false, requests: [], message: err.message };
  }
}

/**
 * submitPmTaskCardReport - ช่างบันทึกผลการตรวจ Task Card และส่งต่อให้ Supervisor ตรวจสอบ
 */
function submitPmTaskCardReport(uuid, pmReport, userEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบรหัสงาน PM' };
    const empId = (userEmpId || '').toString().trim().toUpperCase();
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลงาน PM ในระบบ' };
    }

    // ตรวจสอบสิทธิ์ล็อกงานที่ถูก Assign (ฝั่ง Server)
    const pmHeadersRow = allData[0] || [];
    const pmAssignedIdsColIdx = pmHeadersRow.indexOf('AssignedTechIds');
    const pmAssignedNamesColIdx = pmHeadersRow.indexOf('AssignedTechNames');
    const pmExistingAssignedIds = pmAssignedIdsColIdx !== -1 ? (allData[rowIndex - 1][pmAssignedIdsColIdx] || '').toString().trim() : '';
    const pmExistingAssignedNames = pmAssignedNamesColIdx !== -1 ? (allData[rowIndex - 1][pmAssignedNamesColIdx] || '').toString().trim() : '';
    if (pmExistingAssignedIds && empId) {
      const pmCallerRole = resolveEmployeeRole_(empId);
      if (!canActorCloseAssignedJob_(pmExistingAssignedIds, empId, pmCallerRole)) {
        return {
          success: false,
          message: 'ไม่สามารถบันทึกปิดงาน PM ได้: ใบงานนี้ถูกมอบหมายให้ ' + (pmExistingAssignedNames || pmExistingAssignedIds) + ' เป็นผู้ปิดงาน (หากต้องการเปลี่ยนผู้รับผิดชอบ กรุณาติดต่อ Senior / Lead Technician)'
        };
      }
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informDate = allData[rowIndex - 1][2] || '';
    const dateCheck = resolveAndValidateActionDate_(pmReport && pmReport.completeDate, pmReport && pmReport.completeTime, informDate, now);
    if (!dateCheck.valid) {
      return { success: false, message: dateCheck.message };
    }
    const todayStr = dateCheck.dateStr;
    const timeStr = dateCheck.timeStr;

    const act1 = (pmReport.actionBy1 || empId).toString().trim().toUpperCase();
    let act2 = (pmReport.actionBy2 || '').toString().trim().toUpperCase();
    let act3 = (pmReport.actionBy3 || '').toString().trim().toUpperCase();
    if (act2 && act2 === act1) act2 = '';
    if (act3 && (act3 === act1 || act3 === act2)) act3 = '';

    const resolvePerformerName = function(code) {
      if (!code) return '';
      return resolveAnyProfileName_(code) || code;
    };
    const techName = resolvePerformerName(act1);

    // ปรับสถานะเป็น 'รอ Supervisor ตรวจสอบ' และล้าง ReworkReason เดิม (ถ้ามี)
    sheet.getRange(rowIndex, 14).setValue('รอ Supervisor ตรวจสอบ');
    sheet.getRange(rowIndex, 20).setValue(timestamp); // LastModified
    sheet.getRange(rowIndex, 47).setValue('');        // Clear ReworkReason (Col AU)

    const curEqCode = (allData[rowIndex - 1][5] || '').toString().trim().toUpperCase();
    const isNonEngSub = curEqCode.indexOf('TLM-TB-') === 0 ||
                        curEqCode.indexOf('TLM-BC-') === 0 ||
                        curEqCode.indexOf('TLM-ES-') === 0 ||
                        curEqCode.indexOf('TLM-N2-') === 0 ||
                        (curEqCode.indexOf('TLM-PS-') === 0 && curEqCode !== 'TLM-PS-072' && curEqCode !== 'TLM-PS-073');
    let finalHrMeter = (pmReport.hrMeter || pmReport.hrKm || '').toString().trim();
    if (isNonEngSub && (!finalHrMeter || finalHrMeter === '-' || finalHrMeter === '0')) {
      finalHrMeter = 'N/A';
    }
    if (pmReport.hrKm !== undefined && pmReport.hrKm !== null) {
      sheet.getRange(rowIndex, 7).setValue(finalHrMeter);
    }

    // หากมีการระบุหรืออัปเดตเลข W/O มาพร้อมกัน
    let woNo = (allData[rowIndex - 1][17] || '').toString().trim();
    if (pmReport.workOrderNo !== undefined && pmReport.workOrderNo !== null && pmReport.workOrderNo !== '-') {
      const cleanedWo = pmReport.workOrderNo.toString().trim().replace(/\D/g, '');
      if (cleanedWo) {
        woNo = cleanedWo;
        sheet.getRange(rowIndex, 18).setValue(woNo);
      }
    }

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const pmDataCol = headers.indexOf('PmChecklistData') + 1;
    const maintCol = headers.indexOf('MaintenanceDetails') + 1 || 21;

    // ช่างผู้ปฏิบัติงาน (เรียงชื่อลงมาในช่อง reportedBy โดยไม่มีเลขลำดับนำหน้า)
    const techNamesList = [];
    if (act1) techNamesList.push(resolvePerformerName(act1));
    if (act2 && act2 !== act1) techNamesList.push(resolvePerformerName(act2));
    if (act3 && act3 !== act1 && act3 !== act2) techNamesList.push(resolvePerformerName(act3));
    const defaultReportedBy = techNamesList.join('\n');

    let serialNoVal = (pmReport.serialNo || '').toString().trim();
    if (!serialNoVal || serialNoVal === '-') {
      const eqItem = getEquipmentItemFromMaster(allData[rowIndex - 1][5]);
      if (eqItem && eqItem.serialNo) serialNoVal = eqItem.serialNo;
    }

    const reportObj = {
      gseNumber: allData[rowIndex - 1][5] || '',
      serialNo: serialNoVal,
      chaNo: 'N/A',
      engNo: 'N/A',
      hrMeter: finalHrMeter,
      workOrderNo: woNo,
      checkLevel: (allData[rowIndex - 1][headers.indexOf('PmCheckLevel')] || allData[rowIndex - 1][8] || '').toString().trim(),
      sectionB: Array.isArray(pmReport.sectionB) ? pmReport.sectionB : [],
      sectionC: Array.isArray(pmReport.sectionC) ? pmReport.sectionC : [],
      checklist: Array.isArray(pmReport.checklist) ? pmReport.checklist : [],
      defectFound: (pmReport.defectFound || 'NO').toString().toUpperCase().trim(),
      rectification: pmReport.rectification || '',
      materials: Array.isArray(pmReport.materials) ? pmReport.materials : [],
      reportedBy: (pmReport.reportedBy || defaultReportedBy).toString().trim(),
      verifiedBy: '',
      verifiedDate: '',
      reworkReason: '',
      completedAt: timestamp,
      completeDate: todayStr,
      completeTime: timeStr
    };
    const reportJson = JSON.stringify(reportObj);

    if (pmDataCol > 0) setPlainTextCell(sheet, rowIndex, pmDataCol, reportJson);
    setPlainTextCell(sheet, rowIndex, maintCol, reportJson);

    // บันทึกช่างผู้ทำและวันเวลาที่ทำเสร็จลงคอลัมน์ V, W, X, Z, AA, AB, AC, AD
    setPlainTextCell(sheet, rowIndex, 22, act1);
    setPlainTextCell(sheet, rowIndex, 23, act2);
    setPlainTextCell(sheet, rowIndex, 24, act3);
    sheet.getRange(rowIndex, 26).setNumberFormat('@STRING@').setValue(todayStr); // CompleteDate
    sheet.getRange(rowIndex, 27).setNumberFormat('@STRING@').setValue(timeStr);  // CompleteTime
    setPlainTextCell(sheet, rowIndex, 28, techName);
    sheet.getRange(rowIndex, 29).setNumberFormat('@STRING@').setValue(todayStr); // TechnicianDate
    sheet.getRange(rowIndex, 30).setNumberFormat('@STRING@').setValue(timeStr);  // TechnicianTime

    // บันทึกอะไหล่ลงชีต SpareParts (แก้ไขให้ส่งคีย์ sparePartName ตรงกับ saveSpareParts)
    const reqId = allData[rowIndex - 1][1] || '';
    if (pmReport.materials && Array.isArray(pmReport.materials)) {
      const spareList = pmReport.materials.map(function(m, idx) {
        return {
          itemNo: m.no || (idx + 1),
          sparePartName: m.desc || m.name || m.sparePartName || '',
          partNo: m.partNo || '',
          qty: m.qty || 1,
          typeModel: m.snBatch || m.typeModel || '',
          price: m.price || ''
        };
      });
      saveSpareParts(uuid, reqId, woNo, spareList, act1);
    } else if (pmReport.spareParts && Array.isArray(pmReport.spareParts)) {
      saveSpareParts(uuid, reqId, woNo, pmReport.spareParts, act1);
    }

    // ซิงค์ชื่อช่างผู้ปฏิบัติงาน 1, 2, 3 และสถานะไปยัง Sheet "บันทึกการเปิด W/O"
    try {
      const informDate = allData[rowIndex - 1][2];
      const eqCode = allData[rowIndex - 1][5];
      const damageApp = allData[rowIndex - 1][8];
      const dateObj = parseDateString(informDate);
      const woSheet = getOrCreateWoMonthSheet(dateObj);
      if (woSheet) {
        const headerRow = findWoHeaderRow(woSheet);
        let targetRow = findWoRowByUUID(woSheet, headerRow, uuid, woNo, eqCode, damageApp);
        if (!targetRow) {
          targetRow = findWoNextEmptyRow(woSheet, headerRow);
          woSheet.getRange(targetRow, 1).setValue(eqCode || '');
          woSheet.getRange(targetRow, 2).setValue(damageApp || '');
          woSheet.getRange(targetRow, 3).setValue('PM');
          woSheet.getRange(targetRow, 7).setValue('Not Print');
          woSheet.getRange(targetRow, 1).setNote('UUID:' + uuid);
        }
        if (woNo) {
          woSheet.getRange(targetRow, 4).setValue(woNo);
          const curScanVal = (woSheet.getRange(targetRow, 6).getValue() || '').toString().trim().toUpperCase();
          if (curScanVal !== 'YES') {
            woSheet.getRange(targetRow, 6).setValue('NO');
          }
        }
        woSheet.getRange(targetRow, 5).setValue('COMPLETE');
        const techDateObj = parseDateString(todayStr) || now;
        const woCloseDateStr = (techDateObj.getMonth() + 1) + '/' + techDateObj.getDate() + '/' + techDateObj.getFullYear();
        woSheet.getRange(targetRow, 10).setValue(woCloseDateStr);
        woSheet.getRange(targetRow, 11).setValue(act1 || '');
        woSheet.getRange(targetRow, 12).setValue(act2 || '');
        woSheet.getRange(targetRow, 13).setValue(act3 || '');
      }
    } catch (woSyncErr) {
      Logger.log('Warning syncing PM tech report to WO sheet: ' + woSyncErr.message);
    }

    SpreadsheetApp.flush();
    clearDashboardCache();
    return {
      success: true,
      message: 'บันทึกรายงาน Task Card สำเร็จ และส่งต่อให้ Supervisor ตรวจสอบเรียบร้อยแล้ว',
      status: 'รอ Supervisor ตรวจสอบ',
      actionBy1: act1,
      actionBy2: act2,
      actionBy3: act3,
      technicianName: techName,
      completeDate: todayStr,
      completeTime: timeStr,
      workOrderNo: woNo,
      reportData: reportObj
    };
  } catch(err) {
    Logger.log('Error in submitPmTaskCardReport: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * rejectPmTaskCard - Supervisor หรือ Manager ตีกลับงาน PM ให้ช่างแก้ไข (Rework)
 */
function rejectPmTaskCard(uuid, reviewerEmpId, reason) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบรหัสงาน PM' };
    const cleanReason = (reason || '').toString().trim();
    if (!cleanReason) {
      return { success: false, message: 'กรุณาระบุเหตุผลที่ส่งกลับให้ช่างแก้ไข (Rework Reason)' };
    }

    const empId = (reviewerEmpId || '').toString().trim().toUpperCase();
    const isSup = SUPERVISOR_IDS.includes(empId);
    const isMgr = MANAGER_IDS.includes(empId);
    const isAdmin = ADMIN_IDS.includes(empId);
    if (!isSup && !isMgr && !isAdmin) {
      return { success: false, message: 'คุณไม่มีสิทธิ์ส่งกลับแก้ไขงาน PM (เฉพาะ Supervisor, Manager หรือ Admin)' };
    }

    const reviewerName = SUPERVISOR_PROFILES[empId] || MANAGER_PROFILES[empId] || ADMIN_PROFILES[empId] || empId;
    const roleLabel = isMgr ? 'Manager' : (isSup ? 'Supervisor' : 'Admin');

    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลงาน PM' };
    }

    const currentStatus = (allData[rowIndex - 1][13] || '').toString().trim();
    if (currentStatus === 'รอ Manager อนุมัติ' && !isMgr) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: การส่งกลับแก้ไข PM ขั้น Manager สงวนสิทธิ์เฉพาะบัญชี Manager เท่านั้น' };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const fullReworkText = '[' + roleLabel + ': ' + reviewerName + '] ' + cleanReason;

    // ปรับสถานะกลับเป็น 'กำลังซ่อม' (กำลังทำ PM) เพื่อให้นำกลับมาแก้ไขและส่งใหม่ได้
    sheet.getRange(rowIndex, 14).setValue('กำลังซ่อม');
    sheet.getRange(rowIndex, 20).setValue(timestamp);
    setPlainTextCell(sheet, rowIndex, 47, fullReworkText); // Col AU - ReworkReason

    const headers = allData[0] || [];
    const pmDataCol = headers.indexOf('PmChecklistData') + 1;
    if (pmDataCol > 0) {
      let pmObj = {};
      try {
        const curJson = allData[rowIndex - 1][pmDataCol - 1];
        if (curJson) pmObj = JSON.parse(curJson);
      } catch(e) {}
      pmObj.reworkReason = fullReworkText;
      pmObj.verifiedBy = '';
      pmObj.verifiedDate = '';
      setPlainTextCell(sheet, rowIndex, pmDataCol, JSON.stringify(pmObj));
    }

    SpreadsheetApp.flush();

    // ปรับสถานะในชีต W/O กลับเป็น OPEN (แยก flush เพื่อไม่ให้ Error ฝั่ง W/O หลอก UI ว่าบันทึกไม่สำเร็จ)
    try {
      const informDate = allData[rowIndex - 1][2];
      const woNo = allData[rowIndex - 1][17];
      const eqCode = allData[rowIndex - 1][5];
      const damage = allData[rowIndex - 1][8];
      const dateObj = parseDateString(informDate);
      const woSheet = getOrCreateWoMonthSheet(dateObj);
      if (woSheet) {
        const headerRow = findWoHeaderRow(woSheet);
        const targetRow = findWoRowByUUID(woSheet, headerRow, uuid, woNo, eqCode, damage);
        if (targetRow) {
          woSheet.getRange(targetRow, 5).setValue('OPEN');
          woSheet.getRange(targetRow, 10).setValue('');
          SpreadsheetApp.flush();
        }
      }
    } catch (eWo) {
      Logger.log('Error rolling back WO sheet on PM reject: ' + eWo.message);
    }

    clearDashboardCache();
    return {
      success: true,
      status: 'กำลังซ่อม',
      reworkReason: fullReworkText,
      message: 'ส่งงาน PM กลับให้ช่างแก้ไขเรียบร้อยแล้ว'
    };
  } catch (err) {
    Logger.log('Error in rejectPmTaskCard: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * approvePmSupervisor - Supervisor ตรวจสอบและลงนามงาน PM (ส่งต่อให้ Manager อนุมัติ)
 */
function approvePmSupervisor(uuid, supervisorEmpId, notes, optActionDate, optActionTime) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบรหัสงาน PM' };
    const empId = (supervisorEmpId || '').toString().trim().toUpperCase();
    const isSup = SUPERVISOR_IDS.includes(empId);
    const isAdmin = ADMIN_IDS.includes(empId);
    if (!isSup && !isAdmin) {
      return { success: false, message: 'คุณไม่มีสิทธิ์ในการตรวจสอบงาน (เฉพาะ Supervisor หรือ Admin)' };
    }

    const supName = SUPERVISOR_PROFILES[empId] || ADMIN_PROFILES[empId] || empId;
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลงาน PM' };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informDate = allData[rowIndex - 1][2] || '';
    const dateCheck = resolveAndValidateActionDate_(optActionDate, optActionTime, informDate, now);
    if (!dateCheck.valid) {
      return { success: false, message: dateCheck.message };
    }
    const todayStr = dateCheck.dateStr;
    const timeStr = dateCheck.timeStr;

    const headers = allData[0] || [];

    // อัพเดตสถานะ -> 'รอ Manager อนุมัติ'
    sheet.getRange(rowIndex, 14).setValue('รอ Manager อนุมัติ');
    sheet.getRange(rowIndex, 20).setValue(timestamp);

    // ช่อง Supervisor (Cols 33-37)
    setPlainTextCell(sheet, rowIndex, 33, supName);
    setPlainTextCell(sheet, rowIndex, 34, empId);
    sheet.getRange(rowIndex, 35).setValue(todayStr);
    sheet.getRange(rowIndex, 36).setNumberFormat('@STRING@').setValue(timeStr);
    setPlainTextCell(sheet, rowIndex, 37, notes || '');

    // อัพเดตลงใน PmChecklistData ให้มี verifiedBy และ verifiedDate
    const pmDataCol = headers.indexOf('PmChecklistData') + 1;
    if (pmDataCol > 0) {
      let pmObj = {};
      try {
        const curJson = allData[rowIndex - 1][pmDataCol - 1];
        if (curJson) pmObj = JSON.parse(curJson);
      } catch(e) {}
      pmObj.verifiedBy = supName;
      pmObj.verifiedDate = todayStr;
      setPlainTextCell(sheet, rowIndex, pmDataCol, JSON.stringify(pmObj));
    }

    SpreadsheetApp.flush();

    // ซิงค์ไปยัง Sheet "บันทึกการเปิด W/O": ยืนยัน Col E = COMPLETE และเติมวันที่ปิด (Col J) จากวันที่ช่างทำเสร็จ
    try {
      const woNo = allData[rowIndex - 1][17] || '';
      const eqCode = allData[rowIndex - 1][5] || '';
      const damage = allData[rowIndex - 1][8] || '';
      const dateObj = parseDateString(informDate);
      const woSheet = getOrCreateWoMonthSheet(dateObj);
      if (woSheet) {
        const headerRow = findWoHeaderRow(woSheet);
        const targetRow = findWoRowByUUID(woSheet, headerRow, uuid, woNo, eqCode, damage);
        if (targetRow) {
          woSheet.getRange(targetRow, 5).setValue('COMPLETE');
          const curCloseVal = (woSheet.getRange(targetRow, 10).getValue() || '').toString().trim();
          if (!curCloseVal) {
            const techCloseDateStr = resolveTechnicianWoCloseDateStr(allData[rowIndex - 1], now);
            if (techCloseDateStr) woSheet.getRange(targetRow, 10).setValue(techCloseDateStr);
          }
          SpreadsheetApp.flush();
        }
      }
    } catch (supWoErr) {
      Logger.log('Sync to WO sheet on PM supervisor approve error: ' + supWoErr.message);
    }

    clearDashboardCache();
    return {
      success: true,
      message: 'Supervisor ลงนามตรวจสอบเรียบร้อยแล้ว ส่งต่อให้ Manager อนุมัติ',
      status: 'รอ Manager อนุมัติ',
      supervisorName: supName,
      supervisorDate: todayStr
    };
  } catch(err) {
    Logger.log('Error in approvePmSupervisor: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * approvePmManager - Manager ตรวจสอบและลงนามงาน PM (สถานะเป็น COMPLETE)
 */
function approvePmManager(uuid, managerEmpId, notes, optActionDate, optActionTime) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบรหัสงาน PM' };
    const empId = (managerEmpId || '').toString().trim().toUpperCase();
    const isMgr = MANAGER_IDS.includes(empId);
    if (!isMgr) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: ขั้นตอนอนุมัติ PM (Manager) สงวนสิทธิ์เฉพาะบัญชี Manager เท่านั้น (Admin ไม่สามารถกดอนุมัติแทนได้)' };
    }

    const mgrName = MANAGER_PROFILES[empId] || empId;
    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลงาน PM' };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informDate = allData[rowIndex - 1][2] || '';
    const dateCheck = resolveAndValidateActionDate_(optActionDate, optActionTime, informDate, now);
    if (!dateCheck.valid) {
      return { success: false, message: dateCheck.message };
    }
    const todayStr = dateCheck.dateStr;
    const timeStr = dateCheck.timeStr;

    // อัพเดตสถานะ -> 'COMPLETE'
    sheet.getRange(rowIndex, 14).setValue('COMPLETE');
    sheet.getRange(rowIndex, 20).setValue(timestamp);
    sheet.getRange(rowIndex, 48).setValue('COMPLETE'); // Col AV - WoSheetStatus

    // ช่อง Manager (Cols 38-42)
    setPlainTextCell(sheet, rowIndex, 38, mgrName);
    setPlainTextCell(sheet, rowIndex, 39, empId);
    sheet.getRange(rowIndex, 40).setValue(todayStr);
    sheet.getRange(rowIndex, 41).setNumberFormat('@STRING@').setValue(timeStr);
    setPlainTextCell(sheet, rowIndex, 42, notes || '');

    const headers = allData[0] || [];
    const pmDataCol = headers.indexOf('PmChecklistData') + 1;
    if (pmDataCol > 0) {
      let pmObj = {};
      try {
        const curJson = allData[rowIndex - 1][pmDataCol - 1];
        if (curJson) pmObj = JSON.parse(curJson);
      } catch(e) {}
      const supNameVal = allData[rowIndex - 1][32] || (pmObj.verifiedBy ? pmObj.verifiedBy.split('\n')[0] : '');
      if (supNameVal && supNameVal.indexOf(mgrName) === -1) {
        pmObj.verifiedBy = supNameVal + '\n' + mgrName;
      } else {
        pmObj.verifiedBy = mgrName;
      }
      pmObj.verifiedDate = todayStr;
      setPlainTextCell(sheet, rowIndex, pmDataCol, JSON.stringify(pmObj));
    }

    SpreadsheetApp.flush();

    // ซิงค์ไปยัง Sheet "บันทึกการเปิด W/O": ปรับ Col E เป็น COMPLETE
    const woNo = allData[rowIndex - 1][17] || '';
    const eqCode = allData[rowIndex - 1][5] || '';
    const damage = allData[rowIndex - 1][8] || '';

    try {
      const dateObj = parseDateString(informDate);
      const woSheet = getOrCreateWoMonthSheet(dateObj);
      if (woSheet) {
        const headerRow = findWoHeaderRow(woSheet);
        const targetRow = findWoRowByUUID(woSheet, headerRow, uuid, woNo, eqCode, damage);
        if (targetRow) {
          woSheet.getRange(targetRow, 5).setValue('COMPLETE');
          const curCloseVal = (woSheet.getRange(targetRow, 10).getValue() || '').toString().trim();
          if (!curCloseVal) {
            const techCloseDateStr = resolveTechnicianWoCloseDateStr(allData[rowIndex - 1], now);
            if (techCloseDateStr) woSheet.getRange(targetRow, 10).setValue(techCloseDateStr);
          }
          SpreadsheetApp.flush();
        }
      }
    } catch(syncErr) {
      Logger.log('Sync to WO sheet on PM manager approve error: ' + syncErr.message);
    }

    clearDashboardCache();
    return {
      success: true,
      message: 'Manager ลงนามอนุมัติงาน PM เรียบร้อยแล้ว (สถานะเป็น COMPLETE - รอ Admin ปิดงานในระบบ)',
      status: 'COMPLETE',
      managerName: mgrName,
      managerDate: todayStr
    };
  } catch(err) {
    Logger.log('Error in approvePmManager: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * closePmJobByAdmin - Admin ปิดงานในระบบ (สถานะในระบบเป็น เสร็จสิ้น และใน Sheet W/O เป็น CLOSED)
 */
function closePmJobByAdmin(uuid, adminEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบรหัสงาน PM' };
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'คุณไม่มีสิทธิ์ปิดงาน (เฉพาะ Admin)' };
    }

    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลงาน PM' };
    }

    const currentStatus = (allData[rowIndex - 1][13] || '').toString().trim();
    const allowedCloseStatuses = ['COMPLETE', 'รอ Manager อนุมัติ', 'รอ Supervisor ตรวจสอบ', 'รอตรวจสอบ'];
    if (allowedCloseStatuses.indexOf(currentStatus) === -1 && currentStatus !== 'เสร็จสิ้น') {
      return { success: false, message: 'สามารถปิดงานได้ตั้งแต่สถานะ "รอ Manager อนุมัติ" หรือ "COMPLETE" (สถานะปัจจุบัน: ' + currentStatus + ')' };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const todayStr = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy');

    const curReqScan = (allData[rowIndex - 1][53] || '').toString().trim().toUpperCase();
    let finalScanDoc = curReqScan === 'YES' ? 'YES' : 'NO';

    // ซิงค์ไปยัง Sheet "บันทึกการเปิด W/O": ปรับ Col E เป็น CLOSED + Col F เป็น NO + วันที่ปิด (Col J)
    const informDate = allData[rowIndex - 1][2] || '';
    const woNo = allData[rowIndex - 1][17] || '';
    const eqCode = allData[rowIndex - 1][5] || '';
    const damage = allData[rowIndex - 1][8] || '';

    try {
      const dateObj = parseDateString(informDate);
      const woSheet = getOrCreateWoMonthSheet(dateObj);
      if (woSheet) {
        const headerRow = findWoHeaderRow(woSheet);
        let targetRow = findWoRowByUUID(woSheet, headerRow, uuid, woNo, eqCode, damage);
        if (!targetRow) {
          targetRow = findWoNextEmptyRow(woSheet, headerRow);
          woSheet.getRange(targetRow, 1).setValue(eqCode || '');
          woSheet.getRange(targetRow, 2).setValue(damage || '');
          woSheet.getRange(targetRow, 3).setValue('PM');
          if (woNo) woSheet.getRange(targetRow, 4).setValue(woNo);
          woSheet.getRange(targetRow, 7).setValue('Not Print');
          woSheet.getRange(targetRow, 1).setNote('UUID:' + uuid);
        }
        woSheet.getRange(targetRow, 5).setValue('CLOSED');
        const curWoScan = (woSheet.getRange(targetRow, 6).getValue() || '').toString().trim().toUpperCase();
        if (curWoScan === 'YES') {
          finalScanDoc = 'YES';
        } else {
          woSheet.getRange(targetRow, 6).setValue('NO');
        }
        const closeDateStr = resolveTechnicianWoCloseDateStr(allData[rowIndex - 1], now);
        woSheet.getRange(targetRow, 10).setValue(closeDateStr);
      }
    } catch(syncErr) {
      Logger.log('Sync to WO sheet on PM admin close error: ' + syncErr.message);
    }

    // ปรับสถานะใน Requests เป็น 'เสร็จสิ้น', WoSheetStatus = 'CLOSED', WoScanDoc = finalScanDoc
    sheet.getRange(rowIndex, 14).setValue('เสร็จสิ้น');
    sheet.getRange(rowIndex, 20).setValue(timestamp); // LastModified
    sheet.getRange(rowIndex, 48).setValue('CLOSED');
    sheet.getRange(rowIndex, 49).setValue(todayStr);
    sheet.getRange(rowIndex, 54).setValue(finalScanDoc);

    SpreadsheetApp.flush();
    clearDashboardCache();
    return {
      success: true,
      message: 'Admin ปิดงานเรียบร้อยแล้ว (สถานะ W/O: CLOSED | สแกนเอกสาร: ' + finalScanDoc + ')',
      status: 'เสร็จสิ้น',
      woSheetStatus: 'CLOSED',
      woClosedDate: todayStr,
      woScanDoc: finalScanDoc
    };
  } catch(err) {
    Logger.log('Error in closePmJobByAdmin: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * adminUpdateCompletedPmTaskCard - เฉพาะ Admin แก้ไขใบงาน PM ที่ปิดแล้ว (COMPLETE / เสร็จสิ้น)
 * คงสถานะเดิมและชื่อผู้ลงนาม Supervisor/Manager ไว้ครบถ้วน พร้อมซิงค์วันที่ปิดงานไปยังชีต W/O อัตโนมัติ
 */
function adminUpdateCompletedPmTaskCard(uuid, pmReport, adminEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    if (!uuid) return { success: false, message: 'ไม่พบรหัสงาน PM' };
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: เฉพาะ Admin เท่านั้นที่สามารถแก้ไขใบงาน PM ที่ปิดแล้วได้' };
    }

    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    const targetKey = (uuid || '').toString().trim();
    for (let i = 1; i < allData.length; i++) {
      const colUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      const colReqId = (allData[i][1] != null) ? allData[i][1].toString().trim() : '';
      if (targetKey && (colUuid === targetKey || colReqId === targetKey)) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบข้อมูลงาน PM ในระบบ' };
    }

    const row = allData[rowIndex - 1];
    const actualUuid = (row[0] != null) ? row[0].toString().trim() : targetKey;
    const reqId = (row[1] != null) ? row[1].toString().trim() : '';
    const currentStatus = (row[13] || '').toString().trim();
    const allowedCompletedStatuses = ['COMPLETE', 'เสร็จสิ้น', 'เสร็จสิ้น (Return to Service)'];
    if (allowedCompletedStatuses.indexOf(currentStatus) === -1) {
      return {
        success: false,
        message: 'ฟังก์ชันนี้ใช้สำหรับใบงาน PM สถานะ COMPLETE หรือ เสร็จสิ้น เท่านั้น (สถานะปัจจุบัน: ' + currentStatus + ')'
      };
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const informDate = row[2] || '';

    const dateCheck = resolveAndValidateActionDate_(pmReport && pmReport.completeDate, pmReport && pmReport.completeTime, informDate, now);
    if (!dateCheck.valid) {
      return { success: false, message: dateCheck.message };
    }
    const newCompleteDate = dateCheck.dateStr;
    const newCompleteTime = dateCheck.timeStr;

    const existingSupName = (row[32] || '').toString().trim();
    const existingMgrName = (row[37] || '').toString().trim();
    let finalSupDate = formatDateDMY(row[34] || '');
    let finalMgrDate = formatDateDMY(row[39] || '');

    if (pmReport && pmReport.supervisorDate && String(pmReport.supervisorDate).trim()) {
      const supDateCheck = resolveAndValidateActionDate_(pmReport.supervisorDate, '', informDate, now);
      if (!supDateCheck.valid) {
        return { success: false, message: 'วันที่ Supervisor ตรวจสอบไม่ถูกต้อง: ' + supDateCheck.message };
      }
      if (existingSupName) {
        finalSupDate = supDateCheck.dateStr;
        sheet.getRange(rowIndex, 35).setNumberFormat('@STRING@').setValue(finalSupDate);
      }
    }

    if (pmReport && pmReport.managerDate && String(pmReport.managerDate).trim()) {
      const mgrDateCheck = resolveAndValidateActionDate_(pmReport.managerDate, '', informDate, now);
      if (!mgrDateCheck.valid) {
        return { success: false, message: 'วันที่ Manager อนุมัติไม่ถูกต้อง: ' + mgrDateCheck.message };
      }
      if (existingMgrName) {
        finalMgrDate = mgrDateCheck.dateStr;
        sheet.getRange(rowIndex, 40).setNumberFormat('@STRING@').setValue(finalMgrDate);
      }
    }

    const act1 = ((pmReport && pmReport.actionBy1) || row[21] || '').toString().trim().toUpperCase();
    let act2 = ((pmReport && pmReport.actionBy2) || '').toString().trim().toUpperCase();
    let act3 = ((pmReport && pmReport.actionBy3) || '').toString().trim().toUpperCase();
    if (!act1) {
      return { success: false, message: 'กรุณาระบุช่างผู้ปฏิบัติงานหลัก (Action By 1)' };
    }
    if (act2 && act2 === act1) act2 = '';
    if (act3 && (act3 === act1 || act3 === act2)) act3 = '';

    const resolvePerformerName = function(code) {
      if (!code) return '';
      return resolveAnyProfileName_(code) || code;
    };
    const techName = resolvePerformerName(act1);

    const curEqCode = (row[5] || '').toString().trim().toUpperCase();
    const isNonEngSub = curEqCode.indexOf('TLM-TB-') === 0 ||
                        curEqCode.indexOf('TLM-BC-') === 0 ||
                        curEqCode.indexOf('TLM-ES-') === 0 ||
                        curEqCode.indexOf('TLM-N2-') === 0 ||
                        curEqCode.indexOf('TLM-LT-') === 0 ||
                        (curEqCode.indexOf('TLM-PS-') === 0 && curEqCode !== 'TLM-PS-072' && curEqCode !== 'TLM-PS-073');
    let finalHrMeter = ((pmReport && (pmReport.hrMeter || pmReport.hrKm)) || '').toString().trim();
    if (isNonEngSub && (!finalHrMeter || finalHrMeter === '-' || finalHrMeter === '0')) {
      finalHrMeter = 'N/A';
    }
    if (pmReport && (pmReport.hrKm !== undefined || pmReport.hrMeter !== undefined)) {
      sheet.getRange(rowIndex, 7).setValue(finalHrMeter);
    }

    let woNo = (row[17] || '').toString().trim();
    if (pmReport && pmReport.workOrderNo !== undefined && pmReport.workOrderNo !== null && pmReport.workOrderNo !== '-') {
      const cleanedWo = pmReport.workOrderNo.toString().trim().replace(/\D/g, '');
      if (cleanedWo) {
        woNo = cleanedWo;
        sheet.getRange(rowIndex, 18).setValue(woNo);
      }
    }

    const headers = allData[0] || [];
    const pmDataCol = headers.indexOf('PmChecklistData') + 1;
    const maintCol = headers.indexOf('MaintenanceDetails') + 1 || 21;

    let prevPmObj = {};
    try {
      const prevRaw = (pmDataCol > 0 ? row[pmDataCol - 1] : '') || row[maintCol - 1] || '';
      if (prevRaw && typeof prevRaw === 'string' && prevRaw.trim().charAt(0) === '{') {
        prevPmObj = JSON.parse(prevRaw);
      }
    } catch (ePrev) {}

    const techNamesList = [];
    if (act1) techNamesList.push(resolvePerformerName(act1));
    if (act2 && act2 !== act1) techNamesList.push(resolvePerformerName(act2));
    if (act3 && act3 !== act1 && act3 !== act2) techNamesList.push(resolvePerformerName(act3));
    const defaultReportedBy = techNamesList.join('\n');

    let serialNoVal = ((pmReport && pmReport.serialNo) || prevPmObj.serialNo || '').toString().trim();
    if (!serialNoVal || serialNoVal === '-') {
      const eqItem = getEquipmentItemFromMaster(row[5]);
      if (eqItem && eqItem.serialNo) serialNoVal = eqItem.serialNo;
    }

    // คงชื่อผู้ตรวจสอบ/อนุมัติเดิมไว้เสมอ (ห้ามล้างหรือแทนที่ด้วยชื่อ Admin)
    let preservedVerifiedBy = prevPmObj.verifiedBy || '';
    if (!preservedVerifiedBy) {
      const verLines = [];
      if (existingSupName) verLines.push(existingSupName);
      if (existingMgrName && verLines.indexOf(existingMgrName) === -1) verLines.push(existingMgrName);
      preservedVerifiedBy = verLines.join('\n');
    }
    const preservedVerifiedDate = finalMgrDate || finalSupDate || prevPmObj.verifiedDate || '';

    const reportObj = {
      gseNumber: row[5] || '',
      serialNo: serialNoVal,
      chaNo: 'N/A',
      engNo: 'N/A',
      hrMeter: finalHrMeter,
      workOrderNo: woNo,
      checkLevel: (row[headers.indexOf('PmCheckLevel')] || row[8] || prevPmObj.checkLevel || '').toString().trim(),
      sectionB: (pmReport && Array.isArray(pmReport.sectionB)) ? pmReport.sectionB : (prevPmObj.sectionB || []),
      sectionC: (pmReport && Array.isArray(pmReport.sectionC)) ? pmReport.sectionC : (prevPmObj.sectionC || []),
      checklist: (pmReport && Array.isArray(pmReport.checklist)) ? pmReport.checklist : (prevPmObj.checklist || []),
      defectFound: ((pmReport && pmReport.defectFound) || prevPmObj.defectFound || 'NO').toString().toUpperCase().trim(),
      rectification: (pmReport && pmReport.rectification !== undefined) ? pmReport.rectification : (prevPmObj.rectification || ''),
      materials: (pmReport && Array.isArray(pmReport.materials)) ? pmReport.materials : (prevPmObj.materials || []),
      reportedBy: ((pmReport && pmReport.reportedBy) || defaultReportedBy).toString().trim(),
      verifiedBy: preservedVerifiedBy,
      verifiedDate: preservedVerifiedDate,
      reworkReason: '',
      completedAt: prevPmObj.completedAt || timestamp,
      completeDate: newCompleteDate,
      completeTime: newCompleteTime,
      lastAdminEditBy: empId,
      lastAdminEditAt: timestamp
    };
    const reportJson = JSON.stringify(reportObj);

    // อัปเดต Requests (คง Status เดิม + คงชื่อ Sup/Manager เดิม)
    sheet.getRange(rowIndex, 20).setValue(timestamp); // LastModified
    if (pmDataCol > 0) setPlainTextCell(sheet, rowIndex, pmDataCol, reportJson);
    setPlainTextCell(sheet, rowIndex, maintCol, reportJson);

    setPlainTextCell(sheet, rowIndex, 22, act1);
    setPlainTextCell(sheet, rowIndex, 23, act2);
    setPlainTextCell(sheet, rowIndex, 24, act3);
    sheet.getRange(rowIndex, 26).setNumberFormat('@STRING@').setValue(newCompleteDate); // CompleteDate
    sheet.getRange(rowIndex, 27).setNumberFormat('@STRING@').setValue(newCompleteTime); // CompleteTime
    setPlainTextCell(sheet, rowIndex, 28, techName);
    sheet.getRange(rowIndex, 29).setNumberFormat('@STRING@').setValue(newCompleteDate); // TechnicianDate
    sheet.getRange(rowIndex, 30).setNumberFormat('@STRING@').setValue(newCompleteTime); // TechnicianTime

    if (pmReport && Array.isArray(pmReport.materials)) {
      const spareList = pmReport.materials.map(function(m, idx) {
        return {
          itemNo: m.no || (idx + 1),
          sparePartName: m.desc || m.name || m.sparePartName || '',
          partNo: m.partNo || '',
          qty: m.qty || 1,
          typeModel: m.snBatch || m.typeModel || '',
          price: m.price || ''
        };
      });
      saveSpareParts(actualUuid, reqId, woNo, spareList, act1);
    }

    // ซิงค์วันที่ปิดงาน (Col J), W/O (Col D) และรายชื่อช่าง (Col K-M) ไปยังชีต "บันทึกการเปิด W/O" โดยคง Col E/F เดิม
    let woSynced = false;
    try {
      const eqCode = row[5] || '';
      const damageApp = row[8] || '';
      const dateObj = parseDateString(informDate);
      const woSheet = getOrCreateWoMonthSheet(dateObj);
      if (woSheet) {
        const headerRow = findWoHeaderRow(woSheet);
        const targetRow = findWoRowByUUID(woSheet, headerRow, actualUuid, woNo, eqCode, damageApp);
        if (targetRow) {
          if (woNo) woSheet.getRange(targetRow, 4).setValue(woNo);
          const techDateObj = parseDateString(newCompleteDate) || now;
          const woCloseDateStr = (techDateObj.getMonth() + 1) + '/' + techDateObj.getDate() + '/' + techDateObj.getFullYear();
          woSheet.getRange(targetRow, 10).setValue(woCloseDateStr);
          woSheet.getRange(targetRow, 11).setValue(act1 || '');
          woSheet.getRange(targetRow, 12).setValue(act2 || '');
          woSheet.getRange(targetRow, 13).setValue(act3 || '');
          woSynced = true;
        }
      }
    } catch (woSyncErr) {
      Logger.log('Warning syncing admin PM edit to WO sheet: ' + woSyncErr.message);
    }

    SpreadsheetApp.flush();
    clearDashboardCache();

    return {
      success: true,
      message: 'บันทึกการแก้ไขใบงาน PM เรียบร้อยแล้ว (คงสถานะ "' + currentStatus + '"' + (woSynced ? ' และอัปเดตชีต W/O แล้ว' : '') + ')',
      status: currentStatus,
      actionBy1: act1,
      actionBy2: act2,
      actionBy3: act3,
      technicianName: techName,
      completeDate: newCompleteDate,
      completeTime: newCompleteTime,
      supervisorDate: finalSupDate,
      managerDate: finalMgrDate,
      workOrderNo: woNo,
      hrKm: finalHrMeter,
      woSynced: woSynced,
      reportData: reportObj
    };
  } catch (err) {
    Logger.log('Error in adminUpdateCompletedPmTaskCard: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}



// ============================================================
// === PM FORM / TEMPLATE MANAGER (ADMIN ONLY) ===
// ============================================================

const PM_TEMPLATES_SHEET_NAME = 'PM_Templates_DB';
const CUSTOM_PM_CACHE_KEY = 'CUSTOM_PM_TEMPLATES_CACHE_V1';

/**
 * สร้างหรือดึงชีต PM_Templates_DB สำหรับเก็บแม่แบบใบงาน PM ที่ Admin เพิ่ม/แก้ไข/ลบ
 */
function getOrCreatePmTemplatesSheet() {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(PM_TEMPLATES_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(PM_TEMPLATES_SHEET_NAME);
    const headers = [
      'ModelKey', 'CheckLevel', 'Action', 'GseType',
      'Brand', 'Model', 'MappedGseCodes', 'PdfFileId',
      'ChecklistJson', 'UpdatedBy', 'UpdatedAt'
    ];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#E2E8F0');
  }
  return sheet;
}

/**
 * สกัด Google Drive File ID จากลิงก์เต็ม หรือคืนค่า ID เดิมหากใส่มาเฉพาะรหัสไฟล์
 */
function extractDriveFileIdFromInput(inputStr) {
  if (!inputStr) return '';
  const s = inputStr.toString().trim();
  if (!s) return '';
  const m1 = s.match(/\/d\/([a-zA-Z0-9_\-]{15,})/);
  if (m1) return m1[1];
  const m2 = s.match(/[?&]id=([a-zA-Z0-9_\-]{15,})/);
  if (m2) return m2[1];
  return s;
}

/**
 * ดึงข้อมูลแม่แบบ PM ที่ Admin เพิ่ม/แก้ไข/ลบทั้งหมด
 */
function getCustomPmTemplatesConfig() {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get(CUSTOM_PM_CACHE_KEY);
    if (cached) {
      try { return JSON.parse(cached); } catch(e) {}
    }

    const ss = getSpreadsheet();
    const sheet = ss.getSheetByName(PM_TEMPLATES_SHEET_NAME);
    if (!sheet) {
      return { upserts: [], deletes: [] };
    }

    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return { upserts: [], deletes: [] };
    }

    const upserts = [];
    const deletes = [];

    for (let i = 1; i < data.length; i++) {
      const r = data[i];
      const modelKey = (r[0] || '').toString().trim().toUpperCase();
      const checkLevel = (r[1] || '').toString().trim().toUpperCase();
      const action = (r[2] || 'UPSERT').toString().trim().toUpperCase();
      if (!modelKey) continue;

      if (action === 'DELETE') {
        deletes.push({
          modelKey: modelKey,
          checkLevel: checkLevel || 'ALL',
          updatedBy: (r[9] || '').toString(),
          updatedAt: (r[10] || '').toString()
        });
      } else {
        let items = [];
        let defaultSectionB = [];
        let defaultSectionC = [];
        let applyBCToAllLevels = true;
        try {
          const parsedCol8 = JSON.parse(r[8] || '[]');
          if (Array.isArray(parsedCol8)) {
            items = parsedCol8;
          } else if (parsedCol8 && typeof parsedCol8 === 'object') {
            items = Array.isArray(parsedCol8.items) ? parsedCol8.items : [];
            defaultSectionB = Array.isArray(parsedCol8.defaultSectionB) ? parsedCol8.defaultSectionB : [];
            defaultSectionC = Array.isArray(parsedCol8.defaultSectionC) ? parsedCol8.defaultSectionC : [];
            if (parsedCol8.applyBCToAllLevels !== undefined) applyBCToAllLevels = !!parsedCol8.applyBCToAllLevels;
          }
        } catch(e) {}
        upserts.push({
          modelKey: modelKey,
          checkLevel: checkLevel || 'A',
          gseType: (r[3] || '').toString().trim().toUpperCase(),
          brand: (r[4] || '').toString().trim(),
          model: (r[5] || '').toString().trim(),
          mappedGseCodes: (r[6] || '').toString().trim().toUpperCase(),
          pdfFileId: (r[7] || '').toString().trim(),
          items: items,
          defaultSectionB: defaultSectionB,
          defaultSectionC: defaultSectionC,
          applyBCToAllLevels: applyBCToAllLevels,
          updatedBy: (r[9] || '').toString(),
          updatedAt: (r[10] || '').toString()
        });
      }
    }

    const resObj = { upserts: upserts, deletes: deletes };
    try {
      cache.put(CUSTOM_PM_CACHE_KEY, JSON.stringify(resObj), 300);
    } catch(e) {}
    return resObj;
  } catch (err) {
    Logger.log('Error in getCustomPmTemplatesConfig: ' + err.message);
    return { upserts: [], deletes: [] };
  }
}

/**
 * saveCustomPmTemplate - เฉพาะ Admin เพิ่มหรือแก้ไขแม่แบบใบงาน PM (Form PM)
 */
function saveCustomPmTemplate(formData, adminEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: เฉพาะ User Admin เท่านั้นที่สามารถเพิ่มหรือแก้ไข Form PM ได้' };
    }

    if (!formData || !formData.modelKey) {
      return { success: false, message: 'กรุณาระบุรหัสแม่แบบ (Model Key) เช่น TR-TLD-025-TLM' };
    }

    let modelKey = formData.modelKey.toString().trim().toUpperCase().replace(/\s+/g, '-');
    if (!modelKey.endsWith('-TLM')) {
      modelKey = modelKey.replace(/-[ABC]$/i, '') + '-TLM';
    }

    let checkLevel = (formData.checkLevel || 'A').toString().trim().toUpperCase();
    checkLevel = checkLevel.replace(/\bPM\b/g, '').replace(/\bCHECK\b/g, '').replace(/\bSCHEDULE\b/g, '').trim();
    if (checkLevel === 'C' || /\bC\b/.test(checkLevel)) checkLevel = 'C';
    else if (checkLevel === 'B' || /\bB\b/.test(checkLevel)) checkLevel = 'B';
    else checkLevel = 'A';

    const gseType = (formData.gseType || modelKey.split('-')[0] || 'TR').toString().trim().toUpperCase();
    const brand = (formData.brand || '').toString().trim().toUpperCase();
    const model = (formData.model || '').toString().trim().toUpperCase();
    const mappedGseCodes = (formData.mappedGseCodes || '').toString().trim().toUpperCase();
    const pdfFileId = extractDriveFileIdFromInput(formData.pdfFileId || '');

    let items = [];
    if (Array.isArray(formData.items)) {
      items = formData.items.map(function(it, idx) {
        return {
          no: idx + 1,
          desc: (it.desc || it.text || it || '').toString().trim()
        };
      }).filter(function(it) { return !!it.desc; });
    }

    if (items.length === 0) {
      return { success: false, message: 'กรุณาระบุรายการตรวจเช็ค (Checklist Items) อย่างน้อย 1 รายการ' };
    }

    const sheet = getOrCreatePmTemplatesSheet();
    const allData = sheet.getDataRange().getValues();
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');

    const isTbForm = (gseType === 'TB' || modelKey.indexOf('TB-') === 0);
    const defaultSectionB = (!isTbForm && Array.isArray(formData.defaultSectionB))
      ? formData.defaultSectionB.map(function(b) {
          return { ref: (b.ref || b.reference || '').toString().trim(), desc: (b.desc || b.description || '').toString().trim() };
        }).filter(function(b) { return !!(b.ref || b.desc); })
      : [];
    const defaultSectionC = (!isTbForm && Array.isArray(formData.defaultSectionC))
      ? formData.defaultSectionC.map(function(c) {
          return { desc: (c.desc || c.description || '').toString().trim(), spec: (c.spec || c.specification || '').toString().trim() };
        }).filter(function(c) { return !!(c.desc || c.spec); })
      : [];
    const applyBCToAllLevels = formData.applyBCToAllLevels !== false;

    const col8Data = {
      items: items,
      defaultSectionB: defaultSectionB,
      defaultSectionC: defaultSectionC,
      applyBCToAllLevels: applyBCToAllLevels
    };

    const rowPayload = [
      modelKey,
      checkLevel,
      'UPSERT',
      gseType,
      brand,
      model,
      mappedGseCodes,
      pdfFileId,
      JSON.stringify(col8Data),
      empId,
      nowStr
    ];

    let foundRow = -1;
    for (let i = 1; i < allData.length; i++) {
      const rKey = (allData[i][0] || '').toString().trim().toUpperCase();
      const rLvl = (allData[i][1] || '').toString().trim().toUpperCase();
      if (rKey === modelKey && (rLvl === checkLevel || rLvl === 'ALL')) {
        foundRow = i + 1;
        break;
      }
    }

    if (foundRow > 0) {
      sheet.getRange(foundRow, 1, 1, rowPayload.length).setValues([rowPayload]);
    } else {
      sheet.appendRow(rowPayload);
    }

    SpreadsheetApp.flush();
    try {
      CacheService.getScriptCache().remove(CUSTOM_PM_CACHE_KEY);
    } catch(e) {}
    clearDashboardCache();

    return {
      success: true,
      message: 'บันทึกแม่แบบ Form PM (' + modelKey + ' - Check ' + checkLevel + ') เรียบร้อยแล้ว (' + items.length + ' รายการ)',
      customPmConfig: getCustomPmTemplatesConfig()
    };
  } catch (err) {
    Logger.log('Error in saveCustomPmTemplate: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการบันทึก Form PM: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * deleteCustomPmTemplate - เฉพาะ Admin ลบแม่แบบใบงาน PM (ลบเฉพาะ Check Level หรือลบทั้งรุ่น)
 */
function deleteCustomPmTemplate(modelKeyInput, checkLevelInput, adminEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: เฉพาะ User Admin เท่านั้นที่สามารถลบ Form PM ได้' };
    }

    const modelKey = (modelKeyInput || '').toString().trim().toUpperCase();
    const checkLevel = (checkLevelInput || 'ALL').toString().trim().toUpperCase();
    if (!modelKey) {
      return { success: false, message: 'ไม่พบรหัสแม่แบบ Form PM ที่ต้องการลบ' };
    }

    const sheet = getOrCreatePmTemplatesSheet();
    const allData = sheet.getDataRange().getValues();
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');

    // ลบแถว UPSERT เดิมในชีต (ถ้ามี) และบันทึกสถานะ DELETE เพื่อซ่อนแม่แบบมาตรฐานด้วย
    for (let i = allData.length - 1; i >= 1; i--) {
      const rKey = (allData[i][0] || '').toString().trim().toUpperCase();
      const rLvl = (allData[i][1] || '').toString().trim().toUpperCase();
      if (rKey === modelKey && (checkLevel === 'ALL' || rLvl === checkLevel)) {
        sheet.deleteRow(i + 1);
      }
    }

    sheet.appendRow([
      modelKey,
      checkLevel,
      'DELETE',
      '', '', '', '', '', '[]',
      empId,
      nowStr
    ]);

    SpreadsheetApp.flush();
    try {
      CacheService.getScriptCache().remove(CUSTOM_PM_CACHE_KEY);
    } catch(e) {}
    clearDashboardCache();

    return {
      success: true,
      message: 'ลบแม่แบบ Form PM (' + modelKey + (checkLevel === 'ALL' ? ' ทั้งรุ่น' : ' Check ' + checkLevel) + ') เรียบร้อยแล้ว',
      customPmConfig: getCustomPmTemplatesConfig()
    };
  } catch (err) {
    Logger.log('Error in deleteCustomPmTemplate: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการลบ Form PM: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}



// ============================================================
// === USER ID MANAGEMENT (CREATE / BULK CREATE / EDIT / DELETE — ADMIN ONLY) ===
// ============================================================

/**
 * ดึงรายชื่อผู้ใช้งานทั้งหมดในระบบ (รวมทั้งค่าเริ่มต้นและในชีต Users) สำหรับ Admin
 */
function getAllUsersForAdmin(adminEmpId) {
  try {
    ensureDynamicUserProfilesLoaded(true);
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: เฉพาะ User Admin เท่านั้นที่สามารถดูและจัดการบัญชีผู้ใช้ได้' };
    }

    const deletedSet = getDeletedUserIdsSet();
    const usersMap = {};

    // 1. โหลดรายชื่อเริ่มต้นของระบบ (Admin, Manager, Supervisor, Technician, User) ที่ยังไม่ถูกลบ
    Object.keys(ADMIN_PROFILES).forEach(function(id) {
      if (deletedSet.has(id)) return;
      usersMap[id] = { employeeId: id, fullName: ADMIN_PROFILES[id], role: 'admin', department: 'GSE Admin', tel: '', isBuiltIn: true };
    });
    Object.keys(MANAGER_PROFILES).forEach(function(id) {
      if (deletedSet.has(id)) return;
      usersMap[id] = { employeeId: id, fullName: MANAGER_PROFILES[id], role: 'manager', department: 'GSE Maintenance Manager', tel: '', isBuiltIn: true };
    });
    Object.keys(SUPERVISOR_PROFILES).forEach(function(id) {
      if (deletedSet.has(id)) return;
      usersMap[id] = { employeeId: id, fullName: SUPERVISOR_PROFILES[id], role: 'supervisor', department: (id === 'TL237209' ? 'GSE Supervisor DMK' : 'GSE Maintenance Technician Supervisor'), tel: '', isBuiltIn: true };
    });
    Object.keys(LEAD_TECHNICIAN_PROFILES).forEach(function(id) {
      if (deletedSet.has(id)) return;
      usersMap[id] = { employeeId: id, fullName: LEAD_TECHNICIAN_PROFILES[id], role: 'lead_technician', department: 'Lead Technician', tel: '', isBuiltIn: false };
    });
    Object.keys(SENIOR_TECHNICIAN_PROFILES).forEach(function(id) {
      if (deletedSet.has(id)) return;
      usersMap[id] = { employeeId: id, fullName: SENIOR_TECHNICIAN_PROFILES[id], role: 'senior_technician', department: 'Senior Technician', tel: '', isBuiltIn: false };
    });
    Object.keys(TECHNICIAN_PROFILES).forEach(function(id) {
      if (deletedSet.has(id)) return;
      usersMap[id] = { employeeId: id, fullName: TECHNICIAN_PROFILES[id], role: 'technician', department: 'Technician', tel: '', isBuiltIn: true };
    });
    Object.keys(USER_PROFILES).forEach(function(id) {
      if (deletedSet.has(id)) return;
      usersMap[id] = { employeeId: id, fullName: USER_PROFILES[id], role: 'user', department: USER_DEPARTMENTS[id] || 'GSE', tel: '', isBuiltIn: true };
    });

    // 2. ผสานข้อมูลล่าสุดจากชีต Users (และกรองแถวที่ระบบเก่าเคยสร้างอัตโนมัติโดยไม่มีชื่อจริงออก)
    const sheet = getUsersSheet();
    if (sheet) {
      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        const uId = (data[i][0] || '').toString().trim().toUpperCase();
        if (!uId || deletedSet.has(uId)) continue;
        const uName = (data[i][1] || '').toString().trim();
        if (isAutoCreatedGuestRow(uId, uName)) continue;
        const uRole = (data[i][2] || 'user').toString().trim().toLowerCase();
        const uDept = (data[i][3] || '').toString().trim();
        const uTel = (data[i][4] || '').toString().trim();

        const prev = usersMap[uId] || {};
        usersMap[uId] = {
          employeeId: uId,
          fullName: (uName && uName !== uId) ? uName : (prev.fullName || uName || uId),
          role: uRole || prev.role || 'user',
          department: uDept || prev.department || '',
          tel: uTel || prev.tel || '',
          inSheet: true
        };
      }
    }

    const roleOrder = { 'admin': 1, 'manager': 2, 'supervisor': 3, 'lead_technician': 4, 'senior_technician': 5, 'technician': 6, 'user': 7 };
    const usersList = Object.keys(usersMap).map(function(k) { return usersMap[k]; }).sort(function(a, b) {
      const oa = roleOrder[a.role] || 9;
      const ob = roleOrder[b.role] || 9;
      if (oa !== ob) return oa - ob;
      return a.employeeId.localeCompare(b.employeeId);
    });

    return {
      success: true,
      users: usersList
    };
  } catch (err) {
    Logger.log('Error in getAllUsersForAdmin: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการโหลดรายชื่อผู้ใช้: ' + err.message };
  }
}

/**
 * adminSaveUser - ให้เฉพาะ Admin สร้าง User ID ใหม่ หรือแก้ไขข้อมูล User ID เดิมลงในชีต Users
 */
function adminSaveUser(userData, adminEmpId) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    ensureDynamicUserProfilesLoaded();
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: เฉพาะ User Admin เท่านั้นที่สามารถสร้างหรือแก้ไข User ID ได้' };
    }

    if (!userData || !userData.employeeId) {
      return { success: false, message: 'กรุณาระบุรหัสพนักงาน (User ID)' };
    }

    const targetId = userData.employeeId.toString().trim().toUpperCase().replace(/\s+/g, '');
    if (!/^TL\d{6}$/.test(targetId)) {
      return { success: false, message: 'รหัสพนักงาน (User ID) ต้องขึ้นต้นด้วย TL ตามด้วยตัวเลข 6 หลัก (รวม 8 ตัวอักษร เช่น TL123456)' };
    }

    const fullName = (userData.fullName || '').toString().trim();
    if (!fullName || fullName.toUpperCase() === targetId) {
      return { success: false, message: 'กรุณาระบุชื่อ-นามสกุลจริงของพนักงาน (Full Name)' };
    }

    const validRoles = ['user', 'technician', 'senior_technician', 'lead_technician', 'supervisor', 'manager', 'admin'];
    let role = (userData.role || 'user').toString().trim().toLowerCase();
    if (validRoles.indexOf(role) === -1) role = 'user';

    const department = (userData.department || '').toString().trim();
    const tel = (userData.tel || '').toString().trim();

    // หากเคยถูกลบไว้ก่อนหน้า ให้ปลดล็อกออกจากรายการลบ
    const deletedSet = getDeletedUserIdsSet();
    if (deletedSet.has(targetId)) {
      deletedSet.delete(targetId);
      saveDeletedUserIdsSet(deletedSet);
    }

    const sheet = getUsersSheet();
    const data = sheet.getDataRange().getValues();
    let foundRow = -1;
    for (let i = 1; i < data.length; i++) {
      if ((data[i][0] || '').toString().trim().toUpperCase() === targetId) {
        foundRow = i + 1;
        break;
      }
    }

    const rowValues = [targetId, fullName, role, department, tel];
    const isUpdate = foundRow > 0;
    if (isUpdate) {
      sheet.getRange(foundRow, 1, 1, 5).setValues([rowValues]);
    } else {
      sheet.appendRow(rowValues);
    }

    SpreadsheetApp.flush();
    try {
      CacheService.getScriptCache().remove(DYNAMIC_USERS_CACHE_KEY);
    } catch(e) {}
    ensureDynamicUserProfilesLoaded(true);

    const allRes = getAllUsersForAdmin(empId);
    return {
      success: true,
      isUpdate: isUpdate,
      message: (isUpdate ? 'อัปเดตข้อมูล User ID ' : 'สร้าง User ID ใหม่ ') + targetId + ' (' + fullName + ' — สิทธิ์ ' + role.toUpperCase() + ') เรียบร้อยแล้ว',
      users: allRes.users || [],
      technicians: getTechniciansList()
    };
  } catch (err) {
    Logger.log('Error in adminSaveUser: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการบันทึก User ID: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

/**
 * adminBulkSaveUsers - ให้เฉพาะ User Admin เพิ่มหรืออัปเดต User หลายคนพร้อมกันในครั้งเดียว (Batch Upsert)
 */
function adminBulkSaveUsers(usersList, adminEmpId) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    ensureDynamicUserProfilesLoaded();
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: เฉพาะ User Admin เท่านั้นที่สามารถเพิ่มผู้ใช้งานหลายคนพร้อมกันได้' };
    }

    if (!Array.isArray(usersList) || usersList.length === 0) {
      return { success: false, message: 'ไม่พบรายการผู้ใช้งานที่ต้องการบันทึก กรุณาตรวจสอบข้อมูลอีกครั้ง' };
    }

    const validRoles = ['user', 'technician', 'senior_technician', 'lead_technician', 'supervisor', 'manager', 'admin'];
    const deletedSet = getDeletedUserIdsSet();
    let deletedSetChanged = false;

    const sheet = getUsersSheet();
    const data = sheet.getDataRange().getValues();
    const existingRowMap = {};
    for (let i = 1; i < data.length; i++) {
      const rowId = (data[i][0] || '').toString().trim().toUpperCase();
      if (rowId && !existingRowMap[rowId]) {
        existingRowMap[rowId] = i + 1;
      }
    }

    const seenInBatch = {};
    const newRowsToAppend = [];
    let createdCount = 0;
    let updatedCount = 0;
    const errors = [];

    for (let idx = 0; idx < usersList.length; idx++) {
      const item = usersList[idx] || {};
      const targetId = (item.employeeId || '').toString().trim().toUpperCase().replace(/\s+/g, '');
      const fullName = (item.fullName || '').toString().trim();
      let role = (item.role || 'user').toString().trim().toLowerCase();
      if (validRoles.indexOf(role) === -1) role = 'user';
      const department = (item.department || '').toString().trim();
      const tel = (item.tel || '').toString().trim();

      if (!targetId) continue;

      if (!/^TL\d{6}$/.test(targetId)) {
        errors.push('แถวที่ ' + (idx + 1) + ' (' + targetId + '): รหัสต้องขึ้นต้นด้วย TL ตามด้วยตัวเลข 6 หลัก');
        continue;
      }
      if (!fullName || fullName.toUpperCase() === targetId) {
        errors.push('แถวที่ ' + (idx + 1) + ' (' + targetId + '): กรุณาระบุชื่อ-นามสกุลจริงของพนักงาน');
        continue;
      }

      if (deletedSet.has(targetId)) {
        deletedSet.delete(targetId);
        deletedSetChanged = true;
      }

      const rowValues = [targetId, fullName, role, department, tel];

      if (seenInBatch[targetId]) {
        // กรณีมีรหัสซ้ำในชุดข้อมูลเดียวกัน ให้ใช้ข้อมูลบรรทัดล่าสุดทับ
        const prevRef = seenInBatch[targetId];
        if (prevRef.type === 'existing') {
          sheet.getRange(prevRef.rowNumber, 1, 1, 5).setValues([rowValues]);
        } else if (prevRef.type === 'append') {
          newRowsToAppend[prevRef.appendIndex] = rowValues;
        }
        continue;
      }

      if (existingRowMap[targetId]) {
        const rowNum = existingRowMap[targetId];
        sheet.getRange(rowNum, 1, 1, 5).setValues([rowValues]);
        seenInBatch[targetId] = { type: 'existing', rowNumber: rowNum };
        updatedCount++;
      } else {
        const appendIdx = newRowsToAppend.length;
        newRowsToAppend.push(rowValues);
        seenInBatch[targetId] = { type: 'append', appendIndex: appendIdx };
        createdCount++;
      }
    }

    if (createdCount === 0 && updatedCount === 0) {
      return {
        success: false,
        message: errors.length > 0
          ? ('ไม่สามารถบันทึกได้: ' + errors.slice(0, 3).join(' | '))
          : 'ไม่พบข้อมูลที่ถูกต้องสำหรับบันทึก'
      };
    }

    if (newRowsToAppend.length > 0) {
      const startRow = sheet.getLastRow() + 1;
      sheet.getRange(startRow, 1, newRowsToAppend.length, 5).setValues(newRowsToAppend);
    }

    if (deletedSetChanged) {
      saveDeletedUserIdsSet(deletedSet);
    }

    SpreadsheetApp.flush();
    try {
      CacheService.getScriptCache().remove(DYNAMIC_USERS_CACHE_KEY);
    } catch (e) {}
    ensureDynamicUserProfilesLoaded(true);

    const allRes = getAllUsersForAdmin(empId);
    const totalDone = createdCount + updatedCount;
    let summaryMsg = 'บันทึกผู้ใช้งานสำเร็จ ' + totalDone + ' คน (เพิ่มใหม่ ' + createdCount + ' คน / อัปเดต ' + updatedCount + ' คน)';
    if (errors.length > 0) {
      summaryMsg += ' [ข้ามรายการไม่สมบูรณ์ ' + errors.length + ' รายการ]';
    }

    return {
      success: true,
      createdCount: createdCount,
      updatedCount: updatedCount,
      errors: errors,
      message: summaryMsg,
      users: allRes.users || [],
      technicians: getTechniciansList()
    };
  } catch (err) {
    Logger.log('Error in adminBulkSaveUsers: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการบันทึกผู้ใช้งานแบบกลุ่ม: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * adminDeleteUser - ให้เฉพาะ Admin ลบ User ID ออกจากระบบ (รวมถึงระงับรหัสมาตรฐานหากถูกลบ)
 */
function adminDeleteUser(targetEmpIdInput, adminEmpId) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch(e) {
    return { success: false, message: 'ระบบกำลังบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    ensureDynamicUserProfilesLoaded();
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    if (!ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: เฉพาะ User Admin เท่านั้นที่สามารถลบ User ID ได้' };
    }

    const targetId = (targetEmpIdInput || '').toString().trim().toUpperCase();
    if (!targetId) {
      return { success: false, message: 'ไม่พบรหัสพนักงานที่ต้องการลบ' };
    }
    if (targetId === empId) {
      return { success: false, message: 'ไม่สามารถลบรหัส Admin ที่คุณกำลังล็อกอินใช้งานอยู่ได้' };
    }

    const sheet = getUsersSheet();
    const data = sheet.getDataRange().getValues();
    let deletedCount = 0;
    for (let i = data.length - 1; i >= 1; i--) {
      if ((data[i][0] || '').toString().trim().toUpperCase() === targetId) {
        sheet.deleteRow(i + 1);
        deletedCount++;
      }
    }

    // บันทึกการลบไว้ใน PropertiesService ด้วย เพื่อให้แม้เป็นรหัส Built-in ก็ถูกลบออกจากรายชื่อผู้มีสิทธิ์เข้าใช้งานจริง
    const deletedSet = getDeletedUserIdsSet();
    deletedSet.add(targetId);
    saveDeletedUserIdsSet(deletedSet);
    removeUserIdFromAllRoleLists(targetId);

    SpreadsheetApp.flush();
    try {
      CacheService.getScriptCache().remove(DYNAMIC_USERS_CACHE_KEY);
    } catch(e) {}
    ensureDynamicUserProfilesLoaded(true);

    const allRes = getAllUsersForAdmin(empId);
    return {
      success: true,
      message: 'ลบ User ID ' + targetId + ' ออกจากรายชื่อผู้มีสิทธิ์เข้าใช้งานระบบเรียบร้อยแล้ว',
      users: allRes.users || [],
      technicians: getTechniciansList()
    };
  } catch (err) {
    Logger.log('Error in adminDeleteUser: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการลบ User ID: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

// ============================================================
// === WEEKLY PM SUMMARY (OPEN ONLY — ADMIN / SUP / MANAGER) ==
// ============================================================

const PM_SUMMARY_GROUP_LABELS_ = {
  'AC': 'AC — Air Conditioning Unit (รถแอร์)',
  'AS': 'AS — Air Starter Unit (รถสตาร์ทลม)',
  'BU': 'BU — Passenger Bus (รถบัสผู้โดยสาร)',
  'CB': 'CB — Conveyor Belt (รถสายพานลำเลียง)',
  'FL': 'FL — Forklift (รถโฟล์คลิฟท์)',
  'GE': 'GE — Generator (เครื่องปั่นไฟ)',
  'GP': 'GP — Ground Power Unit (รถจ่ายไฟ GPU)',
  'LV': 'LV — Lavatory Truck (รถดูดส้วม)',
  'MP': 'MP — Maintenance Platform (รถกระเช้าซ่อมบำรุง)',
  'PB': 'PB — Pushback Tractor (รถดันเครื่องบิน)',
  'PS-MOT': 'PS (Motorized) — รถบันไดผู้โดยสารมีเครื่องยนต์',
  'PU': 'PU — Pick-up Truck (รถกระบะ)',
  'PW': 'PW — Potable Water Truck (รถน้ำดื่ม)',
  'TR': 'TR — Baggage Towing Tractor (รถลากจูงสัมภาระ)',
  'TT': 'TT — Transport Truck (รถบรรทุก)',
  'VA': 'VA — Van (รถตู้)',
  'VP': 'VP — VIP Van (รถตู้ VIP)',
  'WT': 'WT — Water Truck (รถน้ำ)',
  'PS-TOW': 'PS (Towable) — บันไดผู้โดยสารแบบลากจูง',
  'TB': 'TB — Aircraft Towbar (คานลากจูงเครื่องบิน)',
  'ES': 'ES — Engineering Step (บันไดช่าง)',
  'LT': 'LT — Lift (แท่นยก / ลิฟท์)',
  'N2': 'N2 — Nitrogen / Wheel Cart (รถเข็นไนโตรเจน/ล้อ)',
  'BC': 'BC — Baggage Cart (รถเข็น/สาลี่สัมภาระ)'
};
const PM_SUMMARY_MOTORIZED_PS_CODES_ = ['TLM-PS-072', 'TLM-PS-073'];
const PM_SUMMARY_TOWABLE_PREFIXES_ = ['BC', 'TB', 'ES', 'N2', 'LT'];
const PM_SUMMARY_TOWABLE_ORDER_ = { 'PS-TOW': 1, 'TB': 2, 'ES': 3, 'LT': 4, 'N2': 5, 'BC': 6 };

/**
 * readAllKpiDecisionsMap_ - อ่านข้อมูลข้อยกเว้น KPI_Decisions ทั้งหมดเป็น Map ตาม MonthKey
 */
function readAllKpiDecisionsMap_() {
  const map = {};
  try {
    const decSheet = getKpiDecisionsSheet_();
    const lastRow = decSheet.getLastRow();
    if (lastRow <= 1) return map;
    const rows = decSheet.getRange(2, 1, lastRow - 1, 8).getValues();
    for (let i = 0; i < rows.length; i++) {
      const mKey = (rows[i][0] || '').toString().trim();
      if (!mKey) continue;
      let pmExcludedKeys = [];
      let pmExcludeNotes = {};
      try {
        const parsedKeys = JSON.parse(rows[i][4] || '[]');
        if (Array.isArray(parsedKeys)) pmExcludedKeys = parsedKeys;
      } catch (e1) {}
      try {
        const parsedNotes = JSON.parse(rows[i][5] || '{}');
        if (parsedNotes && typeof parsedNotes === 'object') pmExcludeNotes = parsedNotes;
      } catch (e2) {}
      map[mKey] = {
        hasSaved: true,
        pmExcludedKeys: pmExcludedKeys,
        pmExcludeNotes: pmExcludeNotes,
        updatedBy: (rows[i][6] || '').toString(),
        updatedAt: (rows[i][7] || '').toString()
      };
    }
  } catch (err) {
    Logger.log('Warning in readAllKpiDecisionsMap_: ' + err.message);
  }
  return map;
}

/**
 * computePmKpiSummaryForItems_ - คำนวณ % KPI PM ประจำเดือน (U/S และข้อยกเว้นใน KPI_Decisions ไม่นับล่าช้า)
 */
function computePmKpiSummaryForItems_(totalPm, unfinishedItems, decision) {
  const total = totalPm || 0;
  const excludedSet = {};
  if (decision && Array.isArray(decision.pmExcludedKeys)) {
    for (let i = 0; i < decision.pmExcludedKeys.length; i++) {
      if (decision.pmExcludedKeys[i]) excludedSet[decision.pmExcludedKeys[i]] = true;
    }
  }
  let delayedCount = 0;
  let exemptCount = 0;
  const list = unfinishedItems || [];
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (it.woStatus === 'U/S' || excludedSet[it.itemKey]) {
      exemptCount++;
    } else if (it.woStatus === 'OPEN') {
      delayedCount++;
    }
  }
  const kpiPct = total > 0 ? (Math.round(((total - delayedCount) * 10000) / total) / 100) : 100;
  const pass = kpiPct >= 80;
  const maxAllowedDelayed = Math.floor(total * 0.2);
  const neededToReach80 = (!pass && total > 0) ? Math.max(0, delayedCount - maxAllowedDelayed) : 0;
  return {
    totalPm: total,
    delayedCount: delayedCount,
    exemptCount: exemptCount,
    kpiPct: kpiPct,
    pass: pass,
    neededToReach80: neededToReach80,
    hasSavedDecision: !!(decision && decision.hasSaved)
  };
}

/**
 * parseWoSheetPmMonth_ - อ่านและจำแนกรายการ PM ของ 1 แท็บเดือน (ใช้ normalizeWoKpiStatus_ และ parseWoDateInMonthContext_ ให้ตรงกับ KPI 100%)
 */
function parseWoSheetPmMonth_(sheet, targetMonth, targetYear, masterMap, decision, includeKpi) {
  const actualTabName = sheet.getName();
  const sheetUrl = 'https://docs.google.com/spreadsheets/d/' + WO_SPREADSHEET_ID + '/edit#gid=' + sheet.getSheetId();
  const headerRow = findWoHeaderRow(sheet);
  const lastRow = sheet.getLastRow();
  if (lastRow <= headerRow) {
    return {
      tabName: actualTabName,
      sheetUrl: sheetUrl,
      totalPm: 0,
      completedPm: 0,
      openPm: 0,
      usPm: 0,
      unfinishedPm: 0,
      cancelledPm: 0,
      progressPct: 0,
      motorizedTotal: 0,
      motorizedCompleted: 0,
      motorizedOpen: 0,
      motorizedUs: 0,
      towableTotal: 0,
      towableCompleted: 0,
      towableOpen: 0,
      towableUs: 0,
      motorizedGroups: [],
      towableGroups: [],
      openItems: [],
      kpiPm: includeKpi ? computePmKpiSummaryForItems_(0, [], decision) : null
    };
  }

  const maxCols = Math.min(Math.max(sheet.getLastColumn(), 14), 20);
  const values = sheet.getRange(headerRow, 1, lastRow - headerRow + 1, maxCols).getValues();
  const hdrs = values[0] || [];
  const findColIdx = function(candidates, fallbackIdx) {
    for (let c = 0; c < hdrs.length; c++) {
      const h = (hdrs[c] || '').toString().trim().toUpperCase();
      if (candidates.indexOf(h) !== -1) return c;
    }
    return fallbackIdx;
  };

  const colEq = findColIdx(['EQ NO.', 'EQ NO', 'EQ.NO', 'EQUIPMENTS', 'GSE'], 0);
  const colSymptom = findColIdx(['อาการ', 'SYMPTOM', 'DAMAGE', 'SCHEDULE'], 1);
  const colPriority = findColIdx(['PRIORITY'], 2);
  const colWo = findColIdx(['W/O', 'WO', 'W/O NO.', 'W/O NUMBER'], 3);
  const colStatus = findColIdx(['สถานะ W/O', 'STATUS W/O', 'STATUS'], 4);
  const colOpenedBy = findColIdx(['คนเปิดใบงาน', 'OPENED BY'], 7);
  const colOpenDate = findColIdx(['วันที่เปิด', 'OPEN DATE'], 8);
  const colRemark = findColIdx(['หมายเหตุ', 'REMARK', 'NOTE'], 13);

  const excludedSet = {};
  const excludeNotes = {};
  if (includeKpi && decision) {
    if (Array.isArray(decision.pmExcludedKeys)) {
      for (let i = 0; i < decision.pmExcludedKeys.length; i++) {
        if (decision.pmExcludedKeys[i]) excludedSet[decision.pmExcludedKeys[i]] = true;
      }
    }
    if (decision.pmExcludeNotes && typeof decision.pmExcludeNotes === 'object') {
      Object.keys(decision.pmExcludeNotes).forEach(function(k) {
        excludeNotes[k] = decision.pmExcludeNotes[k];
      });
    }
  }

  const groupsMap = {};
  const allOpenItems = [];
  let totalPm = 0;
  let completedPm = 0;
  let openPm = 0;
  let usPm = 0;
  let cancelledPm = 0;

  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const eqCode = (row[colEq] || '').toString().trim().toUpperCase();
    if (!eqCode) continue;

    const symptom = (row[colSymptom] || '').toString().trim();
    const priority = (row[colPriority] || '').toString().trim().toUpperCase();
    const isPmRow = (priority === 'PM') || /^PM\b/i.test(symptom);
    if (!isPmRow) continue;

    const status = normalizeWoKpiStatus_(row[colStatus]);
    if (status === 'CANCEL') {
      cancelledPm++;
      continue;
    }

    const woNo = (row[colWo] != null) ? row[colWo].toString().trim() : '';
    const openedBy = (colOpenedBy < row.length && row[colOpenedBy] != null) ? row[colOpenedBy].toString().trim().toUpperCase() : '';
    const openDate = (colOpenDate < row.length) ? parseWoDateInMonthContext_(row[colOpenDate], targetMonth, targetYear).dmy : '';
    const remark = (colRemark < row.length && row[colRemark] != null) ? row[colRemark].toString().trim() : '';
    const sheetRow = headerRow + r;
    const itemKey = eqCode + '|' + (woNo || ('R' + sheetRow));

    const parts = eqCode.split('-');
    const prefix = (parts.length >= 2) ? parts[1] : 'OTHER';
    const eqShortNo = (parts.length >= 3) ? (prefix + '-' + parts.slice(2).join('-')) : eqCode;

    let groupKey = prefix;
    let isTowable = false;
    if (prefix === 'PS') {
      if (PM_SUMMARY_MOTORIZED_PS_CODES_.indexOf(eqCode) !== -1) {
        groupKey = 'PS-MOT';
        isTowable = false;
      } else {
        groupKey = 'PS-TOW';
        isTowable = true;
      }
    } else if (PM_SUMMARY_TOWABLE_PREFIXES_.indexOf(prefix) !== -1) {
      groupKey = prefix;
      isTowable = true;
    }

    if (!groupsMap[groupKey]) {
      groupsMap[groupKey] = {
        groupKey: groupKey,
        groupCode: prefix,
        groupLabel: PM_SUMMARY_GROUP_LABELS_[groupKey] || (prefix + ' — ' + (masterMap[eqCode] || 'Ground Support Equipment')),
        category: isTowable ? 'TOWABLE' : 'MOTORIZED',
        total: 0,
        completed: 0,
        open: 0,
        us: 0,
        unfinished: 0,
        progressPct: 0,
        openItems: [],
        completedItems: []
      };
    }

    const grp = groupsMap[groupKey];
    totalPm++;
    grp.total++;

    if (status === 'CLOSED' || status === 'COMPLETE') {
      completedPm++;
      grp.completed++;
      grp.completedItems.push({
        eqCode: eqCode,
        eqShortNo: eqShortNo,
        checkLevel: symptom || 'PM',
        woNo: woNo,
        status: status
      });
    } else {
      const isUs = (status === 'U/S');
      if (isUs) {
        usPm++;
        grp.us++;
      } else {
        openPm++;
        grp.open++;
      }
      grp.unfinished++;

      const isKpiExempt = includeKpi ? (isUs || !!excludedSet[itemKey]) : false;
      const kpiExemptNote = includeKpi
        ? (isUs ? (remark || 'รถเสีย (U/S)') : (excludeNotes[itemKey] || (excludedSet[itemKey] ? 'ยกเว้นใน KPI' : '')))
        : '';

      const openItem = {
        itemKey: itemKey,
        eqCode: eqCode,
        eqShortNo: eqShortNo,
        equipmentName: masterMap[eqCode] || '',
        groupKey: groupKey,
        groupCode: prefix,
        category: isTowable ? 'TOWABLE' : 'MOTORIZED',
        checkLevel: symptom || 'PM',
        woNo: woNo,
        woStatus: status,
        openDate: openDate,
        openedBy: openedBy,
        remark: remark,
        kpiExempt: isKpiExempt,
        kpiExemptNote: kpiExemptNote,
        sheetRow: sheetRow
      };
      grp.openItems.push(openItem);
      allOpenItems.push(openItem);
    }
  }

  const motorizedGroups = [];
  const towableGroups = [];
  let motorizedTotal = 0, motorizedCompleted = 0, motorizedOpen = 0, motorizedUs = 0;
  let towableTotal = 0, towableCompleted = 0, towableOpen = 0, towableUs = 0;

  const sortUnfinished = function(a, b) {
    if (a.woStatus !== b.woStatus) return a.woStatus === 'OPEN' ? -1 : 1;
    return a.eqCode.localeCompare(b.eqCode, 'en', { numeric: true });
  };

  Object.keys(groupsMap).forEach(function(k) {
    const g = groupsMap[k];
    g.progressPct = g.total > 0 ? Math.round((g.completed / g.total) * 1000) / 10 : 0;
    g.openItems.sort(sortUnfinished);
    g.completedItems.sort(function(a, b) { return a.eqCode.localeCompare(b.eqCode, 'en', { numeric: true }); });

    if (g.category === 'TOWABLE') {
      towableGroups.push(g);
      towableTotal += g.total;
      towableCompleted += g.completed;
      towableOpen += g.open;
      towableUs += g.us;
    } else {
      motorizedGroups.push(g);
      motorizedTotal += g.total;
      motorizedCompleted += g.completed;
      motorizedOpen += g.open;
      motorizedUs += g.us;
    }
  });

  motorizedGroups.sort(function(a, b) { return a.groupKey.localeCompare(b.groupKey); });
  towableGroups.sort(function(a, b) {
    const oa = PM_SUMMARY_TOWABLE_ORDER_[a.groupKey] || 99;
    const ob = PM_SUMMARY_TOWABLE_ORDER_[b.groupKey] || 99;
    if (oa !== ob) return oa - ob;
    return a.groupKey.localeCompare(b.groupKey);
  });

  const progressPct = totalPm > 0 ? Math.round((completedPm / totalPm) * 1000) / 10 : 0;
  const kpiPm = includeKpi ? computePmKpiSummaryForItems_(totalPm, allOpenItems, decision) : null;

  return {
    tabName: actualTabName,
    sheetUrl: sheetUrl,
    totalPm: totalPm,
    completedPm: completedPm,
    openPm: openPm,
    usPm: usPm,
    unfinishedPm: openPm + usPm,
    cancelledPm: cancelledPm,
    progressPct: progressPct,
    motorizedTotal: motorizedTotal,
    motorizedCompleted: motorizedCompleted,
    motorizedOpen: motorizedOpen,
    motorizedUs: motorizedUs,
    towableTotal: towableTotal,
    towableCompleted: towableCompleted,
    towableOpen: towableOpen,
    towableUs: towableUs,
    motorizedGroups: motorizedGroups,
    towableGroups: towableGroups,
    openItems: allOpenItems,
    kpiPm: kpiPm
  };
}

/**
 * getWoSheetMonthlyPmSummary - ดึงสรุปงาน PM (เดือนที่เลือก + งานค้างจากเดือนก่อนหน้า) จากชีต "บันทึกการเปิด W/O"
 * สงวนสิทธิ์เฉพาะ Admin, Supervisor และ Manager เท่านั้น (ข้อมูล KPI สงวนเฉพาะ Admin และ Supervisor)
 */
function getWoSheetMonthlyPmSummary(monthNum, yearNum, requesterEmpId, lookbackMode) {
  try {
    ensureDynamicUserProfilesLoaded();
    const empId = (requesterEmpId || '').toString().trim().toUpperCase();
    const isAdmin = ADMIN_IDS.includes(empId);
    const isSup = SUPERVISOR_IDS.includes(empId);
    const isAllowed = isAdmin || isSup || MANAGER_IDS.includes(empId);
    if (!isAllowed) {
      return {
        success: false,
        message: 'ปฏิเสธสิทธิ์: เฉพาะ Admin, Supervisor และ Manager เท่านั้นที่สามารถดูสรุปงาน PM รายสัปดาห์ได้'
      };
    }

    const canViewKpi = isAdmin || isSup;
    const lookback = (String(lookbackMode || '3m').trim().toLowerCase() === 'all') ? 'all' : '3m';

    const now = new Date();
    let targetMonth = parseInt(monthNum, 10);
    let targetYear = parseInt(yearNum, 10);
    if (isNaN(targetMonth) || targetMonth < 1 || targetMonth > 12) {
      targetMonth = now.getMonth() + 1;
    }
    if (isNaN(targetYear) || targetYear < 2020 || targetYear > 2100) {
      targetYear = now.getFullYear();
    }

    const monthsEn = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const monthsTh = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    const monthEn = monthsEn[targetMonth - 1];
    const monthTh = monthsTh[targetMonth - 1];
    const monthKey = targetYear + '-' + String(targetMonth).padStart(2, '0');
    const generatedAt = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');

    const ss = SpreadsheetApp.openById(WO_SPREADSHEET_ID);
    const availableMonths = listAvailableWoMonths_(ss);
    const found = findWoSheetForMonth_(ss, targetMonth, targetYear);
    const sheet = found.sheet;
    const primaryTabName = found.primaryTabName;

    // โหลด Master Equipment Map ครั้งเดียว
    const masterMap = {};
    try {
      const masterList = getEquipmentList(false) || [];
      for (let m = 0; m < masterList.length; m++) {
        const key = (masterList[m].gseNo || '').toString().trim().toUpperCase();
        if (key) masterMap[key] = masterList[m].description || '';
      }
    } catch (eM) {}

    // โหลด KPI Decisions ครั้งเดียว (เฉพาะ Admin & Supervisor)
    const decisionsMap = canViewKpi ? readAllKpiDecisionsMap_() : {};

    let currParsed = null;
    if (sheet) {
      currParsed = parseWoSheetPmMonth_(sheet, targetMonth, targetYear, masterMap, decisionsMap[monthKey] || null, canViewKpi);
    }

    // สแกนหา PM ที่ยังค้างจากเดือนก่อนหน้า (ไม่นับรวมในยอด/KPI ของเดือนนี้)
    const earlierTabs = availableMonths.filter(function(m) {
      return (m.year < targetYear) || (m.year === targetYear && m.month < targetMonth);
    });
    const maxLookback = (lookback === 'all') ? 12 : 3;
    const hasOlderTabs = earlierTabs.length > maxLookback;
    const scanList = earlierTabs.slice(0, maxLookback);

    const carryOverMonths = [];
    let carryOverTotalOpen = 0;
    let carryOverTotalUs = 0;

    for (let sIdx = 0; sIdx < scanList.length; sIdx++) {
      const prevInfo = scanList[sIdx];
      const prevSheet = ss.getSheetByName(prevInfo.tabName);
      if (!prevSheet) continue;
      const prevMonthKey = prevInfo.year + '-' + String(prevInfo.month).padStart(2, '0');
      const prevParsed = parseWoSheetPmMonth_(
        prevSheet,
        prevInfo.month,
        prevInfo.year,
        masterMap,
        decisionsMap[prevMonthKey] || null,
        canViewKpi
      );
      if (prevParsed.unfinishedPm > 0) {
        const stripDoneGroups = function(arr) {
          return (arr || []).filter(function(g) { return g.unfinished > 0; }).map(function(g) {
            return {
              groupKey: g.groupKey,
              groupCode: g.groupCode,
              groupLabel: g.groupLabel,
              category: g.category,
              total: g.total,
              completed: g.completed,
              open: g.open,
              us: g.us,
              unfinished: g.unfinished,
              progressPct: g.progressPct,
              openItems: g.openItems
            };
          });
        };
        carryOverTotalOpen += prevParsed.openPm;
        carryOverTotalUs += prevParsed.usPm;
        carryOverMonths.push({
          month: prevInfo.month,
          year: prevInfo.year,
          monthKey: prevMonthKey,
          monthEn: monthsEn[prevInfo.month - 1],
          monthTh: monthsTh[prevInfo.month - 1],
          tabName: prevParsed.tabName,
          sheetUrl: prevParsed.sheetUrl,
          totalPm: prevParsed.totalPm,
          completedPm: prevParsed.completedPm,
          openPm: prevParsed.openPm,
          usPm: prevParsed.usPm,
          unfinishedPm: prevParsed.unfinishedPm,
          progressPct: prevParsed.progressPct,
          motorizedOpen: prevParsed.motorizedOpen,
          motorizedUs: prevParsed.motorizedUs,
          towableOpen: prevParsed.towableOpen,
          towableUs: prevParsed.towableUs,
          motorizedGroups: stripDoneGroups(prevParsed.motorizedGroups),
          towableGroups: stripDoneGroups(prevParsed.towableGroups),
          kpiPm: canViewKpi ? prevParsed.kpiPm : null
        });
      }
    }

    const baseSheetUrl = sheet
      ? currParsed.sheetUrl
      : ('https://docs.google.com/spreadsheets/d/' + WO_SPREADSHEET_ID + '/edit');

    return {
      success: true,
      tabFound: !!sheet,
      tabName: sheet ? currParsed.tabName : primaryTabName,
      sheetUrl: baseSheetUrl,
      month: targetMonth,
      year: targetYear,
      monthKey: monthKey,
      monthEn: monthEn,
      monthTh: monthTh,
      canViewKpi: canViewKpi,
      totalPm: currParsed ? currParsed.totalPm : 0,
      completedPm: currParsed ? currParsed.completedPm : 0,
      openPm: currParsed ? currParsed.openPm : 0,
      usPm: currParsed ? currParsed.usPm : 0,
      unfinishedPm: currParsed ? currParsed.unfinishedPm : 0,
      cancelledPm: currParsed ? currParsed.cancelledPm : 0,
      progressPct: currParsed ? currParsed.progressPct : 0,
      motorizedTotal: currParsed ? currParsed.motorizedTotal : 0,
      motorizedCompleted: currParsed ? currParsed.motorizedCompleted : 0,
      motorizedOpen: currParsed ? currParsed.motorizedOpen : 0,
      motorizedUs: currParsed ? currParsed.motorizedUs : 0,
      towableTotal: currParsed ? currParsed.towableTotal : 0,
      towableCompleted: currParsed ? currParsed.towableCompleted : 0,
      towableOpen: currParsed ? currParsed.towableOpen : 0,
      towableUs: currParsed ? currParsed.towableUs : 0,
      motorizedGroups: currParsed ? currParsed.motorizedGroups : [],
      towableGroups: currParsed ? currParsed.towableGroups : [],
      openItems: currParsed ? currParsed.openItems : [],
      kpiPm: canViewKpi ? (currParsed ? currParsed.kpiPm : null) : null,
      lookbackMode: lookback,
      hasOlderTabs: hasOlderTabs,
      carryOverMonths: carryOverMonths,
      carryOverMonthsCount: carryOverMonths.length,
      carryOverTotalOpen: carryOverTotalOpen,
      carryOverTotalUs: carryOverTotalUs,
      carryOverTotalUnfinished: carryOverTotalOpen + carryOverTotalUs,
      generatedAt: generatedAt,
      message: !sheet ? ('ไม่พบแท็บ "' + primaryTabName + '" ในไฟล์บันทึกการเปิด W/O') : ''
    };
  } catch (err) {
    Logger.log('Error in getWoSheetMonthlyPmSummary: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูล PM จากชีต W/O: ' + err.message };
  }
}

// ============================================================
// ระบบสรุป KPI ประจำเดือน (CM & PM) สำหรับ Supervisor และ Admin
// ดึงข้อมูลจากชีต "บันทึกการเปิด W/O" (WO_SPREADSHEET_ID)
// เก็บผลคัดกรองร่วมกันในชีต "KPI_Decisions" (SPREADSHEET_ID)
// ============================================================

/**
 * getKpiDecisionsSheet_ - เปิดหรือสร้างชีต "KPI_Decisions" ใน Spreadsheet หลัก
 */
function getKpiDecisionsSheet_() {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName('KPI_Decisions');
  const expectedHeaders = [
    'MonthKey',
    'ConfirmedComebacksJSON',
    'ComebackNotesJSON',
    'ManualComebacksJSON',
    'PmExcludedKeysJSON',
    'PmExcludeNotesJSON',
    'UpdatedBy',
    'UpdatedAt'
  ];
  if (!sheet) {
    sheet = ss.insertSheet('KPI_Decisions');
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
    sheet.getRange(1, 1, 1, expectedHeaders.length)
      .setFontWeight('bold')
      .setBackground('#1E3A8A')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * parseWoDateInMonthContext_ - แปลงวันที่จากชีต W/O โดยแก้สลับเดือน/วันด้วยบริบทของเดือนแท็บ
 */
function parseWoDateInMonthContext_(val, targetMonth, targetYear) {
  if (val === null || val === undefined || val === '') {
    return { dateObj: null, dmy: '' };
  }
  const makeDateIfValid = function(y, m, d) {
    if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== (m - 1) || dt.getDate() !== d) return null;
    return dt;
  };
  const fmtDmy = function(dt) {
    return String(dt.getDate()).padStart(2, '0') + '/' +
           String(dt.getMonth() + 1).padStart(2, '0') + '/' +
           dt.getFullYear();
  };

  if ((val instanceof Date || Object.prototype.toString.call(val) === '[object Date]') && !isNaN(val.getTime())) {
    if (val.getFullYear() < 2000) return { dateObj: null, dmy: '' };
    let dt = new Date(val.getFullYear(), val.getMonth(), val.getDate());
    // แก้กรณี Google Sheets / Excel สลับ MM/DD ในแท็บเดือน (เช่น 10/1/2026 เป็น 10 ม.ค. แทน 1 ต.ค.)
    if (targetMonth && (dt.getMonth() + 1) !== targetMonth && dt.getDate() === targetMonth && (dt.getMonth() + 1) <= 12) {
      const swapped = makeDateIfValid(targetYear || dt.getFullYear(), targetMonth, dt.getMonth() + 1);
      if (swapped) dt = swapped;
    }
    return { dateObj: dt, dmy: fmtDmy(dt) };
  }

  if (typeof val === 'number' && val > 40000 && val < 65000) {
    const baseMs = Date.UTC(1899, 11, 30) + Math.floor(val) * 86400000;
    const utcDt = new Date(baseMs);
    let dt = makeDateIfValid(utcDt.getUTCFullYear(), utcDt.getUTCMonth() + 1, utcDt.getUTCDate());
    if (dt && targetMonth && (dt.getMonth() + 1) !== targetMonth && dt.getDate() === targetMonth && (dt.getMonth() + 1) <= 12) {
      const swapped = makeDateIfValid(targetYear || dt.getFullYear(), targetMonth, dt.getMonth() + 1);
      if (swapped) dt = swapped;
    }
    return dt ? { dateObj: dt, dmy: fmtDmy(dt) } : { dateObj: null, dmy: String(val) };
  }

  const s = val.toString().trim();
  if (!s || /^N\/?A$/i.test(s) || s === '-' || s.indexOf('1899') !== -1) {
    return { dateObj: null, dmy: '' };
  }

  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const dt = makeDateIfValid(parseInt(isoMatch[1], 10), parseInt(isoMatch[2], 10), parseInt(isoMatch[3], 10));
    return dt ? { dateObj: dt, dmy: fmtDmy(dt) } : { dateObj: null, dmy: s };
  }

  const slashMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (slashMatch) {
    const p1 = parseInt(slashMatch[1], 10);
    const p2 = parseInt(slashMatch[2], 10);
    let yr = parseInt(slashMatch[3], 10);
    if (yr < 100) yr += 2000;
    if (yr > 2400) yr -= 543;

    let dt = null;
    if (p1 > 12) {
      dt = makeDateIfValid(yr, p2, p1);
    } else if (p2 > 12) {
      dt = makeDateIfValid(yr, p1, p2);
    } else if (targetMonth && p1 === targetMonth && p2 !== targetMonth) {
      dt = makeDateIfValid(yr, p1, p2);
    } else if (targetMonth && p2 === targetMonth && p1 !== targetMonth) {
      dt = makeDateIfValid(yr, p2, p1);
    } else {
      dt = makeDateIfValid(yr, p2, p1) || makeDateIfValid(yr, p1, p2);
    }
    return dt ? { dateObj: dt, dmy: fmtDmy(dt) } : { dateObj: null, dmy: s };
  }

  return { dateObj: null, dmy: s };
}

/**
 * normalizeWoKpiStatus_ - แปลงสถานะ W/O เป็นกลุ่มมาตรฐาน (CLOSED, COMPLETE, OPEN, U/S, CANCEL)
 */
function normalizeWoKpiStatus_(rawStatus) {
  const s = (rawStatus || '').toString().trim().toUpperCase();
  if (!s) return 'OPEN';
  if (s.indexOf('CANCEL') !== -1 || s.indexOf('ยกเลิก') !== -1) return 'CANCEL';
  if (s === 'U/S' || s === 'US' || s === 'UNSERVICEABLE' || s.indexOf('U/S') !== -1) return 'U/S';
  if (s === 'CLOSED' || s === 'CLOSE') return 'CLOSED';
  if (s === 'COMPLETE' || s === 'COMPLETED') return 'COMPLETE';
  return 'OPEN';
}

/**
 * findWoSheetForMonth_ - ค้นหาแท็บชีตของเดือน/ปีที่ต้องการใน WO_SPREADSHEET_ID
 */
function findWoSheetForMonth_(ss, targetMonth, targetYear) {
  const monthsEn = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const monthEn = monthsEn[targetMonth - 1];
  const targetDate = new Date(targetYear, targetMonth - 1, 1);
  const primaryTabName = getWoSheetTabName(targetDate);
  let sheet = ss.getSheetByName(primaryTabName);
  if (!sheet && monthEn) {
    const sheets = ss.getSheets();
    const tabPattern = new RegExp('^หน้าเก็บข้อมูล\\s+' + monthEn + '\\b.*' + targetYear + '$', 'i');
    for (let s = 0; s < sheets.length; s++) {
      if (tabPattern.test(sheets[s].getName().trim())) {
        sheet = sheets[s];
        break;
      }
    }
  }
  return { sheet: sheet, primaryTabName: primaryTabName };
}

/**
 * listAvailableWoMonths_ - รายชื่อแท็บเดือนที่มีอยู่ในไฟล์บันทึกการเปิด W/O (เรียงใหม่สุดก่อน)
 */
function listAvailableWoMonths_(ss) {
  const monthsEn = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const result = [];
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    const name = sheets[i].getName().trim();
    const m = name.match(/^หน้าเก็บข้อมูล\s+([A-Z]{3})\s+(\d{4})$/i);
    if (m) {
      const mIdx = monthsEn.indexOf(m[1].toUpperCase());
      const yr = parseInt(m[2], 10);
      if (mIdx !== -1 && !isNaN(yr)) {
        result.push({ month: mIdx + 1, year: yr, tabName: name });
      }
    }
  }
  result.sort(function(a, b) {
    if (b.year !== a.year) return b.year - a.year;
    return b.month - a.month;
  });
  return result;
}

/**
 * readWoMonthKpiRows_ - อ่านและจำแนกข้อมูล CM / PM จากแท็บเดือนในชีต W/O
 */
function readWoMonthKpiRows_(sheet, targetMonth, targetYear) {
  const headerRow = findWoHeaderRow(sheet);
  const values = sheet.getDataRange().getValues();
  if (!values || values.length <= headerRow) {
    return { cmRows: [], pmRows: [], cancelledCmCount: 0, cancelledPmCount: 0, duplicateWos: [] };
  }

  const hdrs = values[headerRow - 1] || [];
  const findColIdx = function(candidates, fallbackIdx) {
    for (let c = 0; c < hdrs.length; c++) {
      const h = (hdrs[c] || '').toString().trim().toUpperCase();
      if (candidates.indexOf(h) !== -1) return c;
    }
    return fallbackIdx;
  };

  const colEq = findColIdx(['EQ NO.', 'EQ NO', 'EQ.NO', 'EQUIPMENTS', 'GSE'], 0);
  const colSymptom = findColIdx(['อาการ', 'SYMPTOM', 'DAMAGE', 'SCHEDULE'], 1);
  const colPriority = findColIdx(['PRIORITY'], 2);
  const colWo = findColIdx(['W/O', 'WO', 'W/O NO.', 'W/O NUMBER'], 3);
  const colStatus = findColIdx(['สถานะ W/O', 'STATUS W/O', 'STATUS'], 4);
  const colOpenDate = findColIdx(['วันที่เปิด', 'OPEN DATE'], 8);
  const colCloseDate = findColIdx(['วันที่ปิด', 'CLOSE DATE', 'DATE : W/O  CLOSE', 'DATE : W/O CLOSE', 'วันที่เสร็จ'], 9);
  const colRemark = findColIdx(['หมายเหตุ', 'REMARK', 'NOTE'], 13);

  const cmRows = [];
  const pmRows = [];
  let cancelledCmCount = 0;
  let cancelledPmCount = 0;
  const woTracker = {};

  for (let r = headerRow; r < values.length; r++) {
    const row = values[r];
    const eqCode = (row[colEq] || '').toString().trim().toUpperCase();
    if (!eqCode) continue;

    const symptom = (row[colSymptom] || '').toString().trim();
    const priority = (row[colPriority] || '').toString().trim().toUpperCase();
    const woNo = (row[colWo] != null) ? row[colWo].toString().trim() : '';
    const status = normalizeWoKpiStatus_(row[colStatus]);
    const isPm = (priority === 'PM') || /^PM\b/i.test(symptom);

    if (status === 'CANCEL') {
      if (isPm) cancelledPmCount++;
      else cancelledCmCount++;
      continue;
    }

    if (woNo && !/^N\/?A$/i.test(woNo) && woNo !== '-') {
      const trackKey = (isPm ? 'PM' : 'CM') + '|' + woNo;
      if (!woTracker[trackKey]) {
        woTracker[trackKey] = { woNo: woNo, eqCode: eqCode, type: isPm ? 'PM' : 'CM', count: 0 };
      }
      woTracker[trackKey].count++;
    }

    const openParsed = parseWoDateInMonthContext_(row[colOpenDate], targetMonth, targetYear);
    const closeParsed = parseWoDateInMonthContext_(row[colCloseDate], targetMonth, targetYear);
    const remark = (row[colRemark] || '').toString().trim();

    const item = {
      rowNum: r + 1,
      eqCode: eqCode,
      symptom: symptom,
      priority: priority || (isPm ? 'PM' : 'CM'),
      woNo: woNo,
      status: status,
      openDateObj: openParsed.dateObj,
      openDateStr: openParsed.dmy,
      closeDateObj: closeParsed.dateObj,
      closeDateStr: closeParsed.dmy,
      remark: remark,
      fromPrevMonth: false
    };

    if (isPm) pmRows.push(item);
    else cmRows.push(item);
  }

  const duplicateWos = [];
  Object.keys(woTracker).forEach(function(k) {
    if (woTracker[k].count > 1) duplicateWos.push(woTracker[k]);
  });

  return {
    cmRows: cmRows,
    pmRows: pmRows,
    cancelledCmCount: cancelledCmCount,
    cancelledPmCount: cancelledPmCount,
    duplicateWos: duplicateWos
  };
}

/**
 * getMonthlyKpiReport - ดึงรายงาน KPI CM และ PM รายเดือนจากชีต "บันทึกการเปิด W/O" (เฉพาะ Supervisor & Admin)
 */
function getMonthlyKpiReport(monthNum, yearNum, requesterEmpId) {
  try {
    ensureDynamicUserProfilesLoaded();
    const empId = (requesterEmpId || '').toString().trim().toUpperCase();
    const isAllowed = ADMIN_IDS.includes(empId) || SUPERVISOR_IDS.includes(empId);
    if (!isAllowed) {
      return {
        success: false,
        message: 'ปฏิเสธสิทธิ์: หน้าสรุป KPI สงวนสิทธิ์เฉพาะ Supervisor และ Admin เท่านั้น'
      };
    }

    const ss = SpreadsheetApp.openById(WO_SPREADSHEET_ID);
    const availableMonths = listAvailableWoMonths_(ss);

    const now = new Date();
    let targetMonth = parseInt(monthNum, 10);
    let targetYear = parseInt(yearNum, 10);
    const hasExplicitParams = !isNaN(targetMonth) && !isNaN(targetYear);
    if (isNaN(targetMonth) || targetMonth < 1 || targetMonth > 12) targetMonth = now.getMonth() + 1;
    if (isNaN(targetYear) || targetYear < 2020 || targetYear > 2100) targetYear = now.getFullYear();

    let found = findWoSheetForMonth_(ss, targetMonth, targetYear);
    // หากเปิดครั้งแรกโดยไม่ได้ระบุเดือนและเดือนปัจจุบันยังไม่มีแท็บ ให้เปิดแท็บล่าสุดที่มีอยู่แทน
    if (!found.sheet && !hasExplicitParams && availableMonths.length > 0) {
      targetMonth = availableMonths[0].month;
      targetYear = availableMonths[0].year;
      found = findWoSheetForMonth_(ss, targetMonth, targetYear);
    }

    const monthsEn = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const monthsTh = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    const monthEn = monthsEn[targetMonth - 1];
    const monthTh = monthsTh[targetMonth - 1];
    const monthKey = targetYear + '-' + String(targetMonth).padStart(2, '0');
    const generatedAt = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');

    if (!found.sheet) {
      return {
        success: true,
        tabFound: false,
        month: targetMonth,
        year: targetYear,
        monthKey: monthKey,
        monthEn: monthEn,
        monthTh: monthTh,
        tabName: found.primaryTabName,
        availableMonths: availableMonths,
        generatedAt: generatedAt,
        message: 'ไม่พบแท็บ "' + found.primaryTabName + '" ในไฟล์บันทึกการเปิด W/O'
      };
    }

    const sheet = found.sheet;
    const actualTabName = sheet.getName();
    const sheetUrl = 'https://docs.google.com/spreadsheets/d/' + WO_SPREADSHEET_ID + '/edit#gid=' + sheet.getSheetId();
    const parsedCurr = readWoMonthKpiRows_(sheet, targetMonth, targetYear);

    // อ่าน 10 วันสุดท้ายของเดือนก่อนหน้า เพื่อตรวจ Comeback ที่ข้ามรอยต่อเดือนโดยไม่นับรวมใน Total CM เดือนนี้
    let prevTailCmRows = [];
    let cachedPrevPmRows = null;
    let cachedPrevMonthKey = '';
    const prevMonth = targetMonth === 1 ? 12 : (targetMonth - 1);
    const prevYear = targetMonth === 1 ? (targetYear - 1) : targetYear;
    const prevFound = findWoSheetForMonth_(ss, prevMonth, prevYear);
    if (prevFound.sheet) {
      const prevParsed = readWoMonthKpiRows_(prevFound.sheet, prevMonth, prevYear);
      cachedPrevPmRows = prevParsed.pmRows || [];
      cachedPrevMonthKey = prevYear + '-' + String(prevMonth).padStart(2, '0');
      const currMonthStartMs = new Date(targetYear, targetMonth - 1, 1).getTime();
      const lookbackStartMs = currMonthStartMs - (10 * 86400000);
      prevTailCmRows = prevParsed.cmRows.filter(function(item) {
        const refDt = item.closeDateObj || item.openDateObj;
        return refDt && refDt.getTime() >= lookbackStartMs && refDt.getTime() < currMonthStartMs + 86400000;
      }).map(function(item) {
        return {
          rowNum: item.rowNum,
          eqCode: item.eqCode,
          symptom: item.symptom,
          priority: item.priority,
          woNo: item.woNo,
          status: item.status,
          openDateObj: item.openDateObj,
          openDateStr: item.openDateStr,
          closeDateObj: item.closeDateObj,
          closeDateStr: item.closeDateStr,
          remark: item.remark,
          fromPrevMonth: true
        };
      });
    }

    // สรุปสถิติ CM (นับทุกสถานะที่ไม่ใช่ CANCEL)
    const cmStats = { closed: 0, complete: 0, open: 0, us: 0, total: 0, cancelled: parsedCurr.cancelledCmCount };
    const cmAllItems = [];
    parsedCurr.cmRows.forEach(function(item) {
      if (item.status === 'CLOSED') cmStats.closed++;
      else if (item.status === 'COMPLETE') cmStats.complete++;
      else if (item.status === 'U/S') cmStats.us++;
      else cmStats.open++;
      cmStats.total++;

      cmAllItems.push({
        key: item.eqCode + '|' + (item.woNo || ('R' + item.rowNum)),
        eqCode: item.eqCode,
        woNo: item.woNo,
        openDate: item.openDateStr,
        closeDate: item.closeDateStr,
        symptom: item.symptom,
        status: item.status
      });
    });

    // สแกนหาคู่ใบงาน CM Comeback ภายใน 7 วัน (จัดกลุ่มตาม EQ NO.)
    const byEqMap = {};
    prevTailCmRows.concat(parsedCurr.cmRows).forEach(function(item) {
      const eqNorm = (item.eqCode || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (!eqNorm) return;
      if (!byEqMap[eqNorm]) byEqMap[eqNorm] = [];
      byEqMap[eqNorm].push(item);
    });

    const comebackCandidates = [];
    Object.keys(byEqMap).sort().forEach(function(eqNorm) {
      const list = byEqMap[eqNorm];
      if (list.length < 2) return;
      list.sort(function(a, b) {
        const ta = a.openDateObj ? a.openDateObj.getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.openDateObj ? b.openDateObj.getTime() : Number.MAX_SAFE_INTEGER;
        if (ta !== tb) return ta - tb;
        if (a.fromPrevMonth !== b.fromPrevMonth) return a.fromPrevMonth ? -1 : 1;
        return a.rowNum - b.rowNum;
      });

      for (let i = 1; i < list.length; i++) {
        const curr = list[i];
        if (curr.fromPrevMonth || !curr.openDateObj) continue;

        // หาใบงานก่อนหน้าที่ใกล้ที่สุดในหน้าต่าง Comeback (-2..7 วันเทียบวันปิด, หรือ 0..7 วันเทียบวันเปิด)
        let matchedPrev = null;
        let matchedDiff = 0;
        let matchedByOpen = false;
        for (let j = i - 1; j >= 0; j--) {
          const prev = list[j];
          const refDt = prev.closeDateObj || prev.openDateObj;
          if (!refDt) continue;
          const byOpen = !prev.closeDateObj;
          const diffDays = Math.round((curr.openDateObj.getTime() - refDt.getTime()) / 86400000);
          const inWindow = byOpen ? (diffDays >= 0 && diffDays <= 7) : (diffDays >= -2 && diffDays <= 7);
          if (inWindow) {
            matchedPrev = prev;
            matchedDiff = diffDays;
            matchedByOpen = byOpen;
            break;
          }
        }

        if (matchedPrev) {
          const prevId = matchedPrev.woNo || ('R' + matchedPrev.rowNum);
          const currId = curr.woNo || ('R' + curr.rowNum);
          comebackCandidates.push({
            candidateKey: curr.eqCode + '|' + prevId + '|' + currId,
            eqCode: curr.eqCode,
            prevWo: matchedPrev.woNo,
            prevOpenDate: matchedPrev.openDateStr,
            prevCloseDate: matchedPrev.closeDateStr,
            prevSymptom: matchedPrev.symptom,
            prevStatus: matchedPrev.status,
            fromPrevMonth: !!matchedPrev.fromPrevMonth,
            currWo: curr.woNo,
            currOpenDate: curr.openDateStr,
            currCloseDate: curr.closeDateStr,
            currSymptom: curr.symptom,
            currStatus: curr.status,
            daysDiff: matchedDiff,
            comparedByOpenDate: matchedByOpen
          });
        }
      }
    });

    // สรุปสถิติ PM และแยก 4 กลุ่มรอบตรวจตามมาตรฐาน REMARK ในไฟล์ KPI PM
    const pmStats = { closed: 0, complete: 0, open: 0, us: 0, total: 0, cancelled: parsedCurr.cancelledPmCount };
    const pmGroupsMap = {
      motorized: { key: 'motorized', label: '1. รอบ 250/500/750/1000 ชม. หรือทุก 3 เดือน (Motorized GSE)', total: 0, done: 0, open: 0, us: 0 },
      tb: { key: 'tb', label: '2. รอบตรวจประจำเดือน — TOWBAR (TB)', total: 0, done: 0, open: 0, us: 0 },
      ps: { key: 'ps', label: '3. รอบตรวจทุก 3 เดือน — PASSENGER STEP (PS)', total: 0, done: 0, open: 0, us: 0 },
      bc: { key: 'bc', label: '4. รอบตรวจทุก 3 เดือน — BAGGAGE CART (BC)', total: 0, done: 0, open: 0, us: 0 }
    };
    const pmUnfinishedItems = [];

    parsedCurr.pmRows.forEach(function(item) {
      if (item.status === 'CLOSED') pmStats.closed++;
      else if (item.status === 'COMPLETE') pmStats.complete++;
      else if (item.status === 'U/S') pmStats.us++;
      else pmStats.open++;
      pmStats.total++;

      const parts = item.eqCode.split('-');
      const prefix = parts.length >= 2 ? parts[1] : '';
      let grpKey = 'motorized';
      if (prefix === 'TB') grpKey = 'tb';
      else if (prefix === 'PS') grpKey = 'ps';
      else if (prefix === 'BC') grpKey = 'bc';

      const grp = pmGroupsMap[grpKey];
      grp.total++;
      if (item.status === 'CLOSED' || item.status === 'COMPLETE') {
        grp.done++;
      } else if (item.status === 'U/S') {
        grp.us++;
      } else {
        grp.open++;
      }

      if (item.status === 'OPEN' || item.status === 'U/S') {
        pmUnfinishedItems.push({
          itemKey: item.eqCode + '|' + (item.woNo || ('R' + item.rowNum)),
          eqCode: item.eqCode,
          woNo: item.woNo,
          schedule: item.symptom || 'PM',
          status: item.status,
          openDate: item.openDateStr,
          remark: item.remark
        });
      }
    });

    pmUnfinishedItems.sort(function(a, b) {
      if (a.status !== b.status) return a.status === 'OPEN' ? -1 : 1;
      return a.eqCode.localeCompare(b.eqCode, 'en', { numeric: true });
    });

    // โหลดผลคัดกรองที่เคยบันทึกไว้ในชีต KPI_Decisions
    const savedDecisions = {
      hasSaved: false,
      confirmedComebacks: [],
      comebackNotes: {},
      manualComebacks: [],
      pmExcludedKeys: [],
      pmExcludeNotes: {},
      updatedBy: '',
      updatedAt: ''
    };
    try {
      const decSheet = getKpiDecisionsSheet_();
      const decLastRow = decSheet.getLastRow();
      if (decLastRow > 1) {
        const decRows = decSheet.getRange(2, 1, decLastRow - 1, 8).getValues();
        for (let d = 0; d < decRows.length; d++) {
          if ((decRows[d][0] || '').toString().trim() === monthKey) {
            savedDecisions.hasSaved = true;
            try { savedDecisions.confirmedComebacks = JSON.parse(decRows[d][1] || '[]'); } catch (e1) {}
            try { savedDecisions.comebackNotes = JSON.parse(decRows[d][2] || '{}'); } catch (e2) {}
            try { savedDecisions.manualComebacks = JSON.parse(decRows[d][3] || '[]'); } catch (e3) {}
            try { savedDecisions.pmExcludedKeys = JSON.parse(decRows[d][4] || '[]'); } catch (e4) {}
            try { savedDecisions.pmExcludeNotes = JSON.parse(decRows[d][5] || '{}'); } catch (e5) {}
            savedDecisions.updatedBy = (decRows[d][6] || '').toString();
            savedDecisions.updatedAt = (decRows[d][7] || '').toString();
            break;
          }
        }
      }
    } catch (decErr) {
      Logger.log('Warning reading KPI_Decisions: ' + decErr.message);
    }

    // สแกนแจ้งเตือนงาน PM ที่ยังค้างจากเดือนก่อนหน้า (สูงสุด 3 เดือนล่าสุด แบบอ่านเร็ว ไม่รวมใน % KPI เดือนนี้)
    const carryOverPmAlert = [];
    try {
      const earlierAlertsList = availableMonths.filter(function(m) {
        return (m.year < targetYear) || (m.year === targetYear && m.month < targetMonth);
      }).slice(0, 3);

      for (let aIdx = 0; aIdx < earlierAlertsList.length; aIdx++) {
        const mInfo = earlierAlertsList[aIdx];
        const mKey = mInfo.year + '-' + String(mInfo.month).padStart(2, '0');
        let openCnt = 0;
        let usCnt = 0;

        if (mKey === cachedPrevMonthKey && Array.isArray(cachedPrevPmRows)) {
          for (let p = 0; p < cachedPrevPmRows.length; p++) {
            if (cachedPrevPmRows[p].status === 'U/S') usCnt++;
            else if (cachedPrevPmRows[p].status === 'OPEN') openCnt++;
          }
        } else {
          const mSheet = ss.getSheetByName(mInfo.tabName);
          if (mSheet) {
            const mHdrRow = findWoHeaderRow(mSheet);
            const mLastRow = mSheet.getLastRow();
            if (mLastRow > mHdrRow) {
              const mCols = Math.min(Math.max(mSheet.getLastColumn(), 6), 8);
              const mVals = mSheet.getRange(mHdrRow, 1, mLastRow - mHdrRow + 1, mCols).getValues();
              const mHdrs = mVals[0] || [];
              const findFastCol = function(cands, fb) {
                for (let c = 0; c < mHdrs.length; c++) {
                  const h = (mHdrs[c] || '').toString().trim().toUpperCase();
                  if (cands.indexOf(h) !== -1) return c;
                }
                return fb;
              };
              const cEq = findFastCol(['EQ NO.', 'EQ NO', 'EQ.NO', 'EQUIPMENTS', 'GSE'], 0);
              const cSym = findFastCol(['อาการ', 'SYMPTOM', 'DAMAGE', 'SCHEDULE'], 1);
              const cPri = findFastCol(['PRIORITY'], 2);
              const cStat = findFastCol(['สถานะ W/O', 'STATUS W/O', 'STATUS'], 4);
              for (let r = 1; r < mVals.length; r++) {
                const eq = (mVals[r][cEq] || '').toString().trim();
                if (!eq) continue;
                const sym = (mVals[r][cSym] || '').toString().trim();
                const pri = (mVals[r][cPri] || '').toString().trim().toUpperCase();
                if (pri !== 'PM' && !/^PM\b/i.test(sym)) continue;
                const st = normalizeWoKpiStatus_(cStat < mVals[r].length ? mVals[r][cStat] : '');
                if (st === 'OPEN') openCnt++;
                else if (st === 'U/S') usCnt++;
              }
            }
          }
        }

        if ((openCnt + usCnt) > 0) {
          carryOverPmAlert.push({
            month: mInfo.month,
            year: mInfo.year,
            monthKey: mKey,
            monthEn: monthsEn[mInfo.month - 1],
            monthTh: monthsTh[mInfo.month - 1],
            openCount: openCnt,
            usCount: usCnt,
            totalUnfinished: openCnt + usCnt
          });
        }
      }
    } catch (coErr) {
      Logger.log('Warning scanning carryOverPmAlert: ' + coErr.message);
    }

    return {
      success: true,
      tabFound: true,
      month: targetMonth,
      year: targetYear,
      monthKey: monthKey,
      monthEn: monthEn,
      monthTh: monthTh,
      tabName: actualTabName,
      sheetUrl: sheetUrl,
      availableMonths: availableMonths,
      cmStats: cmStats,
      pmStats: pmStats,
      pmGroups: [pmGroupsMap.motorized, pmGroupsMap.tb, pmGroupsMap.ps, pmGroupsMap.bc],
      pmUnfinishedItems: pmUnfinishedItems,
      comebackCandidates: comebackCandidates,
      cmAllItems: cmAllItems,
      duplicateWos: parsedCurr.duplicateWos,
      savedDecisions: savedDecisions,
      carryOverPmAlert: carryOverPmAlert,
      generatedAt: generatedAt
    };
  } catch (err) {
    Logger.log('Error in getMonthlyKpiReport: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการคำนวณ KPI จากชีต W/O: ' + err.message };
  }
}

/**
 * saveMonthlyKpiDecisions - บันทึกผลคัดกรอง CM Comeback และข้อยกเว้น PM ประจำเดือนลงชีต KPI_Decisions
 */
function saveMonthlyKpiDecisions(monthNum, yearNum, payload, requesterEmpId) {
  ensureDynamicUserProfilesLoaded();
  const empId = (requesterEmpId || '').toString().trim().toUpperCase();
  const isAllowed = ADMIN_IDS.includes(empId) || SUPERVISOR_IDS.includes(empId);
  if (!isAllowed) {
    return {
      success: false,
      message: 'ปฏิเสธสิทธิ์: เฉพาะ Supervisor และ Admin เท่านั้นที่สามารถบันทึกผลคัดกรอง KPI ได้'
    };
  }

  const targetMonth = parseInt(monthNum, 10);
  const targetYear = parseInt(yearNum, 10);
  if (isNaN(targetMonth) || targetMonth < 1 || targetMonth > 12 || isNaN(targetYear) || targetYear < 2020 || targetYear > 2100) {
    return { success: false, message: 'เดือนหรือปีไม่ถูกต้อง' };
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังมีการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const monthKey = targetYear + '-' + String(targetMonth).padStart(2, '0');
    const updaterName = ADMIN_PROFILES[empId] || SUPERVISOR_PROFILES[empId] || empId;
    const updatedBy = updaterName + ' (' + empId + ')';
    const updatedAt = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');

    const safePayload = payload || {};
    const confirmedJson = JSON.stringify(Array.isArray(safePayload.confirmedComebacks) ? safePayload.confirmedComebacks : []);
    const notesJson = JSON.stringify(safePayload.comebackNotes && typeof safePayload.comebackNotes === 'object' ? safePayload.comebackNotes : {});
    const manualJson = JSON.stringify(Array.isArray(safePayload.manualComebacks) ? safePayload.manualComebacks : []);
    const pmExcludedJson = JSON.stringify(Array.isArray(safePayload.pmExcludedKeys) ? safePayload.pmExcludedKeys : []);
    const pmNotesJson = JSON.stringify(safePayload.pmExcludeNotes && typeof safePayload.pmExcludeNotes === 'object' ? safePayload.pmExcludeNotes : {});

    const sheet = getKpiDecisionsSheet_();
    const lastRow = sheet.getLastRow();
    let targetRow = -1;
    if (lastRow > 1) {
      const keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < keys.length; i++) {
        if ((keys[i][0] || '').toString().trim() === monthKey) {
          targetRow = i + 2;
          break;
        }
      }
    }
    if (targetRow === -1) {
      targetRow = Math.max(2, lastRow + 1);
    }

    const rowVals = [monthKey, confirmedJson, notesJson, manualJson, pmExcludedJson, pmNotesJson, updatedBy, updatedAt];
    for (let c = 0; c < rowVals.length; c++) {
      setPlainTextCell(sheet, targetRow, c + 1, rowVals[c]);
    }
    SpreadsheetApp.flush();

    return {
      success: true,
      monthKey: monthKey,
      updatedBy: updatedBy,
      updatedAt: updatedAt
    };
  } catch (err) {
    Logger.log('Error in saveMonthlyKpiDecisions: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการบันทึกผลคัดกรอง KPI: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch (le) {}
  }
}

/**
 * dedupeOpenWoDuplicatesInMonth_ - ตรวจสอบและลบแถวที่เขียนเบิ้ลในชีต "บันทึกการเปิด W/O" เฉพาะแถวที่ยัง OPEN เท่านั้น
 * กฎนิรภัย: ห้ามลบแถวที่สถานะเป็น CLOSED / COMPLETE หรือมีวันที่ปิดแล้วโดยเด็ดขาด
 * @param {number} monthNum - เดือน (1-12)
 * @param {number} yearNum - ปี ค.ศ.
 * @param {boolean} [dryRun=true] - true = แสดงรายการที่จะลบโดยยังไม่ลบจริง, false = ลบจริง
 * @returns {Object} สรุปผล
 */
function dedupeOpenWoDuplicatesInMonth_(monthNum, yearNum, dryRun) {
  const isDry = (dryRun !== false);
  const targetMonth = parseInt(monthNum, 10) || (new Date().getMonth() + 1);
  const targetYear = parseInt(yearNum, 10) || new Date().getFullYear();

  const lock = isDry ? null : LockService.getScriptLock();
  if (lock) {
    try {
      lock.waitLock(15000);
    } catch (e) {
      return { success: false, message: 'ระบบกำลังมีการแก้ไขข้อมูล กรุณาลองใหม่อีกครั้ง' };
    }
  }

  try {
    const ss = SpreadsheetApp.openById(WO_SPREADSHEET_ID);
    const found = findWoSheetForMonth_(ss, targetMonth, targetYear);
    if (!found || !found.sheet) {
      return {
        success: false,
        dryRun: isDry,
        tabName: found ? found.primaryTabName : '',
        message: 'ไม่พบแท็บเดือนที่ระบุในชีตบันทึกการเปิด W/O'
      };
    }

    const sheet = found.sheet;
    const tabName = sheet.getName();
    const headerRow = findWoHeaderRow(sheet);
    const lastRow = sheet.getLastRow();
    if (lastRow <= headerRow) {
      return {
        success: true,
        dryRun: isDry,
        tabName: tabName,
        duplicateGroupsFound: 0,
        rowsToDelete: [],
        rowsDeletedCount: 0,
        skippedClosedCount: 0
      };
    }

    // สร้าง Map วันที่ InformDate จากชีต Requests เพื่อเลือกเก็บแถวที่ตรงกับใบงานจริง
    const reqOpenDateByUuid = {};
    const reqOpenDateByEqWo = {};
    try {
      const reqSheet = getRequestsSheet();
      const reqVals = reqSheet.getDataRange().getValues();
      if (reqVals.length > 1) {
        const rh = reqVals[0];
        const uIdx = rh.indexOf('UUID');
        const dIdx = rh.indexOf('InformDate');
        const eIdx = rh.indexOf('EquipmentCode');
        const wIdx = rh.indexOf('WorkOrderNo');
        for (let i = 1; i < reqVals.length; i++) {
          const rUuid = (uIdx >= 0 ? (reqVals[i][uIdx] || '') : '').toString().trim();
          const rEq = (eIdx >= 0 ? (reqVals[i][eIdx] || '') : '').toString().trim().toUpperCase();
          const rWo = (wIdx >= 0 && reqVals[i][wIdx] != null ? reqVals[i][wIdx].toString().trim().replace(/\D/g, '') : '');
          const rDate = parseWoDateInMonthContext_(dIdx >= 0 ? reqVals[i][dIdx] : '', targetMonth, targetYear).dmy;
          if (rUuid && rDate) reqOpenDateByUuid[rUuid] = rDate;
          if (rEq && rWo && rDate) reqOpenDateByEqWo[rEq + '|' + rWo] = rDate;
        }
      }
    } catch (reqErr) {
      Logger.log('Warning reading Requests in dedupeOpenWoDuplicatesInMonth_: ' + reqErr.message);
    }

    const values = sheet.getDataRange().getValues();
    const hdrs = values[headerRow - 1] || [];
    const findColIdx = function(candidates, fallbackIdx) {
      for (let c = 0; c < hdrs.length; c++) {
        const h = (hdrs[c] || '').toString().trim().toUpperCase();
        if (candidates.indexOf(h) !== -1) return c;
      }
      return fallbackIdx;
    };

    const colEq = findColIdx(['EQ NO.', 'EQ NO', 'EQ.NO', 'EQUIPMENTS', 'GSE'], 0);
    const colSymptom = findColIdx(['อาการ', 'SYMPTOM', 'DAMAGE', 'SCHEDULE'], 1);
    const colPriority = findColIdx(['PRIORITY'], 2);
    const colWo = findColIdx(['W/O', 'WO', 'W/O NO.', 'W/O NUMBER'], 3);
    const colStatus = findColIdx(['สถานะ W/O', 'STATUS W/O', 'STATUS'], 4);
    const colOpenDate = findColIdx(['วันที่เปิด', 'OPEN DATE'], 8);
    const colCloseDate = findColIdx(['วันที่ปิด', 'CLOSE DATE', 'DATE : W/O  CLOSE', 'DATE : W/O CLOSE', 'วันที่เสร็จ'], 9);

    const numDataRows = values.length - headerRow;
    const notes = sheet.getRange(headerRow + 1, 1, numDataRows, 1).getNotes();

    const parsedRows = [];
    for (let i = 0; i < numDataRows; i++) {
      const row = values[headerRow + i];
      const eqCode = (row[colEq] || '').toString().trim().toUpperCase();
      if (!eqCode) continue;

      const symptom = (row[colSymptom] || '').toString().trim();
      const priority = (row[colPriority] || '').toString().trim().toUpperCase();
      const isPm = (priority === 'PM') || /^PM\b/i.test(symptom);
      const cleanWo = (row[colWo] != null) ? row[colWo].toString().trim().replace(/\D/g, '') : '';
      const status = normalizeWoKpiStatus_(row[colStatus]);
      const openDateStr = parseWoDateInMonthContext_(row[colOpenDate], targetMonth, targetYear).dmy;
      const closeDateStr = parseWoDateInMonthContext_(row[colCloseDate], targetMonth, targetYear).dmy;
      const noteStr = (notes[i] && notes[i][0]) ? notes[i][0].toString().trim() : '';
      const mUuid = noteStr.match(/UUID:([^\s\n]+)/);
      const noteUuid = mUuid && mUuid[1] ? mUuid[1].trim() : '';

      const isClosedOrComplete = (status === 'CLOSED' || status === 'COMPLETE' || !!closeDateStr);
      parsedRows.push({
        idx: parsedRows.length,
        rowNum: headerRow + 1 + i,
        eqCode: eqCode,
        symptom: symptom,
        isPm: isPm,
        cleanWo: cleanWo,
        status: status,
        openDateStr: openDateStr,
        closeDateStr: closeDateStr,
        noteUuid: noteUuid,
        isClosedOrComplete: isClosedOrComplete
      });
    }

    // Union-Find จัดกลุ่มแถวซ้ำที่มี UUID+EQ ตรงกัน หรือ Type+EQ+W/O ตรงกัน
    const parent = parsedRows.map(function(_, idx) { return idx; });
    const findRoot = function(x) {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const union = function(a, b) {
      const ra = findRoot(a), rb = findRoot(b);
      if (ra !== rb) parent[rb] = ra;
    };

    const byUuidEq = {};
    const byTypeEqWo = {};
    parsedRows.forEach(function(item) {
      if (item.noteUuid) {
        const k1 = item.noteUuid + '|' + item.eqCode;
        if (byUuidEq[k1] !== undefined) union(byUuidEq[k1], item.idx);
        else byUuidEq[k1] = item.idx;
      }
      if (item.cleanWo) {
        const k2 = (item.isPm ? 'PM' : 'CM') + '|' + item.eqCode + '|' + item.cleanWo;
        if (byTypeEqWo[k2] !== undefined) union(byTypeEqWo[k2], item.idx);
        else byTypeEqWo[k2] = item.idx;
      }
    });

    const groups = {};
    parsedRows.forEach(function(item) {
      const root = findRoot(item.idx);
      if (!groups[root]) groups[root] = [];
      groups[root].push(item);
    });

    const rowsToDelete = [];
    let duplicateGroupsFound = 0;
    let skippedClosedCount = 0;
    const keptSamples = [];

    Object.keys(groups).forEach(function(gk) {
      const grp = groups[gk];
      if (grp.length < 2) return;
      duplicateGroupsFound++;

      const closedRows = grp.filter(function(r) { return r.isClosedOrComplete; });
      const openRows = grp.filter(function(r) { return !r.isClosedOrComplete; });

      // นับแถวที่ปิดงานแล้วไว้รายงาน และห้ามลบเด็ดขาด
      if (closedRows.length > 1) {
        skippedClosedCount += (closedRows.length - 1);
      }

      if (closedRows.length > 0) {
        // มีแถวที่ปิดงานแล้วอย่างน้อย 1 แถว -> เก็บแถวปิดงานทั้งหมด, ลบเฉพาะแถวที่ยัง OPEN ซ้ำ
        openRows.forEach(function(r) {
          rowsToDelete.push({
            rowNum: r.rowNum,
            eqCode: r.eqCode,
            woNo: r.cleanWo,
            status: r.status,
            openDate: r.openDateStr,
            reason: 'ซ้ำกับแถวที่ปิดงานแล้ว (แถว ' + closedRows.map(function(c) { return c.rowNum; }).join(',') + ')'
          });
        });
        keptSamples.push({ eqCode: closedRows[0].eqCode, woNo: closedRows[0].cleanWo, keptRow: closedRows[0].rowNum, status: closedRows[0].status });
        return;
      }

      // ทุกแถวในกลุ่มยัง OPEN: เลือกเก็บ 1 แถวที่ตรงวันที่ใน Requests (ถ้าไม่เจอเก็บแถวบนสุด)
      let keepIdx = 0;
      for (let j = 0; j < grp.length; j++) {
        const r = grp[j];
        const expectedDate = (r.noteUuid && reqOpenDateByUuid[r.noteUuid]) || reqOpenDateByEqWo[r.eqCode + '|' + r.cleanWo] || '';
        if (expectedDate && r.openDateStr === expectedDate) {
          keepIdx = j;
          break;
        }
      }

      const keptRow = grp[keepIdx];
      keptSamples.push({ eqCode: keptRow.eqCode, woNo: keptRow.cleanWo, keptRow: keptRow.rowNum, openDate: keptRow.openDateStr, status: keptRow.status });
      for (let j = 0; j < grp.length; j++) {
        if (j === keepIdx) continue;
        const r = grp[j];
        rowsToDelete.push({
          rowNum: r.rowNum,
          eqCode: r.eqCode,
          woNo: r.cleanWo,
          status: r.status,
          openDate: r.openDateStr,
          reason: 'แถว OPEN ซ้ำ (เก็บแถว ' + keptRow.rowNum + ' วันที่ ' + (keptRow.openDateStr || '-') + ')'
        });
      }
    });

    rowsToDelete.sort(function(a, b) { return b.rowNum - a.rowNum; });

    let rowsDeletedCount = 0;
    if (!isDry && rowsToDelete.length > 0) {
      for (let d = 0; d < rowsToDelete.length; d++) {
        sheet.deleteRow(rowsToDelete[d].rowNum);
        rowsDeletedCount++;
      }
      SpreadsheetApp.flush();
    }

    return {
      success: true,
      dryRun: isDry,
      tabName: tabName,
      duplicateGroupsFound: duplicateGroupsFound,
      rowsToDelete: rowsToDelete,
      rowsDeletedCount: rowsDeletedCount,
      skippedClosedCount: skippedClosedCount,
      keptSamples: keptSamples
    };
  } catch (err) {
    Logger.log('Error in dedupeOpenWoDuplicatesInMonth_: ' + err.message);
    return { success: false, dryRun: isDry, message: 'เกิดข้อผิดพลาดในการตรวจ/ลบแถวซ้ำ: ' + err.message };
  } finally {
    if (lock) {
      try { lock.releaseLock(); } catch (le) {}
    }
  }
}

/**
 * fixManagerApprovalByWo_ - แก้ไขชื่อและรหัส Manager ผู้อนุมัติในชีต Requests ตามเลข W/O (เฉพาะ Admin)
 * อัปเดตเฉพาะคอลัมน์ ManagerName, ManagerId และ LastModified โดยไม่แตะวันที่/เวลาอนุมัติหรือช่องอื่น
 */
function fixManagerApprovalByWo_(woList, targetManagerId, dryRun) {
  const isDry = (dryRun !== false);
  const lock = isDry ? null : LockService.getScriptLock();
  if (lock) {
    try {
      lock.waitLock(15000);
    } catch (e) {
      return { success: false, dryRun: isDry, message: 'ระบบกำลังมีการแก้ไขข้อมูล กรุณาลองใหม่อีกครั้ง' };
    }
  }

  try {
    ensureDynamicUserProfilesLoaded();
    const mgrId = (targetManagerId || 'TL130056').toString().trim().toUpperCase();
    const mgrName = MANAGER_PROFILES[mgrId] || '';
    if (!mgrName) {
      return { success: false, dryRun: isDry, message: 'ไม่พบข้อมูล Manager รหัส ' + mgrId };
    }

    const rawList = Array.isArray(woList) ? woList : (woList ? woList.toString().split(/[\s,;]+/) : []);
    const cleanWos = [];
    const targetWoSet = {};
    for (let i = 0; i < rawList.length; i++) {
      const cleaned = (rawList[i] != null ? rawList[i].toString() : '').trim().replace(/\D/g, '');
      if (cleaned && !targetWoSet[cleaned]) {
        targetWoSet[cleaned] = true;
        cleanWos.push(cleaned);
      }
    }
    if (cleanWos.length === 0) {
      return { success: false, dryRun: isDry, message: 'กรุณาระบุเลข W/O อย่างน้อย 1 รายการ' };
    }

    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    if (!allData || allData.length <= 1) {
      return {
        success: true,
        dryRun: isDry,
        targetManagerId: mgrId,
        targetManagerName: mgrName,
        requestedWos: cleanWos,
        matchedCount: 0,
        updatedCount: 0,
        matches: [],
        notFoundWos: cleanWos
      };
    }

    const headers = allData[0] || [];
    const woIdx = headers.indexOf('WorkOrderNo');
    const reqIdIdx = headers.indexOf('RequestID');
    const eqIdx = headers.indexOf('EquipmentCode');
    const statusIdx = headers.indexOf('Status');
    const mgrNameIdx = headers.indexOf('ManagerName') >= 0 ? headers.indexOf('ManagerName') : 37;
    const mgrIdIdx = headers.indexOf('ManagerId') >= 0 ? headers.indexOf('ManagerId') : 38;
    const lastModIdx = headers.indexOf('LastModified') >= 0 ? headers.indexOf('LastModified') : 19;

    const timestamp = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const matches = [];
    const foundWoSet = {};
    let updatedCount = 0;

    for (let i = 1; i < allData.length; i++) {
      const row = allData[i];
      const cellWo = (woIdx >= 0 && row[woIdx] != null) ? row[woIdx].toString().trim().replace(/\D/g, '') : '';
      if (!cellWo || !targetWoSet[cellWo]) continue;

      foundWoSet[cellWo] = true;
      const rowNum = i + 1;
      const oldMgrName = (row[mgrNameIdx] != null) ? row[mgrNameIdx].toString().trim() : '';
      const oldMgrId = (row[mgrIdIdx] != null) ? row[mgrIdIdx].toString().trim() : '';

      if (!isDry) {
        setPlainTextCell(sheet, rowNum, mgrNameIdx + 1, mgrName);
        setPlainTextCell(sheet, rowNum, mgrIdIdx + 1, mgrId);
        sheet.getRange(rowNum, lastModIdx + 1).setValue(timestamp);
        updatedCount++;
      }

      matches.push({
        rowNum: rowNum,
        requestId: reqIdIdx >= 0 ? (row[reqIdIdx] || '').toString().trim() : '',
        workOrderNo: cellWo,
        equipmentCode: eqIdx >= 0 ? (row[eqIdx] || '').toString().trim() : '',
        status: statusIdx >= 0 ? (row[statusIdx] || '').toString().trim() : '',
        oldManagerName: oldMgrName,
        oldManagerId: oldMgrId,
        newManagerName: mgrName,
        newManagerId: mgrId
      });
    }

    if (!isDry && updatedCount > 0) {
      SpreadsheetApp.flush();
      clearDashboardCache();
    }

    const notFoundWos = cleanWos.filter(function(w) { return !foundWoSet[w]; });
    return {
      success: true,
      dryRun: isDry,
      targetManagerId: mgrId,
      targetManagerName: mgrName,
      requestedWos: cleanWos,
      matchedCount: matches.length,
      updatedCount: updatedCount,
      matches: matches,
      notFoundWos: notFoundWos
    };
  } catch (err) {
    Logger.log('Error in fixManagerApprovalByWo_: ' + err.message);
    return { success: false, dryRun: isDry, message: 'เกิดข้อผิดพลาดในการแก้ไขชื่อ Manager: ' + err.message };
  } finally {
    if (lock) {
      try { lock.releaseLock(); } catch (le) {}
    }
  }
}

// ============================================================
// ระบบจัดเก็บและดึงรูปภาพก่อนซ่อม CM ลง Google Drive (v200)
// ============================================================
const GSE_PHOTOS_ROOT_PROP_KEY_ = 'GSE_PHOTOS_ROOT_FOLDER_ID';
const GSE_PHOTOS_ROOT_NAME_ = 'GSE_Photos';
const CM_NON_ENGINE_PREFIXES_ = ['BC', 'TB', 'PS', 'ES', 'N2', 'LT'];
const CM_MOTORIZED_PS_CODES_ = ['TLM-PS-072', 'TLM-PS-073'];
const CM_HRKM_BROKEN_LABEL_ = 'หน้าปัดเสีย / อ่านค่าไม่ได้';
const GSE_PHOTO_ALLOWED_MIMES_ = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

function isCmNonEngineEquipment_(eqCode) {
  const code = (eqCode || '').toString().trim().toUpperCase();
  if (!code) return false;
  if (CM_MOTORIZED_PS_CODES_.indexOf(code) !== -1) return false;
  const parts = code.split('-');
  const prefix = parts.length >= 2 ? parts[1] : '';
  return CM_NON_ENGINE_PREFIXES_.indexOf(prefix) !== -1;
}

function validateAndNormalizeCmHrKm_(rawHrKm, eqCode) {
  if (isCmNonEngineEquipment_(eqCode)) {
    return { valid: true, value: 'N/A', message: '' };
  }
  const s = (rawHrKm == null ? '' : rawHrKm.toString()).trim();
  if (!s || /^N\/A$/i.test(s) || s === '-') {
    return {
      valid: false,
      value: '',
      message: 'กรุณากรอกค่า ชม./กม. (HR/KM) เป็นตัวเลข (หรือติ๊กช่องหน้าปัดชั่วโมงเสีย)'
    };
  }
  if (s === CM_HRKM_BROKEN_LABEL_) {
    return { valid: true, value: CM_HRKM_BROKEN_LABEL_, message: '' };
  }
  const normalizedNumStr = s.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(normalizedNumStr)) {
    return {
      valid: false,
      value: '',
      message: 'ช่อง ชม./กม. (HR/KM) ต้องกรอกเป็นตัวเลขที่มากกว่าหรือเท่ากับ 0 เท่านั้น (หรือติ๊กช่องหน้าปัดชั่วโมงเสีย)'
    };
  }
  const numVal = parseFloat(normalizedNumStr);
  if (isNaN(numVal) || numVal < 0) {
    return {
      valid: false,
      value: '',
      message: 'ค่า ชม./กม. (HR/KM) ต้องมากกว่าหรือเท่ากับ 0'
    };
  }
  return { valid: true, value: s, message: '' };
}

/**
 * assignJobTechnicians - มอบหมายช่างผู้รับผิดชอบปิดใบงาน CM / PM แบบ Multi-choice
 * สิทธิ์: Senior Technician, Lead Technician, Supervisor, Manager, Admin เท่านั้น
 * @param {string} uuid - UUID ของใบงาน
 * @param {Array<string>} techIdsArray - รายการรหัสช่างที่ได้รับมอบหมาย (ส่ง [] เพื่อล้างการมอบหมาย)
 * @param {string} actorEmpId - รหัสพนักงานผู้กด Assign
 */
function assignJobTechnicians(uuid, techIdsArray, actorEmpId) {
  ensureDynamicUserProfilesLoaded();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { success: false, message: 'ระบบกำลังบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง' };
  }

  try {
    const targetUuid = (uuid || '').toString().trim();
    if (!targetUuid) {
      return { success: false, message: 'ไม่พบรหัสใบงาน (UUID)' };
    }

    const empId = (actorEmpId || '').toString().trim().toUpperCase();
    const actorRole = resolveEmployeeRole_(empId);
    if (!empId || !canAssignJobsRole_(actorRole)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: เฉพาะตำแหน่งตั้งแต่ Senior Technician ขึ้นไปเท่านั้นที่สามารถ Assign งานได้' };
    }

    const rawList = Array.isArray(techIdsArray) ? techIdsArray : [];
    const cleanIds = [];
    const cleanNames = [];
    const seen = {};
    for (let i = 0; i < rawList.length; i++) {
      const tid = (rawList[i] || '').toString().trim().toUpperCase();
      if (!tid || seen[tid]) continue;
      const tRole = resolveEmployeeRole_(tid);
      if (!isTechLikeRole_(tRole)) {
        return { success: false, message: 'รหัสพนักงาน ' + tid + ' ไม่ใช่ตำแหน่งช่าง (Technician / Senior / Lead)' };
      }
      seen[tid] = true;
      cleanIds.push(tid);
      cleanNames.push(resolveAnyProfileName_(tid) || tid);
    }

    const sheet = getRequestsSheet();
    ensureRequestHeaders(sheet);
    const allData = sheet.getDataRange().getValues();
    const headers = allData[0] || [];
    let rowIndex = -1;
    for (let i = 1; i < allData.length; i++) {
      const rowUuid = (allData[i][0] != null) ? allData[i][0].toString().trim() : '';
      if (rowUuid === targetUuid) {
        rowIndex = i + 1;
        break;
      }
    }
    if (rowIndex === -1) {
      return { success: false, message: 'ไม่พบใบงานในระบบ' };
    }

    const rowStatus = (allData[rowIndex - 1][13] || '').toString().trim();
    const closedStatuses = ['เสร็จสิ้น', 'เสร็จสิ้น (Return to Service)', 'COMPLETE'];
    if (closedStatuses.includes(rowStatus)) {
      return { success: false, message: 'ไม่สามารถ Assign งานได้ เนื่องจากใบงานนี้ปิดสมบูรณ์แล้ว (' + rowStatus + ')' };
    }

    const assignedIdsCol = headers.indexOf('AssignedTechIds') + 1;
    const assignedNamesCol = headers.indexOf('AssignedTechNames') + 1;
    const assignedByCol = headers.indexOf('AssignedBy') + 1;
    const assignedAtCol = headers.indexOf('AssignedAt') + 1;

    const now = new Date();
    const assignedAtStr = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');
    const lastModStr = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
    const actorName = resolveAnyProfileName_(empId) || empId;
    const assignedByStr = cleanIds.length > 0 ? (actorName + ' (' + empId + ')') : '';
    const assignedIdsStr = cleanIds.join(',');
    const assignedNamesStr = cleanNames.join(', ');

    if (assignedIdsCol > 0) setPlainTextCell(sheet, rowIndex, assignedIdsCol, assignedIdsStr);
    if (assignedNamesCol > 0) setPlainTextCell(sheet, rowIndex, assignedNamesCol, assignedNamesStr);
    if (assignedByCol > 0) setPlainTextCell(sheet, rowIndex, assignedByCol, assignedByStr);
    if (assignedAtCol > 0) setPlainTextCell(sheet, rowIndex, assignedAtCol, cleanIds.length > 0 ? assignedAtStr : '');
    sheet.getRange(rowIndex, 20).setValue(lastModStr); // LastModified

    SpreadsheetApp.flush();
    invalidateRequestsCache();

    return {
      success: true,
      message: cleanIds.length > 0
        ? ('มอบหมายงานให้ ' + assignedNamesStr + ' เรียบร้อยแล้ว')
        : 'ล้างการมอบหมายงานเรียบร้อยแล้ว',
      assignment: {
        UUID: targetUuid,
        AssignedTechIds: assignedIdsStr,
        AssignedTechNames: assignedNamesStr,
        AssignedBy: assignedByStr,
        AssignedAt: cleanIds.length > 0 ? assignedAtStr : ''
      }
    };
  } catch (err) {
    Logger.log('Error in assignJobTechnicians: ' + err.message);
    return { success: false, message: 'เกิดข้อผิดพลาดในการ Assign งาน: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function isRegisteredSystemUser_(empId) {
  const id = (empId || '').toString().trim().toUpperCase();
  if (!id) return false;
  ensureDynamicUserProfilesLoaded();
  const deletedSet = getDeletedUserIdsSet();
  if (deletedSet && deletedSet.has(id)) return false;
  return ADMIN_IDS.includes(id) ||
         SUPERVISOR_IDS.includes(id) ||
         MANAGER_IDS.includes(id) ||
         LEAD_TECHNICIAN_IDS.includes(id) ||
         SENIOR_TECHNICIAN_IDS.includes(id) ||
         TECHNICIAN_IDS.includes(id) ||
         USER_IDS.includes(id);
}

function getOrCreateChildFolder_(parentFolder, name) {
  const it = parentFolder.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parentFolder.createFolder(name);
}

function getOrCreatePhotosRootFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = (props.getProperty(GSE_PHOTOS_ROOT_PROP_KEY_) || '').trim();
  if (savedId) {
    try {
      const f = DriveApp.getFolderById(savedId);
      if (f && !f.isTrashed()) return f;
    } catch (e) {}
  }
  const it = DriveApp.getFoldersByName(GSE_PHOTOS_ROOT_NAME_);
  while (it.hasNext()) {
    const f = it.next();
    if (!f.isTrashed()) {
      props.setProperty(GSE_PHOTOS_ROOT_PROP_KEY_, f.getId());
      return f;
    }
  }
  const created = DriveApp.createFolder(GSE_PHOTOS_ROOT_NAME_);
  props.setProperty(GSE_PHOTOS_ROOT_PROP_KEY_, created.getId());
  return created;
}

function getOrCreatePhotosMonthFolder_(dateObj) {
  const d = dateObj || new Date();
  const yearStr = Utilities.formatDate(d, 'Asia/Bangkok', 'yyyy');
  const monthStr = Utilities.formatDate(d, 'Asia/Bangkok', 'yyyy-MM');
  const rootFolder = getOrCreatePhotosRootFolder_();
  const yearFolder = getOrCreateChildFolder_(rootFolder, yearStr);
  return getOrCreateChildFolder_(yearFolder, monthStr);
}

/**
 * authorizeDrivePhotosFolder - รันฟังก์ชันนี้ 1 ครั้งใน Apps Script Editor เพื่อกด Allow สิทธิ์ Google Drive และสร้างโฟลเดอร์หลัก
 */
function authorizeDrivePhotosFolder() {
  const monthFolder = getOrCreatePhotosMonthFolder_(new Date());
  return {
    success: true,
    rootFolderId: PropertiesService.getScriptProperties().getProperty(GSE_PHOTOS_ROOT_PROP_KEY_) || '',
    monthFolderId: monthFolder.getId(),
    monthFolderName: monthFolder.getName()
  };
}

function parsePhotoMetaList_(rawVal) {
  if (!rawVal) return [];
  try {
    const parsed = (typeof rawVal === 'string') ? JSON.parse(rawVal) : rawVal;
    return Array.isArray(parsed) ? parsed.filter(function(x) { return x && x.id; }) : [];
  } catch (e) {
    return [];
  }
}

function collectPhotoIdsFromRow_(row, beforeColIdx, afterColIdx) {
  const ids = [];
  if (beforeColIdx >= 0 && row && row.length > beforeColIdx) {
    parsePhotoMetaList_(row[beforeColIdx]).forEach(function(m) {
      if (m && m.id) ids.push(m.id);
    });
  }
  if (afterColIdx >= 0 && row && row.length > afterColIdx) {
    parsePhotoMetaList_(row[afterColIdx]).forEach(function(m) {
      if (m && m.id) ids.push(m.id);
    });
  }
  return ids;
}

function trashDriveFileIdsSafe_(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  for (let i = 0; i < ids.length; i++) {
    const fid = (ids[i] || '').toString().trim();
    if (!fid) continue;
    try {
      DriveApp.getFileById(fid).setTrashed(true);
    } catch (e) {
      Logger.log('Warning trashing photo file ' + fid + ': ' + e.message);
    }
  }
}

function uploadBeforePhotosToDrive_(photoPayloads, metaCtx) {
  const list = Array.isArray(photoPayloads) ? photoPayloads : [];
  if (list.length === 0) return { success: true, metas: [], fileIds: [] };
  if (list.length > 3) {
    return { success: false, message: 'แนบรูปภาพได้สูงสุด 3 รูปต่อใบงาน' };
  }

  let folder = null;
  try {
    folder = getOrCreatePhotosMonthFolder_((metaCtx && metaCtx.dateObj) || new Date());
  } catch (driveErr) {
    const errTxt = (driveErr && driveErr.message) ? driveErr.message : String(driveErr || '');
    if (/permission|authoriz|access|DriveApp/i.test(errTxt)) {
      return {
        success: false,
        message: 'ระบบยังไม่ได้อนุญาตสิทธิ์ Google Drive — กรุณาแจ้ง Admin ให้กด Run ฟังก์ชัน authorizeDrivePhotosFolder ใน Apps Script 1 ครั้ง (' + errTxt + ')'
      };
    }
    return { success: false, message: 'ไม่สามารถเข้าถึงโฟลเดอร์ Google Drive ได้: ' + errTxt };
  }

  const createdMetas = [];
  const createdIds = [];
  const now = (metaCtx && metaCtx.dateObj) || new Date();
  const stamp = Utilities.formatDate(now, 'Asia/Bangkok', 'yyyyMMdd_HHmmss');
  const uploadedAt = Utilities.formatDate(now, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');
  const eqSafe = ((metaCtx && metaCtx.equipmentCode) || 'GSE').toString().replace(/[^A-Za-z0-9_-]/g, '');

  try {
    for (let i = 0; i < list.length; i++) {
      const p = list[i] || {};
      let rawMime = (p.mimeType || 'image/jpeg').toString().trim().toLowerCase();
      let b64 = (p.base64 || '').toString().trim();
      const dataUrlMatch = b64.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
      if (dataUrlMatch) {
        rawMime = dataUrlMatch[1].toLowerCase();
        b64 = dataUrlMatch[2];
      }
      if (GSE_PHOTO_ALLOWED_MIMES_.indexOf(rawMime) === -1) {
        trashDriveFileIdsSafe_(createdIds);
        return { success: false, message: 'อนุญาตเฉพาะไฟล์รูปภาพ JPG / PNG / WebP เท่านั้น (รูปที่ ' + (i + 1) + ')' };
      }
      if (!b64 || b64.length > 900000) {
        trashDriveFileIdsSafe_(createdIds);
        return { success: false, message: 'รูปภาพที่ ' + (i + 1) + ' มีขนาดใหญ่เกินกำหนดหลังย่อ หรือไฟล์ไม่สมบูรณ์' };
      }
      const bytes = Utilities.base64Decode(b64);
      if (!bytes || bytes.length === 0 || bytes.length > 650000) {
        trashDriveFileIdsSafe_(createdIds);
        return { success: false, message: 'ขนาดรูปภาพที่ ' + (i + 1) + ' เกิน 650 KB กรุณาเลือกรูปใหม่อีกครั้ง' };
      }
      const ext = (rawMime === 'image/png') ? 'png' : ((rawMime === 'image/webp') ? 'webp' : 'jpg');
      const finalName = eqSafe + '_BEFORE_' + stamp + '_' + (i + 1) + '.' + ext;
      const blob = Utilities.newBlob(bytes, rawMime, finalName);
      const file = folder.createFile(blob);
      const fileId = file.getId();
      const sizeKb = Math.max(1, Math.round(bytes.length / 1024));
      createdIds.push(fileId);
      createdMetas.push({
        id: fileId,
        name: finalName,
        sizeKb: sizeKb,
        uploadedBy: (metaCtx && metaCtx.uploadedBy) || '',
        uploadedById: (metaCtx && metaCtx.uploadedById) || '',
        uploadedAt: uploadedAt
      });
    }
    return { success: true, metas: createdMetas, fileIds: createdIds };
  } catch (err) {
    trashDriveFileIdsSafe_(createdIds);
    return { success: false, message: 'บันทึกรูปภาพลง Google Drive ไม่สำเร็จ: ' + err.message };
  }
}

function getRequestPhotos(uuid, requesterEmpId) {
  try {
    if (!isRegisteredSystemUser_(requesterEmpId)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: กรุณาเข้าสู่ระบบด้วยรหัสพนักงานที่ลงทะเบียนก่อนดูรูปภาพ' };
    }
    const targetId = (uuid || '').toString().trim();
    if (!targetId) {
      return { success: false, message: 'ไม่พบรหัสใบแจ้งซ่อม' };
    }
    const sheet = getRequestsSheet();
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return { success: false, message: 'ไม่พบข้อมูลใบแจ้งซ่อม' };
    }
    const headers = data[0] || [];
    const beforeIdx = headers.indexOf('BeforePhotoIds');
    const afterIdx = headers.indexOf('AfterPhotoIds');

    let matchedRow = null;
    for (let i = 1; i < data.length; i++) {
      const rUuid = (data[i][0] != null) ? data[i][0].toString().trim() : '';
      const rReqId = (data[i][1] != null) ? data[i][1].toString().trim() : '';
      if ((rUuid && rUuid === targetId) || (rReqId && rReqId === targetId)) {
        matchedRow = data[i];
        break;
      }
    }
    if (!matchedRow) {
      return { success: false, message: 'ไม่พบใบแจ้งซ่อมในระบบ' };
    }

    const loadListFromMetas = function(metas) {
      const out = [];
      for (let i = 0; i < metas.length; i++) {
        const m = metas[i];
        try {
          const f = DriveApp.getFileById(m.id);
          if (f && !f.isTrashed()) {
            const blob = f.getBlob();
            const mime = blob.getContentType() || 'image/jpeg';
            const b64 = Utilities.base64Encode(blob.getBytes());
            out.push({
              id: m.id,
              name: m.name || f.getName(),
              sizeKb: m.sizeKb || Math.max(1, Math.round(blob.getBytes().length / 1024)),
              uploadedBy: m.uploadedBy || '',
              uploadedAt: m.uploadedAt || '',
              dataUrl: 'data:' + mime + ';base64,' + b64
            });
          } else {
            out.push({
              id: m.id,
              name: m.name || 'missing',
              missing: true,
              uploadedBy: m.uploadedBy || '',
              uploadedAt: m.uploadedAt || ''
            });
          }
        } catch (fe) {
          out.push({
            id: m.id,
            name: m.name || 'unavailable',
            missing: true,
            error: fe.message,
            uploadedBy: m.uploadedBy || '',
            uploadedAt: m.uploadedAt || ''
          });
        }
      }
      return out;
    };

    const beforeMetas = (beforeIdx !== -1) ? parsePhotoMetaList_(matchedRow[beforeIdx]) : [];
    const afterMetas = (afterIdx !== -1) ? parsePhotoMetaList_(matchedRow[afterIdx]) : [];
    return {
      success: true,
      beforePhotos: loadListFromMetas(beforeMetas),
      afterPhotos: loadListFromMetas(afterMetas)
    };
  } catch (err) {
    Logger.log('Error in getRequestPhotos: ' + err.message);
    return { success: false, message: 'โหลดรูปภาพไม่สำเร็จ: ' + err.message };
  }
}

/**
 * uploadPmTemplatePdfToDrive - อัปโหลดไฟล์ PDF ต้นฉบับของแม่แบบ Form PM เก็บลง Google Drive (เฉพาะ Admin)
 */
function uploadPmTemplatePdfToDrive(fileName, base64Data, adminEmpId) {
  try {
    const empId = (adminEmpId || '').toString().trim().toUpperCase();
    ensureDynamicUserProfilesLoaded();
    if (!empId || !ADMIN_IDS.includes(empId)) {
      return { success: false, message: 'ปฏิเสธสิทธิ์: เฉพาะ User Admin เท่านั้นที่มีสิทธิ์อัปโหลดไฟล์แม่แบบ PDF' };
    }
    let b64 = (base64Data || '').toString().trim();
    const prefixMatch = b64.match(/^data:[^;]+;base64,(.+)$/i);
    if (prefixMatch) {
      b64 = prefixMatch[1];
    }
    if (!b64 || b64.length > 7 * 1024 * 1024) {
      return { success: false, message: 'ไฟล์ PDF มีขนาดใหญ่เกิน 5 MB หรือข้อมูลไม่สมบูรณ์' };
    }
    const bytes = Utilities.base64Decode(b64);
    if (!bytes || bytes.length < 100 || bytes.length > 5 * 1024 * 1024) {
      return { success: false, message: 'ขนาดไฟล์ PDF ต้องอยู่ระหว่าง 100 B ถึง 5 MB' };
    }
    if ((bytes[0] & 0xFF) !== 0x25 || (bytes[1] & 0xFF) !== 0x50 || (bytes[2] & 0xFF) !== 0x44 || (bytes[3] & 0xFF) !== 0x46) {
      return { success: false, message: 'ไฟล์ที่เลือกไม่ใช่รูปแบบ PDF ที่ถูกต้อง' };
    }
    let safeName = (fileName || 'PM_TEMPLATE.pdf').toString().trim().replace(/[\\/:*?"<>|]/g, '_');
    if (!/\.pdf$/i.test(safeName)) safeName += '.pdf';

    const rootFolder = getOrCreatePhotosRootFolder_();
    const pdfFolder = getOrCreateChildFolder_(rootFolder, 'PM_Template_PDFs');
    const blob = Utilities.newBlob(bytes, 'application/pdf', safeName);
    const createdFile = pdfFolder.createFile(blob);
    return {
      success: true,
      fileId: createdFile.getId(),
      fileName: createdFile.getName()
    };
  } catch (err) {
    const errTxt = (err && err.message) ? err.message : String(err || '');
    Logger.log('Error in uploadPmTemplatePdfToDrive: ' + errTxt);
    return { success: false, message: 'อัปโหลดไฟล์ PDF ลง Google Drive ไม่สำเร็จ: ' + errTxt };
  }
}
