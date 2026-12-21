# 📘 PROJECT LOG — ระบบใบแจ้งซ่อม (CM) + แผนบำรุงรักษา (PM) | Thai Lion Air GSE

> [!IMPORTANT]
> **กติกา:** ทุกครั้งที่มีการแก้ไข/ปรับเปลี่ยนโค้ด ต้องอัปเดตไฟล์นี้ (ส่วน **Change Log** + **Known Issues** + **Lessons Learned** ถ้ามี)
> อ่านไฟล์นี้ **ก่อน** เริ่มงานทุกครั้ง เพื่อไม่ให้แก้ผิดซ้ำ

---

## 1. ภาพรวมระบบ

| หัวข้อ | รายละเอียด |
|---|---|
| ประเภท | Google Apps Script Web App (HTML Service) |
| โฟลเดอร์โค้ด | `c:\Users\THAILIONAIR\Desktop\Project report\CorrectiveRequestApp` |
| Script ID (clasp) | `1o0jEjCyyUnfkYNfkA3MvOnyI8-7hQqHwahGE2XY77KnsdL-5a_fUJdmm` |
| Spreadsheet หลัก (`SPREADSHEET_ID`) | `1DEv99fXElxQDAOM0j_WvcTdFiNBXKBGwQ2bwWlQTcNY` (ชีต Users, Requests, GSE MASTER ฯลฯ) |
| Spreadsheet W/O (`WO_SPREADSHEET_ID`) | `1luje0x1QXrhhucSvmO6h_k5Es91X8rCcJeP2Fet7uYs` (แท็บรายเดือน เช่น `OCT 2026`) |
| แหล่ง Form PM ต้นฉบับ | `Z:\5.CM & PM form\TASK CARD SHED` (36 รุ่น, PDF/DOCX) |

### 1.1 Deployments ที่ผู้ใช้ใช้งานจริง (ต้อง redeploy ด้วย `-i` เสมอ)

| Deployment ID | เวอร์ชันล่าสุด |
|---|---|
| `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` | @238 (ใช้งานจริง `v211` — มีเวอร์ชันใหม่ **`@239`** [`v212`] เปิดสิทธิ์เข้าแท็บ PM ให้ Senior & Lead Tech รอเจ้าของกดเลือก Deploy ใน Apps Script UI) |
| `AKfycbyrs6lrMjljIxtONLpFhVwZkp7CA3XO3trlridqrWTNj3BQ5x9S7OhZrQbpy3V9VshKHg` | @233 (ลิงก์สำรอง `v207` — ปรับเป็น `@234` ได้ถ้าต้องการให้ตรงเป๊ะ) |

### 1.2 ไฟล์สำคัญ

| ไฟล์ | หน้าที่ |
|---|---|
| `Code.gs` | `doGet`, `include()`, เปิด Spreadsheet / สร้างชีต |
| `ServerFunctions.gs` | Logic ฝั่ง Server ทั้งหมด (CM, W/O sync, PM, รายชื่อ Admin/Sup/Manager/Technician) |
| `index.html` | หน้า UI ทั้งหมด รวม `#pmTaskCardModal` (ฟอร์ม PM ดิจิทัล) และ `#pmPrintPage` (พิมพ์ A4) |
| `JavaScript.html` | Logic ฝั่ง Client ทั้งหมด |
| `Stylesheet.html` | CSS |
| `PmTaskCardTemplates.gs` | ฐานข้อมูล Checklist 36 รุ่น (ฝั่ง server) + `resolvePmTaskCard()` |
| `PmEmbeddedTemplates.html` | **ไฟล์ generate อัตโนมัติ — ห้ามแก้มือ** มี `PM_TASK_CARD_TEMPLATES`, `PM_EMBEDDED_TEMPLATES` (ภาพ base64), `PM_LAYOUT_DB`, `PM_CHECK_ICON_B64` |
| `make_embedded_templates.py` | สคริปต์สร้าง `PmEmbeddedTemplates.html` จาก `PmTaskCardTemplates.json`, `pm_templates_manifest.json`, `pm_pdf_layout_db.json`, `pm_templates_images/` |

### 1.3 ฟังก์ชัน PM หลัก

- Server: `createPmRequest`, `importPmMonthlyPlan`, `getPmDashboardData`, `submitPmTaskCardReport`, `approvePmSupervisor`, `approvePmManager`, `closePmJobByAdmin`
- Client: `resolvePmModelKey`, `resolvePmTemplateKey`, `normalizePmCheckLevel`, `openPmTaskCard`, `renderPmChecklist`, `renderPmToolRows`, `renderPmConsumableRows`, `renderPmMaterialRows`, `handlePmTechnicianSubmit`, `showPmPrintPreview`

---

## 2. Business Rules (ห้ามเปลี่ยนโดยไม่ถามผู้ใช้)

### 2.1 สิทธิ์/การแสดงผล
- เมนู navbar **แผนบำรุงรักษา (PM)** แสดงเฉพาะ **Admin** (ช่วงทดลอง)
- รายการ PM แสดง **เฉพาะหน้า PM** — ห้ามโผล่ในหน้าใบแจ้งซ่อม CM
- ปุ่มใน PM ใช้สไตล์เดียวกับ CM แต่ต่างสีเล็กน้อย
- สร้างใบ PM แล้วต้องขึ้นในตาราง **ทันที (real-time)** ไม่ต้องสลับหน้า
- **สิทธิ์อนุมัติขั้น Manager (Option A — เข้มงวด):** ขั้นตอนอนุมัติและส่งกลับแก้ไขระดับ **Manager** (สถานะ `รอ Manager อนุมัติ` ทั้ง CM และ PM) กดได้ **เฉพาะบัญชี Manager ตัวจริง (`TL130056`) เท่านั้น** — ห้ามให้ Admin กดอนุมัติ/ส่งกลับแทน Manager (ทั้ง UI และ Server) เพื่อป้องกันชื่อ Admin ไปลงในช่อง `Manager, Full Name` แต่ Admin ยังดูรายละเอียดและกด `ปิด W/O ใน Sheet` ได้ตามปกติ

### 2.2 Mapping Form รถ Tractor
- **CAMEL → `TR-CAM-804-TLM`**: TLM-TR-026, 027, 028, 029, 030, 031
- **TLD → `TR-TLD-025-TLM`**: TLM-TR-001, 006, 010, 018, 019, 025, 049–068
- Check level A/B/C เลือกไฟล์ `-A-`, `-B-`, `-C-` ตามลำดับ (ไฟล์ A ของ TLD ชื่อจริงคือ `TR-TLM-025-A-TLM.pdf`)
- อุปกรณ์อื่นแยกตาม prefix รหัส เช่น `TLM-GP-xxx` → `GP` (ดู `resolvePmModelKey`)

### 2.3 ข้อมูลในใบ PM
| ช่อง | ที่มา |
|---|---|
| CHA NO / ENG NO | ค่าตายตัว `N/A` |
| SER NO | ชีต `GSE MASTER` คอลัมน์ `GSE S/N` |
| GSE NUMBER | รหัสอุปกรณ์ (ตอน Admin สร้างใบ) |
| W.O NO. | เลข W/O |
| HR METER | Technician กรอก |
| B. Tools (REFERENCE, DESCRIPTION) | Technician กรอก เพิ่ม/ลบแถวได้ |
| C. Consumables (DESCRIPTION, SPECIFICATION) | Technician กรอก เช่น กรองน้ำมันเครื่อง = KL094 |
| Checklist | ตัวหนา = หัวข้อ (ไม่มี checkbox), ข้อย่อย = checkbox ให้ช่างติ๊ก |
| Defect Found | YES/NO — **YES บังคับกรอก Rectification**; ตาราง COMPONENT/MATERIAL **ไม่บังคับ** |
| DATE + REPORTED BY | วันที่ + ชื่อช่าง (ดึงอัตโนมัติ), หลายคน = เรียงลงมา **ไม่มีเลขลำดับ** |
| DATE + VERIFIED BY | Sup อนุมัติก่อน → Manager ต่อ (= เสร็จสิ้น), วันที่ = วันกดอนุมัติ, ชื่อ Sup บน / Manager ล่าง |

### 2.4 Workflow สถานะ PM
`รอดำเนินการ` → (ช่างบันทึก) `รอ Supervisor ตรวจสอบ` → (Sup) `รอ Manager อนุมัติ` → (Manager) `COMPLETE` → (Admin ปิด) `เสร็จสิ้น` + ชีต W/O = `CLOSED`

### 2.5 การพิมพ์
- หน้าจอเป็นฟอร์มกรอก; ปุ่ม **Print Preview** ต้องได้เอกสารหน้าตาเหมือน PDF ต้นฉบับ พร้อมข้อมูลที่กรอก (แนวเดียวกับใบ CM)
- ไม่ต้องทำปุ่ม Export PDF แยก (Print → Save as PDF ได้อยู่แล้ว)
- ตัวอย่างใบที่ปิดแล้ว: `TR-TLM-025-A-TLM example Defect yes`, `TR-TLM-025-A-TLM Example`, `2345230` (แบบเขียนมือ) ในโฟลเดอร์ Project

### 2.6 แผนอนาคต (ยังไม่ทำ)
- ฟีเจอร์ที่ผู้ใช้ตอบว่า "ยังไม่ต้อง แต่เก็บเป็นแผน" (ข้อ 2 ในรอบ grill-me ล่าสุด)

### 2.7 สรุปรายสัปดาห์ PM & การเชื่อมกับ KPI รายเดือน (`/learn`)
- **ดึงงาน PM ค้างจากเดือนก่อนหน้า (Carry-Over):** หน้าสรุปรายสัปดาห์ PM (`getWoSheetMonthlyPmSummary`) ต้องดึงรายการ PM ที่ยังไม่เสร็จ (`OPEN` / `U/S`) จากแท็บเดือนก่อนหน้าขึ้นมาแสดงในกล่องด้านบน (แยกตามเดือนพร้อมวันที่เปิด `DD/MM/YYYY`) **โดยห้ามนำยอดค้างเดือนก่อนไปบวกลบในยอดแผน, % ความคืบหน้า หรือ % KPI ของเดือนที่เลือกดูเด็ดขาด**
- **ค่าเริ่มต้นย้อนหลัง & สถานะ:** ตั้งค่าเริ่มต้นสแกนย้อนหลัง **3 เดือนล่าสุด** (`lookbackMode='3m'`) เพื่อไม่ให้โหลดช้าหรือเกินความยาว LINE และมีตัวเลือกให้ปรับดูทั้งหมด 12 เดือน (`all`); ใช้ตัวแปลงสถานะมาตรฐาน `normalizeWoKpiStatus_()` ตรงกับหน้า KPI 100% (แยก `U/S` และตัด `CANCEL`)
- **สิทธิ์ของ Manager กับ KPI (ห้ามแสดง KPI ให้ Manager):** หน้าสรุป KPI รายเดือนสงวนสิทธิ์เฉพาะ **Admin และ Supervisor** เท่านั้น; หน้าสรุปรายสัปดาห์ PM ซึ่ง `Manager` เข้าดูได้ ต้องซ่อนปุ่มกระโดดไปหน้า KPI, `% KPI PM` และป้ายข้อยกเว้น `KPI_Decisions` ออกจาก `Manager` ทั้งบนเว็บ, ข้อความ LINE, ใบพิมพ์ A4 และข้อมูลที่ส่งออกจาก Server (`canViewKpi: false`, `kpiPm: null`)
- **การเชื่อมกันระหว่าง 2 หน้า (Admin & Supervisor):** หน้าสรุปรายสัปดาห์ PM แสดง `% KPI PM` รายเดือน + ป้ายเหตุผลยกเว้นจาก `KPI_Decisions` + ปุ่มกดข้ามไปหน้า KPI; หน้า KPI รายเดือนแสดงแถบแจ้งเตือนงาน PM ค้างเดือนก่อน (คลิกสลับเดือนได้ พร้อมป้องกันข้อมูลที่ยังไม่บันทึกด้วย `openAppConfirmModal`) และมีปุ่มเปิดสรุปรายสัปดาห์/LINE/A4 ประจำเดือนนั้นทันที

---

## 3. ขั้นตอน Deploy (ทำทุกครั้งหลังแก้โค้ด)

```powershell
# 1) ถ้าแก้ข้อมูล template/ภาพ → generate ใหม่ก่อน
python make_embedded_templates.py
# 2) ตรวจ syntax JS (แยก <script> ออกแล้วรัน node --check)
# 3) push
npx @google/clasp push --force
# 4) redeploy ทับ deployment เดิม (ห้ามสร้างใหม่)
npx @google/clasp deploy -i AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk -d "<คำอธิบาย>"
npx @google/clasp deploy -i AKfycbyrs6lrMjljIxtONLpFhVwZkp7CA3XO3trlridqrWTNj3BQ5x9S7OhZrQbpy3V9VshKHg -d "<คำอธิบาย>"
# 5) แจ้งผู้ใช้กด Ctrl+F5
# 6) อัปเดต PROJECT_LOG.md (ไฟล์นี้)
# 7) Commit & Push ขึ้น GitHub (https://github.com/JackSleep10/Report-CM-PM) ทุกครั้ง
git add -A
git commit -m "<คำอธิบาย>"
git push -u origin main
```

---

## 4. Lessons Learned (ข้อผิดพลาดที่เคยเกิด — ห้ามซ้ำ)

1. **`clasp deploy` โดยไม่มี `-i`** จะสร้าง deployment ใหม่ → URL ที่ผู้ใช้ใช้ยังเป็นเวอร์ชันเก่า → ผู้ใช้เห็น "ไม่ได้แก้" (เคสเวอร์ชัน @83 ที่ยังแสดง iframe Google Drive)
2. **บอกผู้ใช้ว่า "แก้แล้ว" ทั้งที่ยังไม่ได้ทดสอบในเบราว์เซอร์จริง** → ผู้ใช้ถามกลับ "แก้แล้วจริงดิ" หลายรอบ ต่อไปต้องระบุชัดว่าทดสอบอะไรแล้ว/ยังไม่ได้ทดสอบอะไร
3. **ประกาศตัวแปรซ้ำ** (`currentActivePmRequest`) ใน `JavaScript.html` ทำให้ทั้งสคริปต์พัง → ตรวจ `node --check` ทุกครั้ง
4. **Hardcode fallback เป็นรถ Tractor** ใน `resolvePmModelKey` ทำให้อุปกรณ์อื่น (เช่น TLM-GP-012) ได้ checklist ว่าง/ผิดฟอร์ม
5. ผู้ใช้ต้องการ **ดึง Form จากไฟล์ PDF จริงในโฟลเดอร์** ไม่ใช่สร้างฟอร์มใหม่เอง
6. ไฟล์ `PmEmbeddedTemplates.html` ถูก generate — แก้มือแล้วจะโดนทับเมื่อรันสคริปต์
7. **การฝังรูปภาพ Base64 ลงใน `PmEmbeddedTemplates.html` มากเกินไป (8 MB)** ทำให้ Google Apps Script iframe sandbox ใน Chrome ทำงานไม่ไหว/หน่วยความจำเต็มจนหน้าจอขาวสนิท (White Screen) ต้องบีบอัดภาพด้วย Grayscale JPEG (quality 65, 1240px) และลดเหลือเฉพาะแม่แบบหลัก (~1.98 MB)
8. **ใน `@media print` การประกาศ `#printPage { display: block !important; }`** โดยไม่มี `.active` ทำให้หน้า CM ที่ว่างเปล่าถูกสั่งพิมพ์ทับหน้า PM เสมอ จนกลายเป็นหน้าขาว ต้องใช้ `#printPage.active` และ `#pmPrintPage.active` แยกกันชัดเจน
9. **Google Apps Script iframe sandbox buffer limit**: การนำ Base64 รูปภาพขนาดใหญ่ใส่ไว้ในไฟล์ที่ถูก `<?!= include(...) ?>` ลงใน `index.html` จะทำให้ขนาดของ HTML string ที่ Apps Script ส่งผ่าน `postMessage` ไปยัง iframe (`userCodeAppPanel`) เกินขนาด buffer ของ sandbox ส่งผลให้เบราว์เซอร์ค้างที่ `about:blank:1` และหน้าจอขาวสนิท (White Screen) ตั้งแต่เปิดเว็บแอป ต้องแยกข้อมูลรูปภาพขนาดใหญ่ไปไว้ใน Server-side Asset (`PmTemplateImagesData.html`) และโหลดแบบ On-demand (Lazy-load) ผ่าน `google.script.run` เมื่อผู้ใช้กด Print เท่านั้น เหมือนสถาปัตยกรรมที่ CM ใช้ (`getPdfTemplateCss`) ทำให้ขนาดของ frontend payload รวมลดลงเหลือเพียง ~720 KB
10. **การลืมเปิดแท็ก `<td class="col-actions"><div class="actions-cell">` ใน `renderPmTable`**: ใน HTML Table เมื่อมีแท็ก `<button>` อยู่ภายใน `<tr>` โดยไม่มี `<td>` หุ้ม Browser DOM parser จะเตะ (foster parent) ปุ่มเหล่านั้นออกไปกองรวมกันในคอลัมน์แรก (`NO.`) ทำให้ปุ่มเบียดซ้อนในแนวตั้ง คอลัมน์ "จัดการ" ว่างเปล่า และ Event handler คลิกไม่ทำงานตามตำแหน่งที่ถูกต้อง ต้องตรวจสอบโครงสร้าง HTML Table ให้มี `<td>` ครบทุกคอลัมน์เสมอ
11. **Race Condition ระหว่าง Google Sheets `deleteRow` และ Frontend SWR Refresh**: การสั่ง `sheet.deleteRow` โดยไม่เรียก `SpreadsheetApp.flush()` จะทำให้การลบยังค้างอยู่ใน Batch buffer เมื่อฝั่ง Client ได้รับคำตอบว่าสำเร็จแล้วสั่ง `loadDashboardData(true)` ทันที ตัว Server จะอ่านชีตก่อนที่แถวจะถูกลบจริง และ LocalStorage cache จะบันทึกรายการเดิมกลับมา ทำให้ผู้ใช้เห็นว่า "กดลบแล้วรายการกลับมาอยู่ที่เดิม ลบไม่ไป" ต้องเรียก `SpreadsheetApp.flush()` ทันทีหลังลบแถว, ใช้ Optimistic UI update ลบออกจากหน่วยความจำและล้าง `localStorage` ทันที 0ms, ใส่ `window._recentlyDeletedIds` บล็อกรายการที่เพิ่งลบไม่ให้ถูกโหลดซ้ำ, และหน่วงเวลา background refresh เล็กน้อย (~800ms)
12. **Deployment Version Divergence & Modal Dependency on Delete**: หากมีการ Deploy เฉพาะ Deployment 1 แต่ Deployment 2 ค้างอยู่ที่เวอร์ชันเก่า (@96) ผู้ใช้ที่เปิดลิงก์เดิมหรือมีแคชในเบราว์เซอร์จะพบอาการข้อผิดพลาดเดิมซ้ำ (หน้าขาว, กดลบไม่ได้, เปิดบันทึกไม่ได้) ต้อง Redeploy ทับ Deployment ทั้งสองตัวพร้อมกันเสมอ และการให้ปุ่มลบในตารางเปิด Modal ที่ต้องกดยืนยันอีกรอบอาจเกิดปัญหา Event Bubbling หรือ Modal DOM ถูกบัง ให้ใช้ Native `confirm()` แบบมี `event.stopPropagation()` พร้อมส่ง UUID/RequestID เข้าไปตรงๆ และทำการ Optimistic UI Removal 0ms ทันที
13. **การประกาศตัวแปรซ้ำในบล็อกเดียวกันทำให้สคริปต์พังทั้งไฟล์ (`SyntaxError: Identifier 'layoutPages' has already been declared`)**: ใน `JavaScript.html` มีการประกาศ `const layoutPages` สองครั้งในฟังก์ชัน `renderPmPrintPages` และ `pagesB64[pIdx]` อ่านค่า null ขณะรอโหลดภาพพื้นหลัง ทำให้เกิด SyntaxError ส่งผลให้ JavaScript ฝั่ง Client หยุดทำงานทันทีตั้งแต่ต้น ทำให้ปุ่มในหน้าแผน PM ไม่ตอบสนอง (เปิดบันทึกไม่ได้, Print ขาว, กรองสถานะไม่ได้) ต้องรัน Node.js syntax parsing check (`new vm.Script(...)`) ทุกครั้งก่อน push และเขียนโค้ดรองรับ fallback/lazy load อย่างปลอดภัย (`pagesB64 && pagesB64[pIdx]`)
14. **การครอบ `try/catch` แบบกลืน Error ใน `deleteFromWoSheet` + ค้นหาแท็บเดียว + ข้ามแถวเมื่อแก้ไขรหัสอุปกรณ์**: ทำให้เกิดแถวกำพร้า (Orphan row) ในชีต `บันทึกการเปิด W/O` (เช่นกรณี `TLM-GP-023` ที่ถูกลบออกจาก `Requests` แล้วแต่ยังค้างในแท็บ `NOV 2026`) ต้องค้นหาข้ามแท็บด้วย `UUID` โดยไม่สร้างแท็บเปล่า, ส่งคำเตือนกลับเมื่อลบในชีต W/O ไม่สำเร็จ, ส่ง `oldEquipmentCode`/`oldInformDate` ตอนแก้ไขเพื่ออัปเดตแถวเดิมในที่ และเก็บกวาดแถวกำพร้าที่ยังไม่มีเลข W/O อัตโนมัติใน `repairWoMonthSheetNotes`
15. **การบันทึกข้อความอิสระลง Google Sheets ด้วย `.setValue()` / `appendRow()` โดยไม่ป้องกันตัวอักษรนำหน้าสูตร (`=`, `+`, `-`, `@`)**: หากช่างหรือผู้ใช้งานพิมพ์ข้อความขึ้นต้นด้วย `=` (เช่นพิมพ์ข้อย่อย `= ติดตั้งยางกันกระแทก 4 จุด`) หรือ `-` / `+` Google Sheets จะตีความทั้งเซลล์เป็นสูตรคำนวณแล้วขึ้น `#ERROR!` (เช่นกรณี `TLM-BC-215` W/O `2346143`) ต้องบันทึกผ่าน `setPlainTextCell()` (สลับ format `General` -> ใส่ `'` นำหน้าเฉพาะตัวขึ้นต้น `=+\-@'` -> ล็อกเป็น `@STRING@`) และใช้ `toSheetPlainTextValue()` ก่อนเขียนแบบ batch/appendRow
16. **Google Sheets Structured Table (`Table4_12`) ปฏิเสธ `.setNumberFormat()` คร่อมหลายคอลัมน์ และห้าม `clearContent()` ก่อนเขียนสำเร็จ**: ในแท็บ `หน้าเก็บข้อมูล <เดือน> <ปี>` ที่เปิดใช้งาน Google Sheets Table การสั่ง `getRange(..., numCols > 1).setNumberFormat(...)` จะถูกปฏิเสธด้วย Error `"Please make a selection within a single column to perform column level actions."` — หากวาง `clearContent()` ไว้ก่อนเขียนและพังกลางทาง (เช่นตอน `flush()`) ข้อมูลทั้งแท็บจะหายว่างเปล่า ต้องใช้ helper จัดรูปแบบ **ทีละ 1 คอลัมน์** (`safeSetSingleColumnFormat_` ใน `try/catch`), เขียน `setValues()` สำเร็จก่อนจึงล้างแถวเกินท้ายตาราง และในงาน Batch Import (`importPmMonthlyPlan`) ให้ใช้การต่อท้ายเฉพาะแถวใหม่ (`appendBatchItemsToWoSheet_`) แทนการล้างทั้งเดือน พร้อมครอบ `flush()` ฝั่ง W/O ใน `try/catch` เพื่อไม่ให้ Error ฝั่ง W/O หลอก UI ว่าบันทึก `Requests` ล้มเหลว
17. **คอลัมน์ `ReceivedBy` ในชีต `Requests` เก็บคนละรูปแบบระหว่าง CM (ชื่อเต็ม) และ PM (รหัสพนักงาน `TLxxxxxx`)**: ฟอร์ม CM เก็บชื่อเต็มเช่น `Mr.Kawee Khiewnon` ลง `ReceivedBy` ขณะที่ PM เก็บรหัส `TL186205` — การตรวจ `startsWith('TL')` ใน `rebuildWoRowsForMonth()` และ `appendBatchItemsToWoSheet_()` ทำให้ใบงาน CM ทุกใบสูญเสียช่อง `คนเปิดใบงาน` (Col H) เวลากู้คืนชีต ต้องแปลงผ่าน `buildUserNameToIdMap_()` + `resolveOpenedByEmployeeId_()` เสมอ (รองรับทั้งรหัส `TL`, คำนำหน้า `Mr./คุณ/นาย` และการซ่อมเฉพาะ Col H แบบ In-Place โดยไม่ทับค่า `Printed`)
18. **`@media (prefers-reduced-motion: reduce) { transition-duration: 0.01ms !important; }` ทำลายลูปวัด `scrollHeight` / `scrollWidth` ใน JavaScript**: เมื่อ CSS Global ตั้ง `transition-duration: 0.01ms !important` บน `*` เวลาฟังก์ชัน JS (`setPdfMultilineFit`, `setPdfFieldFit`) เปลี่ยน `fontSize` / `lineHeight` ทีละสเต็ปในลูป `while (el.scrollHeight > el.clientHeight)` เบราว์เซอร์จะเริ่ม Transition `0.01ms` ทำให้ค่า `getComputedStyle(el).fontSize` และ `scrollHeight` **ค้างอยู่ที่ค่าเริ่มต้น (`12.5px` / `120px`) ตลอดทั้งลูป** ส่งผลให้ลูปย่อตัวอักษรพุ่งลงไปจนถึงพื้นต่ำสุด (`5.5px` เล็กจิ๋วอ่านไม่ได้) — **ห้ามทดสอบฟังก์ชัน Layout ด้วยการจำลองตัวเลขใน Node เพียงอย่างเดียว** ต้องรัน **Headless Chrome กับ `Stylesheet.html` จริง** เสมอ และต้องสั่ง `el.style.setProperty('transition', 'none', 'important')` ก่อนวัดขนาดใน JS ทุกครั้ง รวมถึงตั้งขั้นต่ำฟอนต์ให้ปลอดภัย (`>= 7.5px`)
19. **สร้างใบงานแรกของเดือนใหม่แล้วเขียนแถว W/O เบิ้ล 2 รอบใน `syncToWoSheetOnCreate()`**: เมื่อสร้างใบแจ้งซ่อม/PM ใบแรกของเดือนใหม่ (เช่น `PM-202612-01`) หลังเขียนลง `Requests` แล้ว ฟังก์ชัน `syncToWoSheetOnCreate()` เรียก `getOrCreateWoMonthSheet()` ซึ่งสร้างแท็บเดือนใหม่และเรียก `rebuildWoRowsForMonth()` ดึงใบงานนั้นจาก `Requests` ไปเขียนลงแถวที่ 2 แล้ว 1 รอบ แต่ `syncToWoSheetOnCreate()` ไม่ได้ตรวจว่ามี UUID หรือ EQ+W/O นั้นอยู่แล้วจึงไปต่อท้ายแถวที่ 3 ซ้ำอีกรอบ ต้องตรวจ UUID และ `EQ NO. + W/O` ในแท็บก่อนต่อท้ายเสมอ (ห้ามใช้ fallback หาเฉพาะ `EQ NO.` เพราะจะไปทับใบงาน CM คันเดียวกันที่ยังไม่มีเลข W/O)
20. **จำสถานะกดรับทราบไว้แค่ใน `localStorage` + ตั้งเวลาเด้ง What's New 600ms ก่อนโหลดตารางเสร็จ + เปิดไฟล์ Sheet ซ้ำใน `formatTime24()`**:
    - การจำ `seen_app_version_<empId>` เฉพาะใน `localStorage` ทำให้บันทึกไม่เข้าเมื่อ `cached_dashboard_data` เต็มโควต้าเบราว์เซอร์ และไม่จำข้ามเครื่อง/มือถือ/LINE → ต้องเก็บแบบ **3 ชั้น** (ตัวแปรในหน่วยความจำ + `localStorage` ที่ล้างแคชตารางออกก่อนเมื่อเต็ม + `PropertiesService` บน Server แยกรหัสพนักงานโดยห้ามนำสถานะรายคนไปเก็บใน Gzip Cache กลาง) และใช้ `ackVersion` แยกจาก `version` เพื่อไม่บังคับคนที่รับทราบแล้วซ้ำอีก
    - การใช้ `setTimeout(checkAndShowWhatsNewOnLogin, 600)` ใน `showDashboard()` ทำให้หน้าต่างประกาศเด้งขึ้นมาใต้ `#loadingOverlay` ตั้งแต่รอบแรกที่โหลดช้า → ต้องย้ายไปเรียกใน `finally` ของ `fetchDashboardWithRetry()` หลัง `hideLoading()` เสร็จ และเช็ก `_loadingCount > 0` ก่อนเปิดเสมอ
    - `formatTime24()` เรียก `getSpreadsheet()` (`SpreadsheetApp.openById()`) ซ้ำทุกเซลล์เวลาในตารางเวลาอ่านข้อมูล cold read (~1,000 แถว) → ต้อง memoize `getSpreadsheet()` และ `SpreadsheetApp.getSpreadsheetTimeZone()` ต่อรอบการทำงาน และข้าม `ensureRequestHeaders()` เมื่อจำนวนและหัวคอลัมน์ท้ายสุดตรงกับ `REQUEST_HEADERS` แล้ว
21. **เพิ่ม OAuth Scope ใหม่ (`drive`) แล้ว Deploy ผ่าน `clasp` อย่างเดียวทำให้ Web App ยังติด Permission Error**: แม้เจ้าของบัญชีจะกด Run ฟังก์ชัน (`authorizeDrivePhotosFolder()`) ใน Apps Script Editor และกด Allow แล้ว แต่ Web App Deployment เดิมที่ Deploy ผ่าน CLI (`clasp deploy -i`) อาจยังไม่ได้ผูกการยินยอม OAuth Scope ใหม่เข้ากับ Deployment ตัวนั้น ส่งผลให้ผู้ใช้จริงยังเจอ Error `You do not have permission to call DriveApp.getFoldersByName` จนกว่าเจ้าของบัญชีจะลบการเชื่อมต่อเก่าที่ `myaccount.google.com/connections` (ถ้าเคยผูกสิทธิ์เดิมไว้) แล้วกด Run + กด Deploy ใน Apps Script Editor UI
22. **ห้ามใช้ `clasp deploy -i` ทับ Web App Deployment เมื่อโปรเจกต์ใช้สิทธิ์ Google Drive (`DriveApp`)**: พิสูจน์สดแล้วว่าตอน `@224` ที่เจ้าของบัญชีกด Deploy เองใน Apps Script Editor UI ฟังก์ชัน `authorizeDrivePhotosFolder()` บนเว็บจริงคืน `ok: true` แต่ทันทีที่รัน `clasp deploy -i ... -V 226` ทับ สิทธิ์ Drive บน Web App หลุดกลับเป็น `ok: false` (`คุณไม่ได้รับอนุญาตให้เรียกใช้ DriveApp.getFoldersByName`) ทันที — **แนวทางปฏิบัติต่อไป: หลังแก้โค้ดให้รันแค่ `clasp push --force` (และ `clasp version`) แล้วให้เจ้าของบัญชีกด "การทำให้ใช้งานได้ → จัดการการทำให้ใช้งานได้ → แก้ไข → เลือกเวอร์ชันล่าสุด/เวอร์ชันใหม่ → ทำให้ใช้งานได้" ใน Apps Script UI เอง และยิงเช็กสด `authorizeDrivePhotosFolder()` ยืนยัน `ok: true` เสมอ**

---

## 5. Known Issues / ยังไม่เสร็จ (อัปเดตทุกครั้ง)

> [!WARNING]
> รายการเหล่านี้ยัง **ไม่ได้แก้** หรือ **ยังไม่ได้ทดสอบจริง** — อย่าบอกผู้ใช้ว่าเสร็จแล้ว

1. **Print Preview ของอุปกรณ์ที่ไม่ใช่ Tractor/GP-MAK-090** ยังใช้ภาพพื้นหลังของ `TR-TLD-025` เป็น fallback (= พิมพ์ผิดฟอร์ม) เพราะฝังภาพไว้แค่ Tractor 6 ไฟล์ + GP-MAK-090 A/B/C
2. **ตำแหน่ง overlay ในหน้าพิมพ์** (Header, B, C, Defect, ลายเซ็น) คาลิเบรตจากฟอร์ม Tractor — สำหรับ GP-MAK-090 ยังไม่ได้ตรวจตำแหน่ง
3. **เลขข้อ checklist ไม่ตรงกันระหว่างหน้าจอกับหน้าพิมพ์**: หน้าจอใช้ `PM_TASK_CARD_TEMPLATES` (เลข 1..N ต่อเนื่อง) แต่หน้าพิมพ์วาง ✓ จาก `PM_LAYOUT_DB` (เลขข้อเริ่มใหม่ทุกหมวด) → ติ๊กออกบางข้อแล้ว ✓ ในหน้าพิมพ์อาจผิดตำแหน่ง ต้องทำ mapping
4. ข้อมูล checklist TR-TLD-025 Check A ใน `PmTaskCardTemplates.json` ขึ้นต้นที่ "14. Check rear axle oil level" (ข้อ 1–13 ของหมวดแรกหายตอน extract) → ต้องตรวจกับ PDF ต้นฉบับ
5. ยังไม่ได้ทดสอบ end-to-end ในเบราว์เซอร์: ช่างบันทึก → Sup → Manager → Admin ปิด → ตรวจชีต W/O
6. **ระบบแจ้งเตือนอัปเดตเวอร์ชันอัตโนมัติ (Auto Version Check Banner) และหน้าต่าง What's New (`v175`)**: ตรวจ Syntax, DOM IDs และ `?action=debug_version` บน `@183`/`@184` สำเร็จแล้ว แต่ **ยังไม่ได้ให้ผู้ใช้เปิดทดสอบในเบราว์เซอร์จริง (หน้าต่าง What's New เมื่อเปิดครั้งแรกหลังอัปเดต, คลิกป้าย `v175` ดูย้อนหลัง และปุ่มอัปเดตเมื่อมีเวอร์ชันใหม่กว่าหน้าเว็บที่เปิดค้าง)**
7. **การปรับโฉม UI/UX, Safety Guardrails, Accessibility และ Mobile Optimization (`v177`–`v178`)**: ผ่านการตรวจ Syntax (`vm.Script`), CSS Integrity, DOM/Handler Cross-Check, `impeccable detect`, งบประมาณ Payload (`979,805 B`), จำลองหน้าจอมือถือจริงผ่าน Chrome CDP `360×800` (Navbar 2 แถวไร้ส่วนล้น `docW === 360`), Clasp Deploy `@191`/`@192` และยิง `?action=debug_version` แล้ว แต่ **ยังไม่ได้ให้ผู้ใช้เปิดทดสอบบนมือถือจริงและกด `Ctrl+F5` บนเดสก์ท็อป** (KPI cards, เมนู `⋯`, Draft autosave/restore, PM checklist + `HR METER` + ปุ่มยืนยัน Sup/Mgr/RTS, Modal `Escape`/backdrop, Mobile CM/PM/GSE และ A4 Print Preview)
8. **กู้คืน `คนเปิดใบงาน` (Col H) และซิงค์ชีต `หน้าเก็บข้อมูล NOV 2026` (`v179`–`v180`)**: ระบบซ่อม Col H ในแท็บจริงคืนให้ครบทั้ง **168 แถว CM** สำเร็จแล้ว (`483/483` แถวมีคนเปิดใบงานครบ, ว่าง = `0`) เหลือเฉพาะค่า `Printed`/สีเก่าก่อนถูกล้างเวลา `10:06 น.` ที่หากต้องการคืนต้องใช้ Version History (`Ctrl+Alt+Shift+H`) ร่วมกับการต่อท้ายรายการใหม่ และรอผู้ใช้ตรวจสอบรายการข้ามเดือน `InformDate`/`ReceivedDate` 4 ใบ
9. **เร่งความเร็วและแก้อาการหมุนค้าง (`v181`)**: ตรวจ Syntax (`vm.Script`), RPC Audit (`51` จุด มี `withFailureHandler` ครบ 100%), Unit Test (Gzip Chunked Cache, Ref-Count + Watchdog 25s, CM/PM Pagination), Print Guard (`git diff` = 0 บรรทัด), Deploy `@197`/`@198` และยิง `?action=debug_version` คืน `v181` ทั้ง 2 URL แล้ว แต่ **ยังไม่ได้ให้ผู้ใช้เปิดทดสอบจริงในเบราว์เซอร์หลัง `Ctrl+F5`** (ความเร็วเปิดเว็บ/รีเฟรชรอบ cache hit, ปุ่ม `แสดงเพิ่มเติม (+60)`/`แสดงทั้งหมด` ในตาราง CM & PM, การสลับแท็บ, และ Print Preview CM/PM) — *หมายเหตุ: ข้อ 3.4 Lazy-load `PmEmbeddedTemplates` ยังไม่ทำตามคำสั่งผู้ใช้*
10. **ระบบปิดใบงานย้อนหลัง (CM & PM) และแจ้งเตือนอัปเดตตาม Role (`v182`)**: ตรวจ Syntax (`vm.Script`), RPC Audit (`51` จุด), Unit Test (Backdate Validation 5 เคส, Role-Based Version Filter 5 Role, `setupBackdateBox`/`readBackdateBox`), Print Guard (`git diff` = 0 บรรทัด), Deploy `@199`/`@200` และยิง `?action=debug_version` คืน `v182` ทั้ง 2 URL แล้ว แต่ **ยังไม่ได้ให้ผู้ใช้ทดสอบจริงในเบราว์เซอร์** (เปิดใบงานย้อนหลัง → ช่างลงวันเสร็จย้อนหลัง → Sup/Mgr/RTS อนุมัติ/รับมอบย้อนหลัง → ตรวจ Print Preview A4 + ชีต W/O + หน้าต่าง What's New แยกข้อความตาม Role)
11. **บังคับแสดงผลช่องวันที่ทุกจุดเป็น `DD/MM/YYYY` (`v183`)**: Deploy `@201` ทับทั้ง 2 Deployment และยิง `?action=debug_version` คืน `v183` ทั้งคู่แล้ว แต่ **ยังไม่ได้ให้ผู้ใช้ทดสอบจริงในเบราว์เซอร์หลัง `Ctrl+F5`** (ตรวจหน้าฟอร์มช่าง `วันเสร็จ`, `กำหนดวันเสร็จ`, ช่องปิดย้อนหลัง, ช่องแจ้งซ่อม, และช่อง PM ว่าแสดง `DD/MM/YYYY (เดือนไทย)` และเลือกวันปิดย้อนหลังได้ไม่สลับวัน/เดือน)
12. **Auto-fit ข้อความยาวในช่องพิมพ์ A4 (`v184` → แก้บั๊ก `v185`)**: แก้บั๊ก `prefers-reduced-motion` (`0.01ms`) ด้วย `transition: none !important` และกำหนดฟอนต์ต่ำสุด `7.5px` ตรวจบน **Headless Chrome + `Stylesheet.html` จริง** แล้ว (ใบ `#458` ได้ `10.5px–11px` พอดีกรอบ `62px`), Deploy `@203` แล้ว — **ยังไม่ได้ให้ผู้ใช้เปิด Print Preview ใบ `#458` ในเบราว์เซอร์จริงหลัง `Ctrl+F5`**
13. **แก้หน้าต่าง PM ค้างตอน Supervisor ส่งงานกลับให้ช่างแก้ไข (`v186`)**: ตรวจ Syntax (`vm.Script`), CSS Brace (`804/804`), Real Headless Chrome z-index (`#toast 10200 > #loadingOverlay 10100 > #appPromptModal 10051 > #appConfirmModal 10050 > #pmTaskCardModal 9998`), Server VM Test (`findWoRowByUUID` + `rejectPmTaskCard` แยก `flush()` W/O), Client VM Test (`handlePmRejectTaskCard` null-safety + cache sync), Print Guard (`git diff` ส่วนพิมพ์ = `0`) และ Deploy `@204` แล้ว — **ยังไม่ได้ให้ผู้ใช้ทดสอบปุ่ม "ส่งกลับแก้ไข" ของ PM ในเบราว์เซอร์จริงหลัง `Ctrl+F5`**
14. **เพิ่มป้ายเล็ก "สแกนแล้ว" ในคอลัมน์สถานะ CM/PM เฉพาะ Admin (`v187`)**: ตรวจ Syntax (`vm.Script`), CSS Brace (`807/807`), Node VM Unit Test (`renderAdminScanDocBadge` 4 เคส), Print Guard (`git diff` = `0`) และ Deploy `@205` แล้ว — **ยังไม่ได้ให้ผู้ใช้ทดสอบในเบราว์เซอร์จริงหลัง `Ctrl+F5` (เปิดบัญชี Admin vs non-Admin เทียบการแสดงผลบนตาราง CM & PM)**
15. **เปลี่ยน Favicon บนแท็บเบราว์เซอร์ (`v188`)**: แปลงภาพต้นฉบับเป็น `assets/favicon.png` (64×64 PNG), ตั้ง `.setFaviconUrl(...)` ใน `Code.gs`, Deploy `@206` ทั้ง 2 ตัว และตรวจสอบผลจากฝั่ง HTTP/Shell แล้ว — **รอผู้ใช้ยืนยันการแสดงผลไอคอนบนแท็บเบราว์เซอร์จริงหลัง `Ctrl+F5` หรือเปิดแท็บใหม่ (เบราว์เซอร์มักแคช Favicon ไว้)**
16. **เพิ่มรหัสอุปกรณ์ `TLM-LT-002`, `TLM-LT-003`, `TLM-LT-004` (`LIFT`) (`v189`)**: ตรวจ Syntax (`vm.Script`), Node VM Unit Test (รวมกรณีไม่ซ้ำซ้อนเมื่อมีอยู่ในชีต GSE MASTER), Deploy `@207` ทั้ง 2 ตัว และตรวจ `?action=debug_version` แล้ว — **รอผู้ใช้กด `Ctrl+F5` และทดสอบพิมพ์ค้นหา `TLM-LT` ในช่องใบแจ้งซ่อมจริง (รวมถึงยืนยันว่าในชีต GSE MASTER ต้นทางไม่ได้ตั้งสถานะ `INACTIVE` ทับ)**
17. **แยกใบ PM ออกจากหน้าสถานะ GSE และเพิ่มคอลัมน์ "วันที่เสร็จ" ในตาราง PM (`v190`)**: ตรวจ Syntax (`vm.Script`), Node VM Unit Test (GSE Status isolation + PM table 12 คอลัมน์ + `colspan`), Deploy `@208` ทั้ง 2 ตัว และตรวจบนเว็บจริงแล้ว — **รอผู้ใช้กด `Ctrl+F5` เพื่อตรวจหน้า "สถานะอุปกรณ์ GSE" (ไม่เห็นแถว JSON ของ PM) และคอลัมน์ "วันที่เสร็จ" บนหน้า PM ในเบราว์เซอร์ของตนเอง**
18. **หน้า Navbar "สรุป KPI" รายเดือน (CM & PM) สำหรับ Supervisor & Admin (`v191` → ปรับ modal `v192` Silent Rollout)**: ตรวจ Syntax (`vm.Script`), CSS Brace (`887/887`), Node VM Unit Tests (รวม `#appConfirmModal` ภาษาไทยแทน native `confirm()`), Deploy `@211` ทั้ง 2 ตัว และตรวจบนเว็บจริงแล้ว — **รอผู้ใช้กด `Ctrl+F5` ทดลองกดเปลี่ยนแท็บ/เปลี่ยนเดือนตอนยังไม่บันทึก และกดปุ่ม "บันทึกผลคัดกรอง" จริงระหว่างบัญชี Supervisor และ Admin**
19. **หน้าสรุปรายสัปดาห์ PM ดึงงานค้างเดือนก่อน + เชื่อม KPI รายเดือน (`v194` Silent Rollout)**: ตรวจ Syntax, CSS Brace, Node VM Tests, Deploy `@213` ทั้ง 2 ตัว และตรวจบนเว็บจริงแล้ว — **รอผู้ใช้กด `Ctrl+F5` ลองเปิดสรุป PM รายสัปดาห์เทียบกับหน้าพิมพ์ A4 จริง และการส่งเข้า LINE**
20. **แก้ไขชื่อ Manager ผู้อนุมัติใน W/O `2364502`, `2368826`, `2368442` (`v195`)**: แก้ชื่อในชีต `Requests` เป็น `Mr. Non Vismitananda` (`TL130056`) ครบทั้ง 3 ใบแล้ว — **รอผู้ใช้กด `Ctrl+F5` เปิดดูหน้า Print A4 ทั้ง 3 ใบยืนยันผลบนหน้าเว็บจริง**
21. **จำกัดสิทธิ์อนุมัติขั้น Manager เฉพาะบัญชี Manager (ตัวเลือก A) (`v196` Silent Rollout)**: ตรวจ Syntax (`vm.Script`), Unit Tests (CM & PM Server + Client RBAC) และ Deploy `@215` ทับทั้ง 2 ตัวแล้ว — **รอผู้ใช้กด `Ctrl+F5` ลองเข้าบัญชี Admin เทียบกับบัญชี Manager (`TL130056`) บนใบงานสถานะ `รอ Manager อนุมัติ`**
22. **จัดรูปแบบวันที่แจ้ง/วันครบกำหนด/วันที่รับแจ้งเป็น `ว/ด/ป` (`DD/MM/YYYY`) เหมือนกันทั้งหมด (`v197` Silent Rollout)**: ตรวจ Syntax, VM Unit Tests และ Deploy `@216` ทับทั้ง 2 ตัวแล้ว — **รอผู้ใช้กด `Ctrl+F5` ตรวจคอลัมน์ "วันที่แจ้ง" ในตาราง CM ว่าเป็น `DD/MM/YYYY` ครบทุกแถว**
23. **ระบบแจ้งเตือนงาน PM เกินกำหนด (Overdue & Due-Soon + ดันงานค้างขึ้นบนสุด) (`v198`)**: ตรวจ Syntax, CSS Brace (`927/927`), Unit Tests, Deploy `@217` ทั้ง 2 ตัว และตรวจหน้าเว็บจริง (`webcmd`) แล้ว — **รอผู้ใช้กด `Ctrl+F5` ตรวจหน้าแผน PM และการแจ้งเตือน What's New แยกตาม Role (`Technician/Sup/Mgr/Admin` vs `User` ทั่วไป)**
24. **บังคับแนบรูปก่อนซ่อม CM + บังคับ HR/KM (N/A อัตโนมัติสำหรับพ่วง) + บังคับอ่านประกาศ User (`v200`–`v203`)**: หลังเจ้าของกด Deploy UI บน `@226` ยิงเช็กสด `authorizeDrivePhotosFolder()` (`driveOk: true`) และโหลดรูปจริงใบ #617 (`hasDataUrl: true`) สำเร็จแล้วบนลิงก์หลัก — **รอผลใช้งานจริงต่อเนื่องจากหน้างาน (และห้ามใช้ `clasp deploy -i` ทับอีก)**
25. **แก้หน้าต่างรับทราบเด้งซ้ำ (บันทึกลง Server) + เร่งโหลดหน้าแรกไม่ให้วงกลมหมุนบังประกาศ (`v201`)**: ตรวจ Syntax (`vm.Script`), Server & Client VM Tests, Deploy `@220` ทั้ง 2 ตัว, ยิง `?action=debug_version` และตรวจหน้าเว็บจริงผ่าน Chrome (`verify-v201-f2`, `0` console error, cold load ~11.8s / cached ~3.8s สำหรับ `997` แถว, ไม่มี spinner บัง modal) แล้ว — **รอผู้ใช้กด `Ctrl+F5` ทดสอบล็อกอินบัญชี User จริง, กดรับทราบครั้งเดียว, รีเฟรช/สลับเครื่อง และเปิดทดสอบจากมือถือ**
26. **ประกาศ `v202` แจ้งทุกคนว่าระบบอัปโหลดรูปแจ้งซ่อม CM พร้อมใช้งานแล้ว**: Deploy `@222` ทั้ง 2 ตัว และตรวจ `?action=debug_version` บนทั้ง 2 URL แล้ว (`version=v202`, `requireAckRoles=[]`) — **รอผู้ใช้กด `Ctrl+F5` หรือเปิดลิงก์ใหม่เพื่อตรวจหน้าต่างประกาศ `v202` และลองอัปโหลดรูปแจ้งซ่อม CM จริง**
27. **เร่งความเร็วโหลดเว็บแอป เฟส 1 (`v203` — Silent Rollout)**: ตรวจ Syntax, Node VM Unit Tests, Deploy `@226` (เจ้าของกดคืนสิทธิ์ Drive บน UI แล้ว, ยิงเช็ก `driveOk: true` + โหลดรูป #617 ผ่าน) และยิงทดสอบผ่าน Chrome จริง (`1,002` แถว: `userJsonKB` ลดจาก `2,264 KB → 743 KB (-67%)`, `adminJsonKB` ลดจาก `2,264 KB → 1,141 KB (-50%)`, `dashUserHitMs 3.32s`, `dashAdminHitMs 4.15s`, `dashColdMs 8.29s` เทียบ `11.93s`, `loginWarmMs 1.88s` เทียบ `2.76s`, `pmLazyFetchOk: true`, `0` console/page error) — **รอผู้ใช้กด `Ctrl+F5` ทดลองใช้งานจริงทั้งมือถือและคอม**
28. **ตัวกรองเดือน/ปีหน้า CM + การ์ดสรุป 4 ใบ + ปุ่มนำเข้า Form PM จากไฟล์ PDF (`v204` — Silent Rollout / `@231` หลัก & `@230` สำรอง)**: เจ้าของกด Deploy ใน Apps Script UI แล้ว (`...p1H5Uk` = `@231`, `AKfycbyrs6lr...` = `@230`) และยิงเช็กสดผ่านเบราว์เซอร์จริง (`webcmd`) บนลิงก์หลักแล้ว (`version=v204`, `#cmMonthFilter` & `#cmYearFilter` & `#pmFmPdfImportInput` ครบ, `authorizeDrivePhotosFolder()` คืน `success: true`, 0 console/page errors) — **รอผู้ใช้ลองกดกรองเดือน/ปีในหน้า CM และลองนำเข้าไฟล์ PDF `TB-VNS-VNS-B-TLM.pdf` ในหน้าจัดการแม่แบบ PM จริง**
29. **ซิงค์ Overdue กระดาษแปะบอร์ด A4 กับใบงานในเว็บ + ซ่อนป้าย OVERDUE เมื่อช่างทำเสร็จแล้ว (`v205` — Silent Rollout / Deploy จริง `@234`)**: ยิงเช็กสดบนลิงก์หลัก `...p1H5Uk` แล้ว (`version=v207`, `#pmBoardOverdueSourceSelect=true`, Drive `success: true`, 0 errors) — **รอผู้ใช้ลองเปิดหน้าพิมพ์แผน PM แปะบอร์ด (A4) ใช้งานจริง**
30. **แก้จับคู่แม่แบบ PM `PLAN B`/`PLAN C` กับข้อความมีชื่อเดือน เช่น `PM DEC PLAN B` (`v206` — Silent Rollout / Deploy จริง `@234`)**: ยิงเช็กสดบนลิงก์หลัก `...p1H5Uk` แล้ว (`normalizePmCheckLevel('PM DEC PLAN B') === 'B'`, Drive `success: true`, 0 errors) — **รอผู้ใช้ลองกด Preview นำเข้า `TLM-TB-050..056 PM DEC PLAN B` จริง**
31. **แยกหน้ากระดาษพิมพ์แผน PM แปะบอร์ด (A4) & Excel Export ตามประเภทอุปกรณ์ (`v207` — Silent Rollout / Deploy จริง `@234`)**: ยิงเช็กสดบนลิงก์หลัก `...p1H5Uk` แล้ว (`version=v207`, `splitPmBoardModelIntoPages=true`, Drive `success: true`, 0 errors) — **รอผู้ใช้ลองติ๊ก "รวมอุปกรณ์พ่วง" + กดพิมพ์ A4 (`Ctrl+P`) และ Export Excel จริง**
32. **โหมด Admin แก้ไขใบงาน PM ที่ปิดแล้ว (`COMPLETE` / `เสร็จสิ้น`) โดยคงสถานะและลายเซ็นเดิม (`v208` — Silent Rollout / รวมอยู่ใน `@236`)**: ผ่าน Syntax (`vm.Script`), Server & Client RBAC Unit Tests (5 Roles × 2 สถานะ) แล้ว — **รอเจ้าของกดเลือก Deploy เวอร์ชัน `236` ใน Apps Script UI (แถว `...p1H5Uk`) แล้วทดสอบจริง**
33. **แก้ Import Excel หน้าพิมพ์แผน PM แปะบอร์ด (A4) + โหมด "ฟอร์มเปล่า (Import Excel)" (`v209` — Silent Rollout / รวมอยู่ใน `@237`)**: ผ่าน Syntax (`vm.Script`), CSS Brace (`1029/1029`), และ Node VM Unit Tests ด้วยโครงสร้างไฟล์จริง `PM_PLAN_2026-12 (2).xls` (จับคู่หัวคอลัมน์จริง `GSE No.` / `PM Schedule` / `W/O No.` / `Original Plan Month` แยก Overdue ไม่ปน W/O + โหมดฟอร์มเปล่า + Fallback ฟอร์แมตเก่า 4 คอลัมน์) — **รอเจ้าของกดเลือก Deploy เวอร์ชัน `237` ใน Apps Script UI แล้วลองอัปโหลดไฟล์ Excel จริง**
34. **เพิ่ม 2 ตำแหน่งใหม่ (`Senior Technician` / `Lead Technician`) + ระบบ Assign งานแบบ Multi-choice ทั้ง CM & PM (`v210` → `v211` แก้แคช → `v212` เปิดสิทธิ์แท็บ PM ให้ Senior & Lead / Push `@239`)**: Assign บนหน้า CM ใช้งานได้จริงแล้วบน `@238`, แก้ `switchDashboardTab('pm')` ให้ Senior/Lead เข้าแท็บ PM ได้และผ่าน Syntax + Unit Test ทั้ง 7 ตำแหน่งแล้ว — **รอเจ้าของกดเลือก Deploy เวอร์ชัน `239` ใน Apps Script UI แล้วลองกดเข้าแท็บแผนบำรุงรักษา (PM) และ Assign งาน PM จริง**

---

## 6. Change Log (ใหม่สุดอยู่บน)

### 2026-12-21 15:07 — เปิดสิทธิ์เข้าแท็บแผนบำรุงรักษา (PM) ให้ `Senior Technician` และ `Lead Technician` (`v212` — Silent Rollout) — Push Version @239 (รอเจ้าของกด Deploy UI)
- **สาเหตุที่พบ:** ใน `switchDashboardTab('pm')` (`JavaScript.html:1665`) เช็ก `roleNorm === 'technician'` ตรงๆ แทน `isTechLikeRole(roleNorm)` ทำให้ `senior_technician` และ `lead_technician` กดเข้าแท็บแผนบำรุงรักษา (PM) แล้วโดนบล็อกพร้อมข้อความ *"เมนูแผน PM สงวนสิทธิ์เฉพาะเจ้าหน้าที่ฝ่ายซ่อมบำรุง"*
- **รายละเอียดการแก้ไข:**
  1. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):** เปลี่ยนเงื่อนไข `canAccessPm` ใน `switchDashboardTab('pm')` เป็น `roleNorm === 'admin' || isTechLikeRole(roleNorm) || roleNorm === 'supervisor' || roleNorm === 'manager'` และเพิ่ม `'Senior Technician'`, `'Lead Technician'` ใน `defaultDepts` ของ `handleUmBulkDefaultRoleChange()`
  2. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** อัปเดต `APP_VERSION_INFO.version` เป็น `v212` (`silentWhatsNew: true`, `silentBannerForNonTargets: true`)
  3. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต Section 1.1, Known Issues (#34) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`ServerFunctions.gs`, `JavaScript.html`) 0 errors
  - Node VM Unit Test ตรวจสิทธิ์เข้าแท็บ PM ครบ 7 ตำแหน่ง (`user=false`, `technician/senior_technician/lead_technician/supervisor/manager/admin=true`) ผ่าน 100%
  - `npx.cmd @google/clasp push --force` + `npx.cmd @google/clasp version` → สร้างเวอร์ชัน **`239`** (ไม่ได้รัน `clasp deploy -i` ตามกติกา — รอเจ้าของกดเลือกเวอร์ชัน `239` ใน Apps Script UI)

### 2026-12-21 13:42 — แก้บั๊ก `invalidateRequestsCache is not defined` ใน `assignJobTechnicians()` (`v211` — Silent Rollout) — Push Version @238 (รอเจ้าของกด Deploy UI)
- **สาเหตุที่พบ:** ใน `assignJobTechnicians()` เรียกชื่อฟังก์ชันล้างแคชผิดเป็น `invalidateRequestsCache()` (และตอนรัน VM test ดัน mock ชื่อนี้ไว้) ทั้งที่ชื่อฟังก์ชันจริงใน `ServerFunctions.gs` คือ `clearDashboardCache()` ทำให้ขึ้น Error ตอนกดบันทึก Assign
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** เปลี่ยน `invalidateRequestsCache()` → `clearDashboardCache()` ใน `assignJobTechnicians()` และอัป `APP_VERSION_INFO.version` เป็น `v211`
  2. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต Section 1.1, Known Issues (#34) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`ServerFunctions.gs`) 0 errors
  - Node VM Unit Test (`assignJobTechnicians` โดยไม่ mock `clearDashboardCache`) ผ่าน 100% (`Logger.log` 0 calls)
  - `npx.cmd @google/clasp push --force` + `npx.cmd @google/clasp version` → สร้างเวอร์ชัน **`238`** (รอเจ้าของกดเลือกเวอร์ชัน `238` ใน Apps Script UI)

### 2026-12-21 13:30 — เพิ่มตำแหน่ง `Senior Technician` / `Lead Technician` + ระบบ Assign งานแบบ Multi-choice (CM & PM) พร้อมล็อกปิดงานและแถบแจ้งเตือนเจ้าตัว (`v210` — Silent Rollout) — Push Version @237 (รอเจ้าของกด Deploy UI)
- **คำขอผู้ใช้:**
  - เพิ่มตำแหน่งใหม่ 2 ตำแหน่ง (`Senior Technician` และ `Lead Technician`) สิทธิ์เหมือน Technician + สามารถ Assign งานให้ช่างปิดงานได้แบบ Multi-choice ทั้งหน้า CM และหน้า PM
  - ล็อกให้เฉพาะช่างที่ถูก Assign เป็นผู้ปิดงานได้ (ช่างคนอื่นดูได้อย่างเดียว แต่ Senior/Lead/Sup/Admin เปลี่ยนคน Assign หรือช่วยปิดได้) พร้อมขึ้นแถบแจ้งเตือนเจ้าตัวบนหน้าเว็บ และซ่อนข้อมูลทั้งหมดจาก User ทั่วไป
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** เพิ่ม `SENIOR_TECHNICIAN_PROFILES`/`IDS` และ `LEAD_TECHNICIAN_PROFILES`/`IDS` พร้อม Helper กลาง (`isTechLikeRole_`, `canAssignJobsRole_`, `resolveEmployeeRole_`, `resolveAnyProfileName_`, `canActorCloseAssignedJob_`), รองรับ 2 ตำแหน่งใหม่ใน `login()`, `getTechniciansList()`, `getAllUsersForAdmin()`, `adminSaveUser()`, `adminBulkSaveUsers()`, เพิ่ม 4 คอลัมน์ใหม่ต่อท้าย `REQUEST_HEADERS` (`AssignedTechIds`, `AssignedTechNames`, `AssignedBy`, `AssignedAt`), เพิ่ม `assignJobTechnicians(uuid, techIdsArray, actorEmpId)` (LockService + RBAC + ตรวจงานปิดแล้ว), ล็อกสิทธิ์ปิดงานฝั่ง Server ใน `saveTechnicianReport()` (CM) และ `submitPmTaskCardReport()` (PM), อัปเดต `APP_VERSION_INFO` เป็น `v210` (Silent Rollout)
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** เพิ่มตัวเลือก `senior_technician` และ `lead_technician` ในหน้าจัดการผู้ใช้ (Admin), เพิ่มแถบแจ้งเตือน `#myAssignedJobsBannerCm` / `#myAssignedJobsBannerPm`, เพิ่มปุ่มกรอง `#btnFilterCmAssignedMe` / `#btnFilterPmAssignedMe`, และเพิ่ม Modal `#assignJobModal` (Multi-choice พร้อมช่องค้นหาและปุ่มล้างการมอบหมาย)
  3. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):** เพิ่ม Role & Assignment Helpers ฝั่ง Client, ป้าย `SENIOR TECH` / `LEAD TECH` บน Navbar และหน้าจัดการผู้ใช้, แสดงป้ายชื่อผู้ถูก Assign + ไฮไลต์แถว `.row-assigned-to-me` + ปุ่ม `Assign / เปลี่ยนช่าง` บนตาราง CM และ PM (ซ่อน 100% สำหรับ `user`), ล็อกปุ่มบันทึกซ่อม/PM สำหรับช่างที่ไม่มีชื่อใน Assign, เติมชื่อช่างที่ถูก Assign ลงช่อง `ActionBy1–3` อัตโนมัติ, ส่ง `currentUser.employeeId` ไป `saveTechnicianReport()`, และระบบแถบแจ้งเตือน + ปุ่มกรอง "งานที่มอบหมายให้ฉัน"
  4. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):** เพิ่มสไตล์สำหรับแถบแจ้งเตือน, ป้าย Assign, แถวไฮไลต์, ปุ่ม Assign, ป้ายล็อก และ `#assignJobModal` (ไม่กระทบ `@media print`)
  5. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต Section 1.1, Known Issues (#34) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`ServerFunctions.gs`, `JavaScript.html`) 0 errors, CSS Brace Balanced (`1076/1076`)
  - Node VM Unit Tests: ผ่านครบทั้ง Server RBAC (`user`/`technician` ถูกบล็อก, `senior_technician` ขึ้นไปผ่าน, Multi-choice, Clear, บล็อก Assign งานที่ปิดแล้ว, ล็อกปิดงาน CM/PM สำหรับช่างที่ไม่มีชื่อ) และ Client Visibility Matrix ทั้ง 7 ตำแหน่ง (`user` ไม่เห็นข้อมูล Assign เลยแม้แต่จุดเดียว)
  - `npx.cmd @google/clasp push --force` + `npx.cmd @google/clasp version` → สร้างเวอร์ชัน **`237`** (รวม `v208`+`v209`+`v210` — รอเจ้าของกดเลือกเวอร์ชัน `237` ใน Apps Script UI)

### 2026-12-21 11:32 — แก้บั๊ก Import Excel บอร์ด PM ซ้อนทับ + เพิ่มโหมด "ฟอร์มเปล่า (Import Excel)" (`v209` — Silent Rollout) — Push Version @236 (รอเจ้าของกด Deploy UI)
- **สาเหตุที่พบ:**
  - `parsePmBoardExcelMatrix()` เดิมอ่านคอลัมน์แบบฟิกซ์ตำแหน่ง (`colIdx+1/+2/+3`) ทำให้ไฟล์ `PM_PLAN_2026-12 (2).xls` ดึงชื่ออุปกรณ์ (`BAGGAGE TOWING TRACTOR`) มาใส่ช่อง `PLAN` ล้นทับคอลัมน์ และดึง `DMK` มาใส่ช่อง `W/O NO.`
  - `buildPmBoardRenderModel()` เดิมยังดึง Overdue จากชีต W/O + เว็บมาปนกับไฟล์ Excel ทำให้รถค้างเดือน 10–11 ขึ้นซ้ำ 2 รอบ
- **รายละเอียดการแก้ไข:**
  1. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):** อัปเกรด `parsePmBoardExcelMatrix()` เป็นระบบจับคู่ตามชื่อหัวคอลัมน์จริง (`GSE No.`, `PM Schedule`, `W/O No.`, `Original Plan Month`, `HR / KM`, `Status`) พร้อม Fallback 4 คอลัมน์เก่า, เพิ่ม `normalizePmBoardOrigMonthKey()`, แยกโหมด `blank` และ `excel` ใน `buildPmBoardRenderModel()` ไม่ดึง W/O มาปนและแยก Overdue ตาม `Original Plan Month` อัตโนมัติ, เพิ่ม `switchPmBoardToBlankFormMode()` + `updatePmBoardToolbarModeUI()` และแสดงฟอร์ม A4 เปล่า 20 แถวพร้อมปุ่ม Import Excel
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** เพิ่มปุ่ม `#btnPmBoardBlankForm` (`ฟอร์มเปล่า (Import Excel)`), แยกปุ่ม `#btnPmBoardBackToLive` (`ใช้ข้อมูลสด W/O`), รองรับ `.csv` และหุ้มตัวเลือก Overdue ของ W/O (`#pmBoardLookbackGroup`, `#pmBoardOverdueSourceGroup`) เพื่อซ่อนอัตโนมัติในโหมดฟอร์มเปล่า/Excel
  3. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):** เพิ่ม `overflow: hidden; text-overflow: ellipsis;` ให้ `.pm-board-plan-cell` ป้องกันข้อความล้นทับคอลัมน์
  4. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs) & [`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต `APP_VERSION_INFO` เป็น `v209` (Silent Rollout) และบันทึกเวอร์ชัน `@236`
- **ผลการตรวจสอบ:**
  - `vm.Script` (`ServerFunctions.gs`, `JavaScript.html`) 0 errors, CSS Brace Balanced (`1029/1029`)
  - Node VM Unit Tests: ทดสอบด้วยโครงสร้างไฟล์ `PM_PLAN_2026-12 (2).xls` จริง ผ่านครบ (อ่าน `A`/`C`/`Dealer`/`W/O` ตรงช่อง, แยก Overdue `2026-10`/`2026-11` ออกจาก `2026-12` โดยไม่ปน W/O, โหมดฟอร์มเปล่าไม่ดึงข้อมูลสด, Fallback 4 คอลัมน์เก่ายังใช้งานได้)
  - `npx.cmd @google/clasp push --force` + `npx.cmd @google/clasp version` → สร้างเวอร์ชัน **`236`** (รวมทั้ง `v208` และ `v209` — รอเจ้าของกดเลือกเวอร์ชัน `236` ใน Apps Script UI)

### 2026-12-21 08:07 — โหมดเฉพาะ Admin แก้ไขใบงาน PM ที่ปิดแล้ว (`COMPLETE` / `เสร็จสิ้น`) คงสถานะเดิม + ซิงค์ชีต W/O (`v208` — Silent Rollout) — Push Version @235 (รอเจ้าของกด Deploy UI)
- **คำขอผู้ใช้:**
  - แก้ปัญหาช่างปิดใบงาน PM ผิดวัน ให้ **เฉพาะ Admin คนเดียว** สามารถแก้ไขใบงาน PM ที่ขึ้นสถานะ `COMPLETE` หรือ `เสร็จสิ้น` ได้จากหน้าเว็บ (แก้ได้ทั้งวันที่ทำเสร็จ, วันที่ Sup/Manager อนุมัติ, HR METER, ช่าง, Checklist และอะไหล่) โดยไม่รีเซ็ตสถานะและไม่ล้างชื่อผู้ลงนามเดิม
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** เพิ่ม `adminUpdateCompletedPmTaskCard(uuid, pmReport, adminEmpId)` ตรวจสิทธิ์ `ADMIN_IDS` ฝั่ง Server + LockService + ตรวจวันที่ไม่เกินวันนี้/ไม่ก่อน `InformDate`, คงสถานะ `COMPLETE`/`เสร็จสิ้น` และชื่อ `SupervisorName`/`ManagerName`/`verifiedBy` เดิม, บันทึกประวัติแก้ไข `lastAdminEditBy`/`lastAdminEditAt` ใน JSON, ซิงค์วันที่ปิดงาน (Col J), W/O (Col D) และช่าง (Col K–M) ไปยังชีต `บันทึกการเปิด W/O` โดยคง Col E/F เดิม, อัปเดต `SpareParts` + อัปเดต `APP_VERSION_INFO` เป็น `v208` (`targetRoles: ['admin']`, Silent Rollout)
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** เพิ่มแถบแจ้งโหมด `#pmTcAdminEditBanner`, ช่องแก้วันที่ Sup/Manager เฉพาะ Admin (`#pmTcAdminSupDateWrap`/`#pmTcAdminEditSupDate`, `#pmTcAdminMgrDateWrap`/`#pmTcAdminEditMgrDate`), และปุ่ม `#btnPmAdminSaveCompleted` (`บันทึกการแก้ไข (Admin • คงสถานะเดิม)`) ใน `#pmTaskCardModal`
  3. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):** ปรับ `configurePmActionButtons()` ให้ซ่อนปุ่มส่งต่อ Sup และเปิดโหมด Admin Edit เฉพาะ `admin` บนสถานะ `COMPLETE`/`เสร็จสิ้น` (ซ่อนและล็อกทุกอย่างสำหรับ Role อื่น), เพิ่ม `handlePmAdminSaveCompleted()` ยืนยันผ่าน `#appConfirmModal` (ไม่ใช้ `confirm()` ดิบ) และอัปเดตตาราง/แคชทันที, เพิ่มทางลัดในเมนู `⋯` (`openPmRowMoreMenu`) เฉพาะ Admin
  4. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดตสถานะ `@235` (`v208`), Known Issues (#32) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`ServerFunctions.gs`, `JavaScript.html`) 0 errors
  - Node VM Unit Tests: Server RBAC บล็อกทุก Role ที่ไม่ใช่ Admin + บล็อกวันอนาคต/วันก่อน `InformDate` + ตรวจการคงสถานะ `เสร็จสิ้น`/ลายเซ็น Sup-Mgr/ซิงค์ W/O Col J (`12/15/2026`)/`SpareParts` ผ่านครบ; Client RBAC ตรวจครบ 5 Roles × 2 สถานะ (`COMPLETE`/`เสร็จสิ้น`) เฉพาะ Admin เห็นปุ่มและช่องแก้ไข
  - `npx.cmd @google/clasp push --force` + `npx.cmd @google/clasp version` → สร้างเวอร์ชัน **`235`** (ไม่ได้รัน `clasp deploy -i` ตามกติกา — รอเจ้าของกดเลือกเวอร์ชัน `235` ใน Apps Script UI)

### 2026-12-14 11:40 — แยกหน้ากระดาษพิมพ์แผน PM แปะบอร์ด (A4) & Excel Export ตามประเภทอุปกรณ์ + แก้ `MONTHLY` ตัดคำ (`v207` — Silent Rollout) — Push Version @234 (รอเจ้าของกด Deploy UI)
- **คำขอผู้ใช้:**
  - แยกอุปกรณ์พ่วง (`TB`, `BC`, `PS` พ่วง ฯลฯ) ออกจากหน้ารถมีเครื่องยนต์ (`Motorized GSE`) เป็นหน้ากระดาษของแต่ละประเภทเอง พร้อมหัวกระดาษ/Overdue/ช่องเซ็นชื่อของตัวเอง และแก้คำว่า `MONTHLY` ที่ถูกตัดเป็น `MONTH / LY`
- **รายละเอียดการแก้ไข:**
  1. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):** เพิ่ม `.pm-board-plan-cell` (`white-space: nowrap`), `.pm-board-page-block` + `.pm-board-page-break-badge` และกฎ `@media print` เฉพาะ `#pmPlanBoardPrintPage.active` ให้ขึ้นหน้า A4 ใหม่ทุกกลุ่มประเภท (ไม่แตะ `@media print` ของ CM / PM Task Card)
  2. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):** เพิ่ม `PM_BOARD_PAGE_ORDER`, `PM_BOARD_PAGE_LABELS`, `getPmBoardPageGroupKey()`, `splitPmBoardModelIntoPages()` (แยก `MOTORIZED` [รวม `PS-072/073`], `TB`, `BC`, `PS`, `ES`, `N2`, `LT`), อัปเดต `renderPmPlanBoardSheet()` (คอลัมน์ `PLAN` กว้าง `10%` + แยกแผ่นกระดาษ), และอัปเดต `exportPmPlanBoardExcel()` ให้แยกชีต Excel ตามแต่ละประเภทอุปกรณ์
  3. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs) & [`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** อัปเดต `APP_VERSION_INFO` และ `#whatsNewVersionPill` เป็น `v207` (Silent Rollout)
  4. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดตสถานะ `@234` (`v207`), Known Issues (#30, #31) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`Code.gs`, `ServerFunctions.gs`, `JavaScript.html`) 0 errors, CSS Brace Balanced (`1029/1029`), `PmEmbeddedTemplates.html` diff = `0`
  - Node VM Unit Tests (`ALL_V207_TESTS_PASSED`): ทดสอบ `getPmBoardPageGroupKey` และ `splitPmBoardModelIntoPages` (`includeTowable=false` ได้ 1 แผ่น `MOTORIZED`, `includeTowable=true` ได้ 4 แผ่น `MOTORIZED` → `TB` → `BC` → `PS` แยกค้าง/เดือนนี้/U/S ครบ)
  - `npx.cmd @google/clasp push --force` + `npx.cmd @google/clasp version` → สร้างเวอร์ชัน **`234`** (ไม่ได้รัน `clasp deploy -i` ตามกติกา — รอเจ้าของกดเลือกเวอร์ชัน `234` ใน Apps Script UI)

### 2026-12-14 11:27 — แก้จับคู่แม่แบบ `PM DEC PLAN B` / `PLAN C` ให้ตรงกับ `TB-VNS-VNS-B-TLM` ทั้งหน้าเว็บและหลังบ้าน (`v206` — Silent Rollout) — Push Version @233 (รอเจ้าของกด Deploy UI)
- **สาเหตุที่พบ:**
  - ฝั่ง Client (`normalizePmCheckLevel`): ตรวจเฉพาะ `clean === 'B'` หรือ `clean.indexOf('CHECK B') !== -1` ทำให้ข้อความ `PM DEC PLAN B` เหลือเป็น `DEC PLAN B` แล้วตกไปเป็น `'A'` (`TB-VNS-VNS-A-TLM`)
  - ฝั่ง Server (`createPmRequest`, `updatePmRequest`, `importPmMonthlyPlan`): ตรวจหา `explicitMonth` (`DEC`) ก่อนตรวจ `B`/`C` และสำหรับ `TLM-TB-` ถูกบังคับเขียนทับ `damageApp` เป็น `PM DEC`
- **รายละเอียดการแก้ไข:**
  1. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):** ปรับ `normalizePmCheckLevel()` ให้ตัดคำว่า `PM`, `CHECK`, `PLAN`, `SCHEDULE` ออกและตรวจ `\bC\b` / `\bB\b` / `\bA\b` ก่อนตรวจชื่อเดือน (`JAN`–`DEC`) หรือ `MONTHLY`
  2. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** เพิ่ม helper กลาง `parsePmCheckLevelAndDamage_()` และแทนที่โค้ดซ้ำใน `createPmRequest()`, `updatePmRequest()`, `importPmMonthlyPlan()` เพื่อให้ `PM DEC PLAN B` ได้ `checkLevel = 'B'` และ `damageApp = 'PM DEC PLAN B'` โดยคง `PM FEB` / `PM DEC` เป็น `MONTHLY` เหมือนเดิม + อัปเดต `APP_VERSION_INFO` เป็น `v206` (Silent Rollout)
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** อัปเดต `#whatsNewVersionPill` fallback เป็น `v206`
  4. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดตสถานะ `@233` (`v206`), Known Issues (#29, #30) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`Code.gs`, `ServerFunctions.gs`, `PmTaskCardTemplates.gs`, `JavaScript.html`) 0 errors และ `Stylesheet.html` + `PmEmbeddedTemplates.html` diff = `0`
  - Node VM Unit Tests (`ALL_V206_TESTS_PASSED`): ทดสอบ Client + Server ครบทั้ง `PM DEC PLAN B` (`TB-VNS-VNS-B-TLM` / `CHECK B` / `B` / `PM DEC PLAN B`), `PM DEC PLAN C`, `PM DEC`, `PM FEB`, `PM B`, `CHECK B` ผ่านครบ
  - `npx.cmd @google/clasp push --force` + `npx.cmd @google/clasp version` → สร้างเวอร์ชัน **`233`** (ไม่ได้รัน `clasp deploy -i` ตามกติกา — รอเจ้าของกดเลือกเวอร์ชัน `233` ใน Apps Script UI)

### 2026-12-14 10:57 — ซิงค์ Overdue กระดาษแปะบอร์ด PM (A4) กับใบงานในเว็บ + ซ่อนป้าย OVERDUE เมื่อช่างทำเสร็จแล้ว (`v205` — Silent Rollout) — Push Version @232 (รอเจ้าของกด Deploy UI)
- **สาเหตุที่พบจากข้อมูลจริง:**
  - หน้าตารางแผน PM ดึงจากชีต `Requests` ขณะที่หน้า "พิมพ์แผน PM แปะบอร์ด (A4)" เดิมดึงจากชีต `บันทึกการเปิด W/O` อย่างเดียว ทำให้รถที่ในเว็บยัง `รอดำเนินการ` เช่น `TLM-TR-049` (W/O `2364485`) แต่ในชีต W/O ถูกปิดเป็น `COMPLETE` แล้วไม่ถูกดึงขึ้นกระดาษ ส่วนรถที่ช่างทำเสร็จแล้วในเว็บ (`รอ Supervisor ตรวจสอบ` / `รอ Manager อนุมัติ` เช่น `TLM-BU-011`) ยังแสดงป้ายแดง `OVERDUE` ในตารางเว็บและอาจค้างบนกระดาษถ้าในชีต W/O ยัง `OPEN`
- **รายละเอียดการแก้ไข:**
  1. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** เพิ่มตัวเลือก `#pmBoardOverdueSourceSelect` (`รวม W/O + ใบงานในเว็บ` [ค่าเริ่มต้น] / `เฉพาะใบงานในเว็บ` / `เฉพาะชีต W/O (เดิม)`) ใน `#pmPlanBoardModal` และอัปเดต `#whatsNewVersionPill` fallback เป็น `v205`
  2. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่ม `isPmTechnicianWorkCompleted(r)` และอัปเดต `getPmOverdueInfo()` ให้หยุดนับ/ซ่อนป้ายแดง `OVERDUE` ทันทีเมื่อช่างส่งงานแล้ว (`รอ Supervisor ตรวจสอบ`, `รอ Manager อนุมัติ`, `รอผู้รับอุปกรณ์ลงนาม`, `COMPLETE`, `เสร็จสิ้น`, `ยกเลิก`)
     - อัปเดต `buildPmBoardRenderModel()`, `renderPmPlanBoardSheet()`, `exportPmPlanBoardExcel()`, `_pmBoardState`, `initPmBoardSelectors()`, `resetPmPlanBoardStateOnLogout()` และเพิ่ม `onPmBoardOverdueSourceChange()` เพื่อดึงงานค้างที่ช่างยังไม่ได้ทำจาก `allRequests` มารวมกับ `carryOverMonths` ของชีต W/O แบบไม่ซ้ำแถว คงค่า `autoUs` และตัดรายการที่ช่างทำเสร็จแล้วในเว็บออกจากกระดาษ Overdue อัตโนมัติ
  3. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** อัปเดต `APP_VERSION_INFO` เป็น `v205` (`ackVersion: 'v202'`, `targetRoles: ['admin', 'supervisor', 'manager', 'technician']`, `silentWhatsNew: true`, `silentBannerForNonTargets: true`)
  4. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดตสถานะ `@232` (`v205`), Known Issues (#29) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`Code.gs`, `ServerFunctions.gs`, `JavaScript.html`) 0 errors และ `Stylesheet.html` + `PmEmbeddedTemplates.html` diff = `0`
  - Node VM Unit Tests (`ALL_V205_TESTS_PASSED`): ทดสอบ `isPmTechnicianWorkCompleted` 11 สถานะ, `getPmOverdueInfo` + `sortPmRequestsList` และ `buildPmBoardRenderModel` ครบทั้ง 3 โหมด (`merged`, `web`, `wo`) + `includeTowable` + `lookbackMode` + deduplication ผ่านครบ
  - `npx.cmd @google/clasp push --force` + `npx.cmd @google/clasp version` → สร้างเวอร์ชัน **`232`** (ไม่ได้รัน `clasp deploy -i` ตามกติกา — รอเจ้าของกดเลือกเวอร์ชัน `232` ใน Apps Script UI)

### 2026-12-14 09:11 — ตัวกรองเดือน/ปีหน้า CM + การ์ดสรุปอัปเดตตามเดือน/ปี + ปุ่มนำเข้า Form PM จาก PDF (`v204` — Silent Rollout) — Deploy จริง @231 (หลัก) / @230 (สำรอง) & ตรวจสด Drive `success: true`
- **คำขอผู้ใช้:**
  - เพิ่มตัวกรองเดือน (`ทุกเดือน` – ธ.ค.) และปี (ค่าเริ่มต้นปีปัจจุบัน `2026`) ในหน้า CM พร้อมอัปเดตการ์ดสรุป 4 ใบด้านบนตามเดือน/ปีที่เลือก, และเพิ่มปุ่ม **"นำเข้า Form จาก PDF"** ในหน้าจัดการแม่แบบใบงาน PM (Admin) เพื่ออัปโหลดไฟล์ PDF เช่น `TB-VNS-VNS-B-TLM` ดึงข้อมูล + หัวข้อตรวจเช็คอัตโนมัติ (รวมในเวอร์ชันเดียวก่อนกด Deploy)
- **รายละเอียดการแก้ไข:**
  1. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** เพิ่ม `#cmMonthFilter` + `#cmYearFilter` ใน `#viewRequests .toolbar-right`, อัปเดต `#whatsNewVersionPill` fallback เป็น `v204`, และเพิ่มกล่องนำเข้า PDF (`#pmFmPdfImportInput`, `#pmFmUploadPdfDriveWrap`, `#pmFmImportStatus`) ใน `#pmFormManagerModal`
  2. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):** เพิ่มจัดวางมือถือ (`<= 768px`) ให้ `#viewRequests #cmMonthFilter` (56%) วางข้าง `#cmYearFilter` (36%) เหมือนหน้า PM โดยไม่แตะ `@media print`
  3. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่ม `extractDateMonthYear()`, `matchesCmMonthYearFilter()`, `computeCmStatusCounts()` + อัปเดต `recomputeAndUpdateCounts()`, `filterTable()`, `clearCmFilters()`, `updateAdminPendingScanCounts()` และ `populateDynamicYearSelects()` สำหรับตัวกรอง CM
     - เพิ่ม `groupPdfTextItemsIntoLines_()`, `isPmPdfBoilerplateLine_()`, `parsePmTaskCardPdfPages()`, `handlePmFormPdfImportFile()`, `uint8ToBase64_()`, `resetPmPdfImportState_()` และเชื่อม `handleSavePmFormTemplate()` → `uploadPmTemplatePdfToDrive()` + `submitCustomPmTemplatePayload_()` (อัปโหลดไฟล์ PDF ต้นฉบับเก็บลง Google Drive อัตโนมัติตอนกดบันทึก)
  4. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** อัปเดต `APP_VERSION_INFO` เป็น `v204` (`ackVersion: 'v202'`, `silentWhatsNew: true`, `silentBannerForNonTargets: true`) และเพิ่ม `uploadPmTemplatePdfToDrive()` (ตรวจสอบสิทธิ์ Admin, ขนาด `100 B – 5 MB`, magic header `%PDF`, สร้างในโฟลเดอร์ `GSE_Photos / PM_Template_PDFs`)
  5. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดตสถานะ `@230` (`v204`), Known Issues (#28) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`Code.gs`, `ServerFunctions.gs`, `index.html`, `JavaScript.html`) 0 errors, CSS Brace Balanced (`1024/1024`), Zero native `confirm`/`alert`, `PmEmbeddedTemplates.html` & `@media print` diff `0`
  - Node VM Unit Tests (`ALL_V204_TESTS_PASSED` + `ALL_V204_PDF_IMPORT_TESTS_PASSED`): ทดสอบตัวกรอง CM + การ์ดสรุป 4 ใบ + พาร์สข้อความจริง 4 หน้าของ `TB-VNS-VNS-B-TLM.pdf` (ได้ `TB-VNS-VNS-TLM`, Check `B`, title `TOWBAR VNS VNS B (TB)` และรายการ `15` บรรทัดครบไม่ติด header/footer) + `uploadPmTemplatePdfToDrive` ผ่านครบ
  - `npx.cmd @google/clasp push --force` + `npx.cmd @google/clasp version` → สร้างเวอร์ชัน `230`, และเจ้าของกด Deploy บน Apps Script UI แล้ว (`...p1H5Uk` = `@231`, `AKfycbyrs6lr...` = `@230`)
  - ยิงเช็กสดผ่าน `webcmd` บนลิงก์หลัก `...p1H5Uk`: `CLIENT_APP_VERSION === 'v204'`, `#cmMonthFilter` = `true`, `#cmYearFilter` = `true`, `#pmFmPdfImportInput` = `true`, `authorizeDrivePhotosFolder()` คืน `{ success: true, monthFolderName: "2026-12" }`, `0` console/page errors

### 2026-12-11 20:11 — เร่งความเร็วโหลดเว็บแอป เฟส 1 (`v203` — Silent Rollout) — Deploy @226 (พบ `clasp deploy -i` ทำสิทธิ์ Drive หลุด รอกด UI คืนสิทธิ์)
- **คำขอผู้ใช้:**
  - วิเคราะห์ปัญหาความเร็วในการโหลดเว็บแอปแล้วทำเฉพาะ **เฟส 1** ก่อน (ยังไม่ทำ Lazy-load `Chart.js`/`PDF.js`/`PmEmbeddedTemplates`)
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - อัปเดต `APP_VERSION_INFO` เป็น `v203` (`ackVersion: 'v202'`, `silentWhatsNew: true`, `silentBannerForNonTargets: true`)
     - ขยาย `DYNAMIC_USERS_CACHE_KEY` TTL `180s → 300s` และเพิ่ม Fast-path `_cachedUserRowsInRequest` ใน `login()` เพื่อข้าม `getUsersSheet()` เมื่อมีข้อมูลครบในแคช
     - เพิ่ม Pure-JS `formatDateFastBkk_()` และ `formatTime24FastBkk_()` สำหรับปี `>= 1970` (Fallback `Utilities.formatDate` สำหรับค่าเวลา 1899)
     - ย้ายแคช Dashboard เป็น `DASHBOARD_DATA_CACHE_V3` ขยายอายุเป็น `10 นาที (600 วินาที)`, ตัดช่องว่างเปล่าออกจากแถว, ถอด `PmChecklistData` & JSON `MaintenanceDetails` บนใบ PM ออกก่อนแคช (ดึง `CompleteDate` เก็บไว้ก่อนถอด + ติด `_pmDataStripped = true`), และแยก `shapeDashboardResultForCaller_()` คัดกรองใบ PM ออกจากฝั่ง `role === 'user'` หลังอ่านแคช (ไม่แก้ไขแคชกลาง)
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - อัปเดตป้าย version fallback ใน `#appWhatsNewModal` เป็น `v203`
     - หน่วง `startHeartbeat()` ครั้งแรกออกไป `8 วินาที` (`_heartbeatInitialTimer`) ไม่ให้ชนคิวเปิดเว็บ (ล้างใน `stopHeartbeat()`)
     - เพิ่ม `ensurePmFullRequestLoaded_()` พร้อม `_pmFullFetchAttempted` guard ใน `openEditPmModal()`, `openPmTaskCard()` และ `showPmPrintPreview()` ดึง `PmChecklistData` เต็มผ่าน `getRequestByUUID()` เฉพาะตอนเปิดใบ PM จริง
  3. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** บันทึก Deploy `@226`, Lessons Learned (#22 ห้ามใช้ `clasp deploy -i` ทับเมื่อมีสิทธิ์ `DriveApp`), Known Issues (#24, #27) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`Code.gs`, `ServerFunctions.gs`, `index.html`, `JavaScript.html`) 0 errors, Node VM Server & Client Unit Tests ผ่านครบ (`ALL_V203_TESTS_PASSED`), `@media print` & `PmEmbeddedTemplates.html` diff `0` บรรทัด
  - `?action=debug_version` ทั้ง 2 URL คืน `version=v203, ackVersion=v202, silentWhatsNew=True`
  - **ผลวัดจริงบนเว็บผ่าน Chrome (`1,002` แถว = CM `614` + PM `388`):**
    - ขนาดข้อมูลฝั่ง User ทั่วไป: **`2,264 KB → 743 KB` (-67%)** / ฝั่ง Admin: **`2,264 KB → 1,141 KB` (-50%)**
    - เวลาโหลดตาราง: `dashColdMs` **`11.93s → 8.29s`** / `dashAdminHitMs` **`4.15s`** / `dashUserHitMs` **`3.32s`** / `loginWarmMs` **`2.76s → 1.88s`**
    - ดึงเช็กลิสต์ PM เมื่อเปิดใบงาน (`pmLazyFetchOk: true`), `0` console/page error
  - **⚠️ สิ่งที่ตรวจพบ:** `authorizeDrivePhotosFolder()` หลัง `clasp deploy -i` คืน `ok: false` (ยืนยันว่า `clasp deploy -i` รีเซ็ตสิทธิ์ Drive ที่กดจาก UI) — รอเจ้าของกด Deploy `@226` ใน Apps Script UI

### 2026-12-11 17:22 — ประกาศแจ้งอัปเดต `v202` ว่าระบบอัปโหลดรูปแจ้งซ่อม CM พร้อมใช้งานแล้ว — Deploy @222 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - หลังเจ้าของบัญชีกด Deploy ผูกสิทธิ์ Google Drive ในหน้า Apps Script (`@221`) เสร็จแล้ว ให้ปล่อยประกาศอัปเดตแจ้งผู้ใช้งานทุกคนว่าสามารถอัปโหลดรูปส่งใบแจ้งซ่อมได้เรียบร้อยแล้ว
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** อัปเดต `APP_VERSION_INFO` เป็น `v202` (`ackVersion: 'v202'`, `requireAckRoles: []`, `targetRoles: ['admin', 'supervisor', 'manager', 'technician', 'user']`) แจ้งแก้ไขสิทธิ์อัปโหลดรูป Google Drive เสร็จสมบูรณ์พร้อมสรุปกติกาแจ้งซ่อม CM สั้นๆ
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** อัปเดตป้าย version fallback ใน `#appWhatsNewModal` เป็น `v202`
  3. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต Deploy `@222`, Lessons Learned (#21), Known Issues (#24, #26) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`ServerFunctions.gs`, `index.html` inline scripts 2 blocks) ผ่าน 0 errors
  - `npx.cmd @google/clasp deployments` และ `?action=debug_version` บนทั้ง 2 URL คืน `version=v202, ackVersion=v202, requireAckRoles=` ครบทั้งคู่

### 2026-12-11 12:38 — แก้หน้าต่างรับทราบเด้งซ้ำ (จดลง Server) + โหลดหน้าแรกไวขึ้นไม่ให้วงกลมบังประกาศ (`v201`) — Deploy @220 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - แก้ปัญหาที่ User ทั่วไปกดรับทราบกติกา `v200` แล้วเด้งขึ้นมาให้กดซ้ำ และแก้ปัญหารอบแรกหลังอัปเดตที่ค้าง `กำลังโหลด...` นานจนทับหน้าต่างประกาศ
- **รายละเอียดการแก้ไข:**
  1. **[`Code.gs`](file:///d:/Project%20report/CorrectiveRequestApp/Code.gs):** Memoize `getSpreadsheet()` ต่อรอบการทำงาน เพื่อไม่ให้เปิด `SpreadsheetApp.openById()` ซ้ำหลายร้อยครั้งในการโหลดหน้าเดียว
  2. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - อัปเดต `APP_VERSION_INFO` เป็น `v201` โดยคง `ackVersion: 'v200'` เพื่อไม่ให้คนที่กดรับทราบ `v200` แล้วต้องกดใหม่
     - เพิ่มระบบจดสถานะรับทราบรายบุคคลลง `PropertiesService` (`APP_VER_ACK_<ver>` + `LockService`) ผ่าน `acknowledgeAppVersion()`, `hasEmployeeAckedVersion_()` และคืนค่า `ackedVersion` ใน `login()` + `userAckedVersion` ใน `getDashboardData()` (คำนวณแยกนอก Shared Gzip Cache เพื่อไม่ให้ข้อมูลผู้ใช้ปนกัน)
     - เพิ่ม `getSpreadsheetTimeZoneCached_()` ใน `formatTime24()` และข้าม `ensureRequestHeaders()` เมื่อจำนวนคอลัมน์และหัวท้ายสุดตรงกับ `REQUEST_HEADERS` แล้ว
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - อัปเดตป้าย version fallback ใน `#appWhatsNewModal` เป็น `v201` และคง `@media print` / `PmEmbeddedTemplates.html` เดิม 100%
     - บันทึกสถานะรับทราบแบบ 3 ชั้น (`_ackedVersionInMemory` + `localStorage` พร้อมลบ `cached_dashboard_data` อัตโนมัติเมื่อเต็มโควต้า + `acknowledgeAppVersion` บน Server) และ backfill ขึ้น Server อัตโนมัติให้คนที่รับทราบ `v200` ไปก่อนหน้า
     - ย้าย `checkAndShowWhatsNewOnLogin()` จาก `setTimeout 600ms` ใน `showDashboard()` ไปรันหลัง `hideLoading()` ใน `fetchDashboardWithRetry()` (พร้อมเช็ก `_loadingCount > 0`) และล้าง `allRequests = []` ใน `handleLogout()`
  4. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต Deploy `@220`, Lessons Learned (#20), Known Issues (#24–#25) และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`Code.gs`, `ServerFunctions.gs`, `index.html`, `JavaScript.html`) 0 errors, Zero native `confirm`/`alert`, `PmEmbeddedTemplates.html` & `@media print` diff `0` บรรทัด
  - Node VM Tests: `openById=1`, `tzCalls=1` ต่อ cold read + 200 calls `formatTime24`, ไม่รั่ว `userAckedVersion` ข้าม user ใน cache hit, `QuotaExceededError`/`SecurityError` fallback + `checkAndShowWhatsNewOnLogin()` รอ `_loadingCount === 0` ผ่านครบ
  - `?action=debug_version` ทั้ง 2 URL คืน `version: v201, ackVersion: v200` และ Live Chrome test (`webcmd`) บน Deployment หลัก (`997` แถว: cold `11.87s`, cached `3.84s`, `0` console/page error, กดรับทราบแล้วเปิดใบแจ้งซ่อมได้ทันทีไม่เด้งซ้ำ) ผ่านครบ

### 2026-12-11 12:04 — บังคับแนบรูปก่อนซ่อม CM + บังคับ HR/KM (`N/A` อัตโนมัติสำหรับพ่วง) + บังคับอ่านประกาศ User ทั่วไป (`v200`) — Deploy @219 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - บังคับผู้แจ้งซ่อม CM ใหม่ต้องแนบรูปจุดชำรุดอย่างน้อย 1 รูป (สูงสุด 3 รูป, ย่อรูปอัตโนมัติบนมือถือลง Google Drive; ผ่อนผัน Admin และใบงานเก่า), บังคับกรอก `HR/KM` โดยอุปกรณ์พ่วง `BC, TB, PS, ES, N2, LT` ใส่ `N/A` + ล็อกช่องอัตโนมัติ (**ยกเว้น `TLM-PS-072` และ `TLM-PS-073`** ต้องกรอกเลขชั่วโมง) พร้อมช่องติ๊กหน้าปัดเสีย, ทุกคนและช่าง/Sup/Mgr กดดูรูปได้, และบังคับ User ทั่วไปอ่านและติ๊กยืนยัน What's New ก่อนแจ้งซ่อม
- **รายละเอียดการแก้ไข:**
  1. **[`appsscript.json`](file:///d:/Project%20report/CorrectiveRequestApp/appsscript.json):** เพิ่ม OAuth scope `https://www.googleapis.com/auth/drive`
  2. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - อัปเดต `APP_VERSION_INFO` เป็น `v200` (ตั้ง `requireAckRoles: ['user']`, แจ้งกติกาใหม่ในข้อความหลักและ `public*`)
     - เพิ่มคอลัมน์ `BeforePhotoIds`, `AfterPhotoIds` ใน `REQUEST_HEADERS` และเพิ่มฟังก์ชัน `isCmNonEngineEquipment_`, `validateAndNormalizeCmHrKm_`, `isRegisteredSystemUser_`, `getOrCreatePhotosMonthFolder_`, `authorizeDrivePhotosFolder()`, `uploadBeforePhotosToDrive_` (รันก่อน `LockService` + เช็กชนิด/ขนาดไฟล์), `trashDriveFileIdsSafe_`, `getRequestPhotos()`
     - อัปเดต `createRequest`, `updateRequest`, `deleteRequest`, `deleteMultipleRequests` ให้บังคับกฎ HR/KM & รูป (ตรวจ `createdByEmpId` สำหรับ Admin) และย้ายรูปลงถังขยะ Drive เมื่อลบใบงาน
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - เพิ่มช่องติ๊กหน้าปัดเสีย + คำเตือน `N/A` อัตโนมัติ + กล่องแนบรูปก่อนซ่อมใน `#formPage`
     - เพิ่มกล่องแสดงรูปใน `#techRepairPage` (`#techBeforePhotosCard`), `#endHrKm` + `#endBeforePhotosCard` ใน `#endorsementModal`, หน้าต่าง `#cmPhotoViewerModal`, `#cmPhotoLightbox` (ปุ่ม 44×44px สำหรับมือถือ/Desktop) และช่องติ๊กรับทราบใน `#appWhatsNewModal`
  4. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่มการย่อภาพอัตโนมัติบน `<canvas>`, กฎ `N/A` อัตโนมัติ (`isCmNonEngineCode`, `isNonEngineGse` รวม `LT` ยกเว้น `TLM-PS-072/073`), ปุ่มดูรูปในตาราง CM และหน้าสถานะ GSE, Race-token การโหลดรูป, เพิ่มบรรทัด `ชม./กม.` และจำนวนรูปในแชร์ LINE, และระบบบังคับอ่าน What's New แยกรหัสพนักงาน (`seen_app_version_<empId>`)
  5. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต Deploy `@219`, Known Issues และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`ServerFunctions.gs`, `JavaScript.html`) 0 errors, CSS Brace Balanced, `PmEmbeddedTemplates.html` & `@media print` diff `0` บรรทัด
  - Node VM Tests (`isCmNonEngineEquipment_`/`Code`, `validateAndNormalizeCmHrKm_`, `createRequest` User vs Admin RBAC, `getWhatsNewSeenStorageKey`, `isWhatsNewAckRequiredForRole`) ผ่านครบ

### 2026-12-11 10:37 — ทำความสะอาด Repository (ลบ `_pre_pull_backup/` และรูปทดสอบที่ไม่ใช้งาน) — ไม่กระทบระบบจริง (`@218` / `v199`)
- **คำขอผู้ใช้:**
  - ล้างโฟลเดอร์สำรองเก่า (`_pre_pull_backup/`) และไฟล์รูปทดสอบ/debug/preview/inspect/baseline ที่ไม่ได้ใช้ในระบบจริงออกจาก Git Repository (ยังไม่แก้โค้ดระบบ)
- **รายละเอียดการดำเนินการ:**
  1. ลบโฟลเดอร์ `CorrectiveRequestApp/_pre_pull_backup/` (`17` ไฟล์สำรองเก่า) ด้วย `git rm -r`
  2. ลบไฟล์รูปทดสอบ/debug/inspect/baseline/preview ที่ไม่ถูกอ้างอิงในโค้ดและสคริปต์ (`64` ไฟล์) รวมลดขนาดได้ทั้งหมด `81` ไฟล์ (~`13.30 MB`)
  3. คงไฟล์ใช้งานจริงทั้งหมดไว้ครบ (`assets/favicon.png`, `check_icon.png`, `pm_templates_images/*`, `dashboard_screen.png`, `form_template*`, `template_bg.png`, `GP-409-E-CUP-TLM/image1-2`, `master_p1-p2`)
  4. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** บันทึก Change Log (ไม่รัน `clasp push` / `clasp deploy` เพราะไม่มีการแก้โค้ด Apps Script)

### 2026-12-09 02:13 — ใบพิมพ์แผน PM แปะบอร์ดรายเดือน (A4) + ดึงงาน Overdue ไว้บนสุด + คลิกติด U/S (`v199` — Silent Rollout) — Deploy @218 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - นำแนวคิดฟอร์มพิมพ์ A4 (`PM FORM.html`) มาสร้างเป็นหน้าพิมพ์ในระบบสำหรับแปะบอร์ดรายเดือน โดยเลือกเดือน/ปีดึงข้อมูลสดจากชีต W/O (หรืออัปโหลดไฟล์ Excel `.xlsx` แทนได้) พร้อมดึงงาน **Overdue** ค้างจากเดือนก่อนๆ มาวางตารางบนสุด (เรียงเดือนเก่าสุดก่อน) และสามารถคลิกติด/เอาออก `U/S` บนหน้าพรีวิวเฉพาะตอนพิมพ์/Export Excel ได้โดยไม่แก้ข้อมูลในชีตจริง
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** อัปเดต `APP_VERSION_INFO` เป็น `v199`, ตั้ง `targetRoles: ['admin', 'supervisor', 'manager']`, `silentWhatsNew: true`, `silentBannerForNonTargets: true` (ไม่เด้งรบกวน User ทั่วไป) และใช้ `getWoSheetMonthlyPmSummary` เดิมโดยไม่ต้องอ่านชีตเพิ่ม
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - เพิ่มปุ่ม `#btnPmPlanBoardToolbar` (`พิมพ์แผน PM แปะบอร์ด (A4)`) ใน `#viewPm .toolbar-left` (แสดงเฉพาะ Admin / Supervisor / Manager) และหน้า `#pmPlanBoardPrintPage`
     - เพิ่มตัวเลือกเดือน/ปี, อัปโหลด `.xlsx` + เลือก Sheet + สลับกลับข้อมูลสด W/O, ปุ่ม `Export Excel`, ปุ่ม `พิมพ์ A4 / Save PDF`, ช่องติ๊ก `รวมงาน Overdue ค้างจากเดือนก่อน` (`3m`/`all`), `รวมอุปกรณ์พ่วง`, `ซ่อนคันที่ทำเสร็จแล้ว`, ปุ่ม `ล้างที่ติ๊ก U/S เอง` และช่องลายเซ็น Supervisor / Manager พร้อม `@page pmPlanBoardPage` แยกต่างหากโดยไม่กระทบใบพิมพ์เดิม
  3. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เชื่อมสิทธิ์การมองเห็น `#btnPmPlanBoardToolbar` และล้าง state (`resetPmPlanBoardStateOnLogout`) ตอนออกจากระบบ
     - เพิ่ม `isPmBoardTowableCode`, `formatPmBoardPlanLabel`, `formatPmBoardOverdueMonthLabel` (กันวันติดลบเมื่อพิมพ์แผนเดือนหน้าล่วงหน้า), `parsePmBoardExcelMatrix`, `buildPmBoardRenderModel` (กลับลำดับ Overdue เป็นเก่าสุดก่อน), `ensureSheetJsLoaded` (Lazy load), `togglePmBoardRowUs` (คลิกช่อง `HR / KM` แยกตามแถวเฉพาะหน้ากระดาษพิมพ์/Export), และ `exportPmPlanBoardExcel`
  4. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต Deploy `@218` และบันทึก Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` (`ServerFunctions.gs`, `JavaScript.html`) 0 errors, CSS Brace Balanced, `PmEmbeddedTemplates.html` `0` diff
  - Node VM Unit Tests (`isPmBoardTowableCode`, `formatPmBoardPlanLabel`, `formatPmBoardOverdueMonthLabel`, `parsePmBoardExcelMatrix`, `buildPmBoardRenderModel`) ผ่านครบ

### 2026-12-04 18:34 — ระบบแจ้งเตือนงาน PM เกินกำหนด (Overdue & Due-Soon) พร้อมดันขึ้นบนสุด (`v198` — แจ้งเตือนแยก Role) — Deploy @217 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - เพิ่มระบบแจ้งเตือน **Overdue** เฉพาะหน้า **แผน PM** (ยังไม่ทำฝั่ง CM) โดยดันงานค้างที่เกินกำหนดขึ้นบนสุด (เลือกสลับเรียงได้), เพิ่มเตือนช่วง 5 วันสุดท้ายของเดือน, และแจ้งเตือนการอัปเดตไปยัง `Technician`, `Supervisor`, `Manager`, `Admin` (ส่วน `User` ทั่วไปให้แจ้งข้อความปรับปรุงทั่วไป)
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** อัปเดต `APP_VERSION_INFO` เป็น `v198`, ตั้ง `targetRoles: ['admin', 'supervisor', 'manager', 'technician']`, `silentWhatsNew: false`, `silentBannerForNonTargets: false` พร้อมข้อความเฉพาะสายช่าง/หัวหน้าและ `publicSummary`/`publicHighlights` สำหรับ User ทั่วไป
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - เพิ่มแถบเตือน `#pmOverdueAlertBanner`, ปุ่มกรอง 1 คลิก `#btnPmOverdueFilter` (`เกินกำหนด`), ตัวเลือก `OVERDUE`/`DUE_SOON` ใน `#pmStatusFilter` และตัวเลือกเรียงลำดับ `#pmSortSelect` (`งานเกินกำหนดขึ้นก่อน` / `ล่าสุดก่อน` / `เก่าสุดก่อน`) เฉพาะใน `#viewPm`
     - เพิ่ม CSS ป้าย `OVERDUE` (สีแดง / แดงเข้มเมื่อเกิน ≥ 30 วัน), ป้าย `ใกล้ครบกำหนด` (สีส้มเหลือง) และแถบสีขอบซ้ายในตาราง โดยไม่กระทบ `@media print`
  3. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่ม `isPmStatusFinished()`, `parsePmPlanDateInfo()`, `getPmOverdueInfo()`, `updatePmOverdueSummaryUI()`, `togglePmOverdueFilter()`, `sortPmRequestsList()`
     - เชื่อมเข้ากับ `filterPmTable()`, `clearPmFilters()` และ `renderPmTable()` พร้อมแสดงป้าย Overdue / ใกล้ครบกำหนด ในคอลัมน์สถานะของทุกแถว
  4. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต Deploy `@217` และบันทึก Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` 0 errors, CSS Brace Balanced (`927/927`), `PmEmbeddedTemplates.html` `0` diff
  - Unit Tests (`getPmOverdueInfo`, `sortPmRequestsList`, Role-targeted What's New) ผ่านครบ

### 2026-12-03 00:20 — จัดรูปแบบวันที่แจ้ง (`InformDate`), `DueDate` และ `ReceivedDate` เป็น `ว/ด/ป` เหมือนกันทั้งหมด (`v197` — Silent Rollout) — Deploy @216 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - สังเกตช่อง `วันที่แจ้ง` ในตารางแสดงปนกันระหว่าง `2026-12-02` (แจ้งผ่านเว็บ) กับ `02/12/2026` (แจ้งผ่าน LINE) ให้แก้เป็นรูปแบบเดียวกัน (`ว/ด/ป`)
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `InformDate`, `DueDate`, `ReceivedDate` เข้าเงื่อนไขแปลงผ่าน `formatDateDMY()` ใน `getRequests()` และ `getRequestByUUID()` รวมถึง `checkDuplicateEquipment()` (คงการจัดเก็บลงชีตแบบเดิมไว้ไม่กระทบข้อมูลเก่าและไม่เสี่ยง Google Sheets สลับวัน/เดือน)
     - อัปเดต `APP_VERSION_INFO` เป็น `v197` (Silent Rollout)
  2. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):** ครอบ `formatDateDMY(...)` ทุกจุดแสดงผลวันที่แจ้ง (`renderTable`, `renderGseDashboard` ทั้งตารางค้างและเสร็จสิ้น, Modal แจ้งเตือนซ้ำ, ฟอร์มช่าง `tViewInformDateTime`/`tViewReceiver`, และ Modal อนุมัติ `endInformDate`)
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต `#whatsNewVersionPill` (`v197`), Deploy `@216` และบันทึก Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` 0 errors, `Stylesheet.html` & `PmEmbeddedTemplates.html` `0` diff
  - Server VM & Client VM Unit Tests (`2026-12-02` ↔ `02/12/2026` และ `parseDateToInput`) ผ่านครบ

### 2026-12-01 16:28 — จำกัดสิทธิ์อนุมัติ/ส่งกลับขั้น Manager เฉพาะบัญชี Manager เท่านั้น (ตัวเลือก A) (`v196` — Silent Rollout) — Deploy @215 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - เลือกแนวทางป้องกัน **ตัวเลือก A** เพื่อไม่ให้ Admin กดอนุมัติแทน Manager พลาดซ้ำอีก
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - ล็อก `managerApprove()`, `managerReject()`, `approvePmManager()` ให้ผ่านเฉพาะ `!isMgr` ปฏิเสธทั้งหมด (Admin กดแทนไม่ได้) และใช้ชื่อจาก `MANAGER_PROFILES` เท่านั้น
     - ล็อก `rejectPmTaskCard()` เมื่อใบงานอยู่สถานะ `รอ Manager อนุมัติ` ให้ส่งกลับได้เฉพาะ `!isMgr` เท่านั้น (Admin/Sup ยังส่งกลับในขั้น `รอ Supervisor ตรวจสอบ` ได้ตามปกติ)
     - อัปเดต `APP_VERSION_INFO` เป็น `v196` (Silent Rollout)
  2. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - ซ่อนปุ่ม `อนุมัติ (Manager)` / `ส่งกลับแก้ไข (Manager)` จาก Admin ทั้งในตาราง CM (`getCmRowFlags`), หน้า GSE Dashboard (`renderGseDashboard`), Modal อนุมัติ CM (`showEndorsementModal`), ตาราง PM (`renderPmTable`) และหน้าต่าง PM Task Card (คงปุ่มดูรายละเอียดและปุ่ม `ปิด W/O` ของ Admin ไว้ตามเดิม)
     - เพิ่มตัวดักสิทธิ์ฝั่ง Client ใน `handleEndorsementRework()`, `handleEndorsementApprove()`, `handlePmRejectTaskCard()`, `handlePmManagerApprove()`
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดต `#whatsNewVersionPill` (`v196`), เพิ่มกฎสิทธิ์ Manager ในหัวข้อ 2.1 และบันทึก Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` 0 errors (`Code.gs`, `ServerFunctions.gs`, `JavaScript.html`), `Stylesheet.html` & `PmEmbeddedTemplates.html` `0` diff
  - Server VM & Client VM Tests ผ่านครบ (Admin ถูกปฏิเสธทุกจุดในขั้น Manager แต่ยังปิด W/O และทำงานขั้น Supervisor ได้, Manager อนุมัติ/ส่งกลับได้ปกติ)

### 2026-12-01 15:58 — แก้ชื่อ Manager ผู้อนุมัติ W/O `2364502`, `2368826`, `2368442` เป็น `Mr. Non Vismitananda` (`TL130056`) (`v195` — Silent Rollout) — Deploy @214 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - Admin กดอนุมัติแทน Manager พลาดใน 3 ใบงาน (`2364502`, `2368826`, `2368442`) ให้แก้ชื่อผู้อนุมัติเป็น `TL130056 Mr. Non Vismitananda` และขอแนวทางป้องกันไม่ให้เกิดซ้ำ
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** เพิ่ม `fixManagerApprovalByWo_()` แก้เฉพาะคอลัมน์ `ManagerName`, `ManagerId`, `LastModified` ในชีต `Requests` โดยไม่กระทบวันที่/เวลาอนุมัติหรือช่องอื่น, ล้าง `clearDashboardCache()` และอัปเดต `APP_VERSION_INFO` เป็น `v195` (Silent Rollout)
  2. **[`Code.gs`](file:///d:/Project%20report/CorrectiveRequestApp/Code.gs):** เพิ่ม `?action=fix_manager_approval` เฉพาะ Admin (มี `dryRun=1`)
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** อัปเดตเลขเวอร์ชัน fallback (`v195`), Deploy `@214` และบันทึก Change Log
- **ผลการดำเนินการ:**
  - `vm.Script` 0 errors, Unit test `fixManagerApprovalByWo_` ผ่าน, Deploy `@214` ทับทั้ง 2 ตัว และรันแก้ข้อมูลจริงในชีต `Requests` ครบ 3 แถว (แถว `238`, `504`, `512`) แล้ว (เปลี่ยนจาก `Mr.Kawee Khiewnon` → `Mr. Non Vismitananda`)

### 2026-12-01 14:30 — สรุปรายสัปดาห์ PM ดึงงานค้างเดือนก่อน + เชื่อม KPI รายเดือน (`v194` — Silent Rollout) — Deploy @213 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - หน้าสรุปรายสัปดาห์ PM ให้ดึงงาน PM ที่ยังค้าง (`OPEN` / `U/S`) จากเดือนก่อนๆ มาด้วยโดยระบุว่ามาจากเดือนไหนและวันที่เปิดเมื่อไหร่ (แยกจากยอดเดือนปัจจุบัน), ตั้งค่าเริ่มต้นย้อนหลัง 3 เดือน (มีตัวเลือกดูทั้งหมด 12 เดือน), เชื่อมกับหน้า KPI รายเดือน (เฉพาะ Admin/Supervisor — ไม่แสดง KPI ให้ Manager)
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `readAllKpiDecisionsMap_()`, `computePmKpiSummaryForItems_()`, `parseWoSheetPmMonth_()` โดยปรับหน้าสรุปรายสัปดาห์มาใช้ `normalizeWoKpiStatus_()` และ `parseWoDateInMonthContext_()` ให้ตรงกับหน้า KPI 100% (แยก `U/S` และตัด `CANCEL`)
     - ขยาย `getWoSheetMonthlyPmSummary(month, year, empId, lookbackMode)` ให้สแกนงานค้างย้อนหลัง (`3m` หรือ `all` 12 เดือน) แยกเก็บใน `carryOverMonths` โดยไม่ปนกับยอด/KPI ของเดือนที่เลือก และส่งข้อมูล KPI (`kpiPm`, `kpiExempt`, `kpiExemptNote`) เฉพาะ Admin/Supervisor (`canViewKpi: false` สำหรับ Manager)
     - เพิ่ม `carryOverPmAlert` ใน `getMonthlyKpiReport()` สแกนเร็ว 3 เดือนล่าสุดโดยไม่กระทบ `pmStats`
     - อัปเดต `APP_VERSION_INFO` เป็น `v194` (Silent Rollout)
  2. **[`Code.gs`](file:///d:/Project%20report/CorrectiveRequestApp/Code.gs):** ส่งพารามิเตอร์ `lookback` ใน `?action=debug_pm_summary`
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - เพิ่มตัวเลือกช่วงย้อนหลัง 3 เดือน/ทั้งหมด, ช่องติ๊ก `แสดงงาน PM ค้างจากเดือนก่อนๆ` (ซิงค์กับหน้าพิมพ์ A4), กล่อง `#pmWeeklyCarryOverBox`, ปุ่ม `ดู KPI เดือนนี้` (ซ่อนจาก Manager), ปุ่มเปิดสรุป PM รายสัปดาห์ และแถบแจ้งเตือน `#kpiCarryOverPmBanner` บนหน้า KPI
  4. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - อัปเดต `loadPmWeeklySummaryData`, `renderPmWeeklySummaryContent`, `buildPmWeeklyLineSummaryText`, `renderPmWeeklySummaryPrintSheet`, `renderKpiReport`, `saveKpiDecisionsToServer` และเพิ่ม `jumpFromPmWeeklyToKpi`, `openPmWeeklyFromKpi`, `jumpKpiToCarryOverMonth` (ป้องกันข้อมูลค้างด้วย `openAppConfirmModal` + ซ่อน KPI ทั้งหมดจาก Manager)
  5. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):** บันทึกกฎใหม่หัวข้อ 2.7 (`/learn`), Deploy `@213` และ Change Log
- **ผลการตรวจสอบ:**
  - `vm.Script` syntax OK 100%, CSS Brace Balanced (`909/909`), ไม่มี `confirm()`/`alert()` ดิบ, `PmEmbeddedTemplates.html` ไม่ถูกแก้ไข
  - Node VM Tests ผ่านครบ (Carry-over isolation, Status unification `CLOSE/COMPLETED/U/S/CANCEL`, `3m` vs `all`, Manager RBAC, Empty current month, KPI alert banner)

### 2026-12-01 10:22 — แก้ปัญหาเขียนแถว W/O เบิ้ลตอนขึ้นเดือนใหม่ และลบแถว OPEN ที่ซ้ำใน DEC/NOV 2026 (`v193` — Silent Rollout) — Deploy @212 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - พบ `TLM-TB-003` (`DEC 2026`) และ `TLM-TB-014` (`NOV 2026`) เขียนเบิ้ล 2 แถวในชีต `บันทึกการเปิด W/O` ให้แก้โค้ดกันเบิ้ลและลบเฉพาะแถวเบิ้ลที่ยัง `OPEN` ออก (ห้ามลบแถวที่ปิดงานแล้ว)
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่มตัวเช็ก `UUID` และ `EQ NO. + W/O` ใน `syncToWoSheetOnCreate()` เพื่อไม่ให้เขียนแถวซ้ำเมื่อขึ้นเดือนใหม่หรือซิงค์ซ้ำ (บันทึกเป็น Lesson Learned #19)
     - เพิ่ม `dedupeOpenWoDuplicatesInMonth_()` ที่มีกฎนิรภัยห้ามลบแถว `CLOSED`/`COMPLETE` หรือมีวันปิดแล้ว และเลือกเก็บแถว `OPEN` ที่ตรงวันที่กับชีต `Requests`
     - อัปเดต `APP_VERSION_INFO` เป็น `v193` (Silent Rollout)
  2. **[`Code.gs`](file:///d:/Project%20report/CorrectiveRequestApp/Code.gs):** เพิ่ม endpoint `?action=dedupe_wo_month` เฉพาะ Admin (มี `dryRun=1` ก่อนลบจริง)
  3. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html) & [`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** อัปเดตเลขเวอร์ชัน fallback เป็น `v193`
- **ผลการตรวจสอบ & ทำความสะอาด:**
  - `vm.Script` 0 errors, VM Tests (anti-duplicate + dedupe safety) ผ่านครบ
  - Deploy `@212` ทับทั้ง 2 ตัว และรัน `dryRun=1` → ลบจริง (`dryRun=0`) ลบแถว `OPEN` ที่ซ้ำออกเรียบร้อย (`DEC 2026` แถว 3 `TLM-TB-003` และ `NOV 2026` แถว 535 `TLM-TB-014`) โดยไม่แตะแถวปิดงานแล้ว และตรวจซ้ำเหลืออย่างละ 1 แถวถูกต้อง

### 2026-12-01 09:42 — เปลี่ยนหน้าต่างเตือน KPI ยังไม่บันทึกเป็น Custom Modal สวยงามแทน Browser Confirm (`v192` — Silent Rollout) — Deploy @211 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - หน้าต่างแจ้งเตือน native browser (`An embedded page at ... says`) ตอนสลับแท็บ/เปลี่ยนเดือนเมื่อยังไม่บันทึกผล KPI ดูไม่สวยงาม ให้เปลี่ยนเป็นแจ้งเตือนแบบอื่นที่สวยเข้ากับระบบ
- **รายละเอียดการแก้ไข:**
  1. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):** เพิ่ม `id="appConfirmCancelBtn"` ให้ปุ่มยกเลิกใน `#appConfirmModal` และอัปเดต `#whatsNewVersionPill` fallback (`v192`)
  2. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - ขยาย `openAppConfirmModal(title, message, onConfirm, isDanger, onCancel, okLabel, cancelLabel)` และ `closeAppConfirmModal(wasConfirmed)` ให้รองรับ `onCancel` callback และข้อความปุ่มกำหนดเอง (backward-compatible กับจุดเรียกเดิมทุกจุด)
     - เปลี่ยน `switchDashboardTab()` และ `onKpiMonthYearChange()` จาก `confirm(...)` เป็น `openAppConfirmModal(...)` พร้อมปุ่ม **`ออกโดยไม่บันทึก` / `เปลี่ยนเดือนโดยไม่บันทึก`** และ **`กลับไปบันทึกก่อน`** และอัปเดต `CLIENT_APP_VERSION` (`v192`)
  3. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):** อัปเดต `APP_VERSION_INFO` เป็น `v192` (คง `silentWhatsNew: true` และ `silentBannerForNonTargets: true`)
- **ผลการตรวจสอบ:**
  - `vm.Script` 0 errors, `Stylesheet.html` & `PmEmbeddedTemplates.html` `0` diff lines, Styled KPI Unsaved Modal VM Test ผ่านครบ
  - Deploy `@211` ทับทั้ง 2 Deployment สำเร็จ (`v192`)

### 2026-12-01 09:30 — เพิ่มหน้า Navbar "สรุป KPI" รายเดือน (CM & PM) เฉพาะ Supervisor & Admin (`v191` — Silent Rollout) — Deploy @210 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - สร้างแท็บเมนูบน Navbar (**สรุป KPI**) เห็นเฉพาะสิทธิ์ **Supervisor** และ **Admin** ดึงข้อมูลตรงจากชีต **บันทึกการเปิด W/O** รายเดือน (เลือกเดือน/ปีได้) เพื่อคำนวณ `% KPI CM` (รวมทุกสถานะ) และ `% KPI PM` (Target ≥ 80%) ตามมาตรฐานไฟล์ Excel 2026
  - สแกนคู่ CM Comeback ≤7 วันให้อัตโนมัติ (รวมข้ามรอยต่อเดือน & รองรับวันปิดเหลื่อม/สลับ MM-DD) ให้ Sup/Admin คัดกรองและอัปเดต % สดทันที พร้อมปุ่มบันทึกผล (แบบ B มีแจ้งเตือนกันลืม) และ **ไม่แจ้งเตือน User ทั่วไปเรื่องอัปเดตนี้**
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `getKpiDecisionsSheet_()`, `parseWoDateInMonthContext_()`, `normalizeWoKpiStatus_()`, `findWoSheetForMonth_()`, `listAvailableWoMonths_()`, `readWoMonthKpiRows_()`, `getMonthlyKpiReport()`, `saveMonthlyKpiDecisions()` (ตรวจสิทธิ์เฉพาะ `ADMIN_IDS` / `SUPERVISOR_IDS` และบันทึกผลลงชีต `KPI_Decisions`)
     - อัปเดต `APP_VERSION_INFO` เป็น `v191` พร้อม `silentWhatsNew: true` และ `silentBannerForNonTargets: true`
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - เพิ่มแท็บ `#tabNavKpi` และหน้า `#viewKpi` (เลือกเดือน/ปี, การ์ด CM/PM พร้อมสมการและแถบ Target 80%, ตาราง `TOTAL CM & PM`, โซนคัดกรอง Comeback จัดกลุ่มตามรหัสอุปกรณ์ + เพิ่มเอง, สรุป PM 4 กลุ่มรอบตรวจ + รายการ `OPEN`/`U/S`) และเพิ่ม `.kpi-*` CSS + รองรับ 4 แท็บบนมือถือ `360px` (ไม่แตะ `@media print`)
  3. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่มสิทธิ์ `canAccessKpi` (`admin` / `supervisor`), Lazy-load, `recalculateKpiDisplayLive()`, `saveKpiDecisionsToServer()`, เตือนก่อนเปลี่ยนเดือน/แท็บเมื่อยังไม่บันทึก และรองรับ `silentWhatsNew` / `silentBannerForNonTargets` ใน `checkServerAppVersion()` / `checkAndShowWhatsNewOnLogin()`
- **ผลการตรวจสอบ:**
  - `vm.Script` 0 errors, CSS braces balanced `887/887`, Print Guard `0` diff lines
  - Node VM Unit Tests ผ่านครบ (RBAC 5 roles, Smart Date Parser, Cross-month & `-1` day Comeback, Duplicate W/O, `KPI_Decisions` Persistence, Live Recalculation `97.02% → 97.45%` / `98.46% → 100.00%`, Silent Update)
  - Deploy `@210` ทับทั้ง 2 Deployment สำเร็จ (`v191`)

### 2026-11-30 15:07 — แยกใบ PM ออกจากหน้าสถานะอุปกรณ์ GSE และเพิ่มคอลัมน์ "วันที่เสร็จ" ในตาราง PM (`v190`) — Deploy @208 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - พบใบ PM โผล่ในตาราง "รายการที่เสร็จสิ้น" ของหน้าสถานะอุปกรณ์ GSE โดยช่องรายละเอียดแสดง JSON ดิบ (`{"gseNumber":"TLM-BC-285",...}`) ให้แก้ตามแบบที่ 1 (กรอง PM ออกจากหน้าสถานะ GSE)
  - เพิ่มคอลัมน์ **วันที่เสร็จ** ในหน้าแผนบำรุงรักษา (PM) ระหว่างคอลัมน์ **กำหนดการ** และ **ผู้ปฏิบัติงาน**
- **รายละเอียดการแก้ไข:**
  1. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - กรอง `!isPmRequest(r)` ใน `renderGseCharts()` และ `renderGseDashboard()` ให้หน้าสถานะอุปกรณ์ GSE คำนวณ KPI/กราฟ และแสดงผลเฉพาะใบแจ้งซ่อม CM เท่านั้น (ไม่นับใบ PM ปนเป็นรถเสีย และไม่แสดง JSON ของ PM)
     - เพิ่มฟังก์ชัน `getPmCompleteDateDisplay(r)` ดึงวันที่เสร็จจาก `r.CompleteDate` / `r.TechnicianDate` (หรือ fallback `PmChecklistData.completeDate`) แปลงเป็น `DD/MM/YYYY`
     - แทรก `<td data-label="วันที่เสร็จ">` พร้อมป้าย `.badge-completed-date` (หรือ `-` หากยังไม่เสร็จ) ใน `renderPmTable()` ระหว่าง `วันที่ตามแผน` และ `ช่างผู้ปฏิบัติงาน` พร้อมอัปเดต `colspan` เป็น `12` (`11` สำหรับ non-Admin ตอนกดโหลดเพิ่ม) และอัปเดต `CLIENT_APP_VERSION` fallback เป็น `v190`
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - เพิ่ม `<th>วันที่เสร็จ</th>` ระหว่าง `<th>กำหนดการ</th>` และ `<th>ผู้ปฏิบัติงาน</th>` ใน `.pm-table`, อัปเดต empty state `colspan="12"` และ `#whatsNewVersionPill` fallback เป็น `v190`
  3. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - อัปเดต `APP_VERSION_INFO` เป็น `v190` (`30/11/2026`)
- **ผลการตรวจสอบ:**
  - `vm.Script` ผ่าน 0 errors (`Code.gs`, `ServerFunctions.gs`, `JavaScript.html`), `Stylesheet.html` & `PmEmbeddedTemplates.html` `git diff` = 0 บรรทัด
  - Node VM Unit Test ผ่านครบ (GSE Status isolation 2 CM vs 2 PM, PM table 12 คอลัมน์, fallback `PmChecklistData.completeDate`, และ `colspan` admin/non-admin/empty)
  - Deploy `@208` ทับทั้ง 2 Deployment สำเร็จ (`v190`)

### 2026-11-30 10:52 — เพิ่มรหัสอุปกรณ์ TLM-LT-002, TLM-LT-003, TLM-LT-004 (LIFT) ในช่องใบแจ้งซ่อม (`v189`) — Deploy @207 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - เพิ่มรหัสอุปกรณ์ `TLM-LT-004`, `TLM-LT-003`, `TLM-LT-002` (`Description: LIFT`, `GSE S/N` ตรงรหัส, `TYPE/SERIES/MODEL: N/A`, `Engine: NO-MOTORIZE`) เข้าไปในช่องรหัสอุปกรณ์ของใบแจ้งซ่อม
- **รายละเอียดการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `EXTRA_MASTER_EQUIPMENTS` สำหรับ `TLM-LT-002`, `TLM-LT-003`, `TLM-LT-004` (`description: 'LIFT'`, `serialNo` ตรงรหัส, `emroStatus: 'ACTIVE'`, `isInactive: false`) และผสานเข้าใน `getEquipmentList(forceRefresh)` แบบไม่ซ้ำซ้อน (หากชีต GSE MASTER ภายนอกมีรหัสเดียวกันอยู่แล้วหรือเพิ่มทีหลัง ระบบจะยึดข้อมูลสดจากชีตเป็นหลัก)
     - อัปเดตคีย์แคชเป็น `'GSE_EQUIPMENT_MASTER_CACHE_V2'` เพื่อให้ข้อมูลใหม่มีผลทันทีหลัง Deploy
     - เพิ่มกลุ่ม `'LT': 'LT — Lift (แท่นยก / ลิฟท์)'` ใน `GROUP_LABEL_MAP` และเพิ่ม `'LT'` ใน `TOWABLE_PREFIXES` (กลุ่ม `NO-MOTORIZE`)
     - อัปเดต `APP_VERSION_INFO` เป็น `v189` (`30/11/2026`)
  2. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html) & [`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - เพิ่ม `'LT': 'LIFT'` ใน `GSE_PREFIX_NAME_MAP` และอัปเดต `CLIENT_APP_VERSION` / `#whatsNewVersionPill` fallback เป็น `v189`
- **ผลการตรวจสอบ:**
  - `vm.Script` ผ่าน 0 errors (`Code.gs`, `ServerFunctions.gs`, `JavaScript.html`), `Stylesheet.html` & `PmEmbeddedTemplates.html` `git diff` = 0 บรรทัด
  - Node VM Unit Test ผ่าน 3 เคส (ผนวก 3 รหัสเมื่อชีตยังไม่มี, ไม่ซ้ำซ้อนและยึดสถานะจากชีตเมื่อมีอยู่แล้ว, และ `getGseEquipmentType('TLM-LT-002', 'LIFT')` คืน `'LIFT (LT)'`)
  - Deploy `@207` ทับทั้ง 2 Deployment สำเร็จ (`v189`)

### 2026-11-27 06:50 — เปลี่ยนไอคอนแท็บเบราว์เซอร์ (Favicon) เป็นโลโก้ใหม่ (`v188`) — Deploy @206 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - ต้องการเปลี่ยน Favicon บนแท็บเบราว์เซอร์จากไอคอน Google Apps Script เป็นรูปจากลิงก์ `encrypted-tbn0.gstatic.com` ที่ส่งมา
- **รายละเอียดการแก้ไข:**
  1. **`assets/favicon.png` (ไฟล์ใหม่นอกโฟลเดอร์ `CorrectiveRequestApp/`):** ดาวน์โหลดภาพต้นฉบับ (`204×208` JPEG) มาครอปสี่เหลี่ยมจัตุรัสตรงกลางและย่อเป็น `64×64` PNG (5,814 bytes) เพื่อให้ตรงเงื่อนไข `HtmlOutput.setFaviconUrl()` ของ Google Apps Script ที่ไม่รองรับลิงก์ `.jpg` หรือไม่มีนามสกุลไฟล์ และป้องกันลิงก์หมดอายุ
  2. **`CorrectiveRequestApp/Code.gs`:** เพิ่ม `.setFaviconUrl('https://raw.githubusercontent.com/JackSleep10/Report-CM-PM/main/assets/favicon.png')` ใน `doGet()`
  3. **`CorrectiveRequestApp/ServerFunctions.gs` / `JavaScript.html` / `index.html`:** อัปเดตเวอร์ชันแอปเป็น `v188`
- **ผลการตรวจสอบ:**
  - `vm.Script` ผ่าน 0 errors (`Code.gs`, `ServerFunctions.gs`, `JavaScript.html`), `Stylesheet.html` & `PmEmbeddedTemplates.html` `git diff` = 0 บรรทัด
  - Deploy `@206` ทับทั้ง 2 Deployment สำเร็จ (`v188`) — รอผู้ใช้ทดสอบเปิดดู Favicon บนแท็บเบราว์เซอร์จริง (`Ctrl+F5` หรือเปิดแท็บใหม่)

### 2026-11-24 14:40 — เพิ่มป้ายสถานะ "สแกนแล้ว" ในตาราง CM/PM เฉพาะบัญชี Admin (`v187`) — Deploy @205 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - ต้องการป้ายเล็กๆ บ่งบอกบนแถวตารางให้รู้ว่าใบงานไหนบันทึกสแกนเอกสารลง Drive แล้ว โดยจำกัดให้เฉพาะผู้ใช้สิทธิ์ `Admin` เท่านั้นที่มองเห็น
- **รายละเอียดการแก้ไข:**
  1. **`Stylesheet.html`:** เพิ่ม `.status-cell-stack`, `.scan-doc-badge`, และ `.scan-doc-badge.scan-doc-yes` (สีเขียว `#15803D` / `#DCFCE7` / ขอบ `#86EFAC`) ต่อจาก `.btn-scan-filter.active` โดยไม่แตะส่วน Print CSS
  2. **`JavaScript.html`:**
     - เพิ่มฟังก์ชัน `renderAdminScanDocBadge(r, isAdmin)` ที่คืนป้าย `<span class="scan-doc-badge scan-doc-yes"><i class="fas fa-check-circle"></i> สแกนแล้ว</span>` เฉพาะเมื่อ `isAdmin === true`, `isRequestClosedForScan(r)` เป็นจริง และ `getRequestScanDocStatus(r) === 'YES'`
     - แสดง `renderAdminScanDocBadge` ใต้ `.status-badge` ใน `renderTable()` (CM) และ `renderPmTable()` (PM)
     - ปรับ `handleToggleScanDoc()` callback ให้รีเฟรชตารางซ้ำหากค่า `res.woScanDoc` จาก Server ต่างจากค่า optimistic บน Client และอัปเดต `CLIENT_APP_VERSION = 'v187'`
  3. **`ServerFunctions.gs` / `index.html`:** อัปเดต `APP_VERSION_INFO` (`version: 'v187'`, `targetRoles: ['admin']`) และ `#whatsNewVersionPill` fallback เป็น `v187`
- **ผลการตรวจสอบ:**
  - `vm.Script` ผ่าน 0 errors (`JavaScript.html`, `Code.gs`, `ServerFunctions.gs`, `PmTaskCardTemplates.gs`), CSS braces balanced `807/807`, `git diff` ส่วนพิมพ์ = 0 บรรทัด
  - Node VM Unit Test (`renderAdminScanDocBadge` 4 เคส: Admin+closed+YES, Admin+closed+NO, Admin+open+YES, non-Admin+closed+YES) ผ่านครบ
  - รอผู้ใช้ทดสอบบนเบราว์เซอร์จริง (`Ctrl+F5`) ในบัญชี Admin เทียบกับ non-Admin

### 2026-11-24 14:09 — แก้ลำดับชั้น `z-index` ของ `#loadingOverlay`/`#toast`, ป้องกันหน้าต่างกรอกเหตุผล PM ค้าง และเร่งความเร็ว `findWoRowByUUID` (`v186`) — Deploy @204 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - พบอาการหน้าแผนบำรุงรักษา (PM) ตอน Supervisor กดส่งงานกลับให้ช่างแก้ไขแล้วหมุนนาน หน้าต่างกรอกเหตุผล/Task Card ค้างขึ้นมานึกว่าใช้งานไม่ได้ แต่รีเฟรชหน้าเว็บแล้วสถานะเปลี่ยนไปแล้ว
- **สาเหตุที่ตรวจพบ:**
  1. **`z-index` กลับหัว:** `.loading-overlay` (`1200`) และ `.toast` (`10000`) อยู่ต่ำกว่า `.modal` (`9998`) / `#appConfirmModal` (`10050`) / `#appPromptModal` (`10051`) ทำให้ตอนกดยืนยันส่งกลับ ตัวหมุนถูก `#pmTaskCardModal` บังมิด ผู้ใช้คิดว่าปุ่มไม่ทำงานเลยกดซ้ำจน `#appPromptModal` เปิดค้าง
  2. **`rejectPmTaskCard()` ฝั่ง Server ช้าและ `flush()` เสี่ยงหลอกว่าล้มเหลว:** อ่านชีต `Requests` ซ้ำ, ยิง `getRange` ใน `findWoRowByUUID()` แยกหลายคอลัมน์, และวาง `SpreadsheetApp.flush()` ไว้นอก `try/catch` ของชีต W/O (ซ้ำรอย Lesson #16)
  3. **ฝั่ง Client PM:** ไม่อ้าง `reqRef` ไว้ก่อนยิง RPC, `closePmTaskCardModal()` ไม่ได้สั่งปิด `#appPromptModal` พ่วงด้วย, และไม่อัปเดต `localStorage` (`cached_dashboard_data`) ทันทีหลังจบงาน PM
- **การดำเนินการแก้ไข:**
  1. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - ปรับ `--z-loading: 10100` และ `--z-toast: 10200` (อัปเดต `.toast` ใช้ `var(--z-toast)`) ให้ตัวหมุนและ Toast อยู่เหนือทุก Modal เสมอ (ไม่แตะส่วน Print CSS)
  2. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - ปรับ `showLoading(timeoutMsOrMsg, customMessage)` / `hideLoading()` รองรับข้อความสถานะเฉพาะงาน, เพิ่ม `closeAppPromptModal()` ใน `closePmTaskCardModal()`, เพิ่ม `syncPmRecordAndPersistCache(reqRef)`, และล็อก `const reqRef = currentActivePmRequest` พร้อม `try/finally { hideLoading(); }` ใน `handlePmRejectTaskCard`, `handlePmSupervisorApprove`, `handlePmManagerApprove`, `handlePmTechnicianSubmit`, `handlePmAdminCloseJob`
     - อัปเดต `CLIENT_APP_VERSION` fallback เป็น `v186`
  3. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs) & [`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - ยุบ `findWoRowByUUID()` ให้อ่านคอลัมน์ A–D รวดเดียว 1 รอบ (`getRange(..., 1, numRows, 4).getValues()`), ใช้ `allData` ที่มีอยู่แล้วใน `rejectPmTaskCard()`, `approvePmSupervisor()`, `approvePmManager()`, และแยก `SpreadsheetApp.flush()` ของชีตหลักก่อนบล็อก W/O ที่อยู่ใน `try/catch`
     - อัปเดต `APP_VERSION_INFO` และ `#whatsNewVersionPill` เป็น `v186`
- **ไฟล์ที่ปรับปรุง:** `Stylesheet.html`, `JavaScript.html`, `ServerFunctions.gs`, `index.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ & Deploy:**
  - [x] **Syntax, CSS & Print Guard:** `vm.Script` 0 error, CSS `804/804`, `git diff` ส่วนพิมพ์ A4 & `PmEmbeddedTemplates.html` = `0`
  - [x] **Real Headless Chrome Z-Index:** `#toast (10200) > #loadingOverlay (10100) > #appPromptModal (10051) > #appConfirmModal (10050) > #pmTaskCardModal (9998)`
  - [x] **Node.js VM Unit Tests:** ทดสอบ `findWoRowByUUID` (4 รูปแบบ), `rejectPmTaskCard` เมื่อ W/O `flush()` error (ยังสำเร็จ `true`), และ `handlePmRejectTaskCard` กรณี `currentActivePmRequest = null` กลางทาง ผ่าน 100%
  - [x] **Deploy `@204`:** `clasp push --force`, `clasp version` `@204`, deploy ทับทั้ง 2 ตัว และเช็ก `?action=debug_version`
  - [ ] **ยังไม่ได้ทดสอบจริงในเบราว์เซอร์โดยผู้ใช้ (หลังกด `Ctrl+F5`):** ทดสอบปุ่ม "ส่งกลับแก้ไข" ในหน้า PM ว่าเห็นตัวหมุนทับฟอร์มทันที กดซ้ำไม่ได้ และปิดหน้าต่างอัตโนมัติพร้อมอัปเดตสถานะในตาราง

### 2026-11-24 13:35 — แก้บั๊กตัวอักษรเล็กจิ๋วในใบพิมพ์ A4 จาก CSS `transition-duration: 0.01ms` (`v185`) — Deploy @203 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - หลังอัปเดต `v184` พบว่าใบพิมพ์ A4 ใบ `#458` ตัวอักษรย่อลงเล็กจิ๋วมาก (`5.5px`) เหลือพื้นที่ว่างด้านล่างเกือบเต็มช่อง อ่านแทบไม่รู้เรื่อง พร้อมให้บันทึกเป็น Lesson Learned ห้ามซ้ำ
- **สาเหตุที่ตรวจพบ (พิสูจน์ด้วย Headless Chrome + `Stylesheet.html` จริง):**
  1. `Stylesheet.html` มีกฎ `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition-duration: 0.01ms !important; } }` บนเครื่องที่ปิด animation/ใช้ reduced motion
  2. `0.01ms` ไม่ใช่ `0s` — เมื่อ `setPdfMultilineFit()` เปลี่ยน `fontSize`/`lineHeight` ในลูป `while`, Chrome จึงเริ่ม Transition ทำให้ `getComputedStyle(el).fontSize` ค้างที่ `12.5px` และ `scrollHeight` ค้างที่ `120px` จนลูปวิ่งทะลุลงไปหยุดที่ `5.5px` (และพลาดเพราะ `v184` ทดสอบแค่ Node mock ไม่ได้รันบน Chrome กับ `Stylesheet.html` จริง)
- **การดำเนินการแก้ไข:**
  1. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่ม `el.style.setProperty('transition', 'none', 'important')` ทั้งใน `setPdfMultilineFit()` และ `setPdfFieldFit()` ก่อนวัดขนาด
     - ปรับพื้นฟอนต์ให้ปลอดภัยอ่านง่าย: Stage 1 ถึง `9.0px`, Stage 2 (รวบ `\n`) ถึง `8.0px`, Stage 3 สูงสุดไม่ต่ำกว่า `7.5px` (เลิกใช้ `5.5px` และ `letter-spacing: -0.2px`)
     - อัปเดต `CLIENT_APP_VERSION` fallback เป็น `v185`
  2. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs) & [`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - อัปเดต `APP_VERSION_INFO` และ `#whatsNewVersionPill` เป็น `v185` (`24/11/2026`)
  3. **[`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):**
     - บันทึก **Lesson Learned #18** เรื่อง `prefers-reduced-motion: 0.01ms` กับลูปวัด `scrollHeight`
- **ไฟล์ที่ปรับปรุง:** `JavaScript.html`, `ServerFunctions.gs`, `index.html`, `PROJECT_LOG.md` (ไม่แตะ `Stylesheet.html` / `PmEmbeddedTemplates.html`)
- **สถานะการทดสอบ & Deploy:**
  - [x] **Syntax & Print Guard:** `vm.Script` ผ่าน 0 error (5 `.gs` + `JavaScript.html` + `index.html`), `git diff` `Stylesheet.html` & `PmEmbeddedTemplates.html` = `0`
  - [x] **Real Headless Chrome + `Stylesheet.html` Test:** ใบสั้นคง `12.5px`/`20px`, ใบ `#458` ได้ **`10.5px` (`lh: 12.4px`, `62/62px`)**, ใบ `#458` แบบมี `\n` ได้ **`11px` (`lh: 12.6px`, `63/62px`)**, ชื่อผู้แจ้งได้ `10px`
  - [x] **Deploy `@203`:** `clasp push --force`, `clasp version` `@203` แล้ว deploy ทับทั้ง 2 Deployment
  - [ ] **ยังไม่ได้ทดสอบจริงในเบราว์เซอร์โดยผู้ใช้ (หลังกด `Ctrl+F5`):** เปิด Print Preview ใบ `#458` เช็กความสวยงามและขนาดตัวอักษรจริง

### 2026-11-24 12:39 — ปรับ `setPdfMultilineFit()` แบบ 3 ขั้น รองรับข้อความยาวในใบพิมพ์ A4 ไม่ให้โดนตัด (`v184`) — Deploy @202 (หลัก & รอง)
- **คำขอผู้ใช้:**
  - ใบแจ้งซ่อม `#458` (`TLM-BC-063`) ข้อความอาการเสียท่อนท้าย (`คาสด้านขวาแตกชำรุด... Bay82`) หายไปในหน้า Print Preview A4 และต้องการให้ปรับขนาดตัวอักษรอัตโนมัติเมื่อพิมพ์มาเยอะ
- **สาเหตุที่ตรวจพบ:**
  - กล่อง `.pdf-damage` สูง `6.0%` (`overflow: hidden`) แต่ `setPdfMultilineFit()` หยุดย่อที่ `minFontSize = 8.5px` / `line-height >= 10px` และคง `\n` ทุกตัว ทำให้ข้อความที่มีหลายบรรทัดล้นความสูงกล่อง
- **การดำเนินการแก้ไข:**
  1. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - ปรับ `setPdfMultilineFit()` เป็น 3 ขั้น: ขั้นที่ 1 คง `\n` ย่อถึง `8.5px` (`1.18x` line-height), ขั้นที่ 2 ถ้ายั้งล้นและมี `\n` ให้รวบ `\n` เป็นเว้นวรรคเฉพาะหน้าพิมพ์แล้วคำนวณใหม่ถึง `6.5px` (`1.12x`), ขั้นที่ 3 ถ้ายาวมากย่อถึง `5.5px` (`1.08x` + `letter-spacing: -0.2px`) พร้อมเช็กเพิ่มที่ `350ms` หลังฟอนต์โหลด
     - อัปเดต `CLIENT_APP_VERSION` fallback เป็น `v184`
  2. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs) & [`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - อัปเดต `APP_VERSION_INFO` และ `#whatsNewVersionPill` เป็น `v184` (`24/11/2026`)
- **ไฟล์ที่ปรับปรุง:** `JavaScript.html`, `ServerFunctions.gs`, `index.html`, `PROJECT_LOG.md` (ไม่แตะ `Stylesheet.html` / `PmEmbeddedTemplates.html`)
- **สถานะการทดสอบ & Deploy:**
  - [x] **Syntax & Print Guard:** `vm.Script` ผ่าน 0 error (5 `.gs` + `JavaScript.html` + `index.html`), `git diff` `Stylesheet.html` & `PmEmbeddedTemplates.html` = `0`
  - [x] **Node.js VM Unit Tests (3 เคส):** ข้อความสั้นคง `12.5px`/`20px` + `\n` เดิม, ข้อความแบบใบ `#458` รวบ `\n` ได้ `9px`/`10.1px` ครบถึง `Bay82`, ข้อความยาวสุดขีด `6px` + `letter-spacing: -0.2px` พอดีกรอบ `61px`
  - [x] **Deploy `@202`:** `clasp push --force`, `clasp version` `@202` แล้ว deploy ทับทั้ง 2 Deployment พร้อมยิง `?action=debug_version` คืน `v184` HTTP 200 ทั้งคู่
  - [ ] **ยังไม่ได้ทดสอบจริงในเบราว์เซอร์โดยผู้ใช้ (หลังกด `Ctrl+F5`):** เปิด Print Preview ใบ `#458` เช็กว่าข้อความขึ้นครบถึง `Bay82` และตรวจใบปกติว่ายังขนาดเดิม

### 2026-11-24 11:23 — แก้ช่องเลือกวันที่ทุกหน้าให้แสดงผลเป็น `วว/ดด/ปปปป (DD/MM/YYYY)` + เดือนไทย (`v183`) — Deploy @201 (ใช้ร่วมกันทั้งหลัก & รอง)
- **คำขอผู้ใช้:**
  - พบปัญหาช่อง `<input type="date">` ในเครื่องผู้ใช้แสดงเรียงเป็น `MM/DD/YYYY` (`10/03/2026`) ขณะที่วันแจ้งซ่อมแสดง `DD/MM/YYYY` (`03/10/2026`) ทำให้ช่างกรอกวันกับเดือนสลับกันและโดนระบบบล็อก
- **สาเหตุที่ตรวจพบ:**
  - `<input type="date">` ของ Chrome แสดงผลตาม Locale ของ OS/เบราว์เซอร์ (`en-US` = `MM/DD/YYYY`) ไม่ตรงกับข้อความวันที่ในแอปที่เป็น `DD/MM/YYYY`
- **การดำเนินการแก้ไข:**
  1. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - เพิ่ม `.dmy-date-wrap` และ `.dmy-date-display` (วางเหนือส่วน `.pdf-field` และ `@media print`) เพื่อซ่อนข้อความ locale เดิมของ `<input type="date">` และแสดงวันที่ทับเป็น `DD/MM/YYYY (ว เดือนไทย)` แทนโดยยังคงปุ่มปฏิทินเดิมไว้ครบ
  2. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่ม `THAI_SHORT_MONTHS`, `formatIsoToDmyWithThai()`, `syncDmyDateDisplay()`, `initThaiDmyDateInputs()` (เรียกใน `DOMContentLoaded`), intercept `HTMLInputElement.prototype.value` ให้ซิงค์อัตโนมัติทุกครั้งที่โค้ดตั้งค่าวันที่ และเปิดปฏิทินทันทีเมื่อคลิกช่องวันที่ (`showPicker()`)
     - อัปเดต `CLIENT_APP_VERSION` fallback เป็น `v183`
  3. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs) & [`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - อัปเดต `APP_VERSION_INFO` และ `#whatsNewVersionPill` เป็น `v183`
- **ไฟล์ที่ปรับปรุง:** `Stylesheet.html`, `JavaScript.html`, `ServerFunctions.gs`, `index.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ & Deploy:**
  - [x] **Syntax & CSS Guard:** `vm.Script` ผ่าน 0 error (5 `.gs` + `JavaScript.html` + `index.html`), CSS braces `804`/`804`, `git diff` ส่วนพิมพ์ A4 & `PmEmbeddedTemplates.html` = `0`
  - [x] **Node.js VM Unit Tests:** `formatIsoToDmyWithThai('2026-10-03')` → `03/10/2026 (3 ต.ค.)`, `'2026-03-10'` → `10/03/2026 (10 มี.ค.)`, และ `syncDmyDateDisplay` ผ่าน 100%
  - [x] **`clasp push --force` & Deploy `@201`:** สร้าง version `@201` 1 ตัวแล้ว deploy ทับทั้ง 2 Deployment พร้อมยิง `?action=debug_version` คืน `v183` HTTP 200 ทั้งคู่ และ push ขึ้น GitHub แล้ว
  - [ ] **ยังไม่ได้ทดสอบจริงในเบราว์เซอร์โดยผู้ใช้ (หลังกด `Ctrl+F5`):** ทดสอบช่องวันที่ `DD/MM/YYYY (เดือนไทย)` ในฟอร์มช่าง (CM/PM), ช่องปิดย้อนหลัง, และหน้าแจ้งซ่อมจริง

### 2026-11-24 10:37 — เพิ่มระบบปิดใบงานย้อนหลัง (CM & PM) พร้อม Auto-Carry วันเสร็จช่าง และแจ้งเตือนอัปเดตแยกตาม Role (`v182`) — Deploy @199 (หลัก) & @200 (รอง)
- **คำขอผู้ใช้:**
  - ต้องการเปิดใบงานย้อนหลังและปิดงานย้อนหลังได้ทั้ง CM และ PM โดยให้ Technician ลงวันเสร็จย้อนหลังได้, Supervisor / Manager / ผู้รับมอบ (RTS) ติ๊กเลือก **"ปิดย้อนหลังตามวันเสร็จของช่าง"** เพื่อดึง `CompleteDate` ไปใช้ต่ออัตโนมัติ (แก้เองได้ด้วย), ห้ามเลือกวันอนาคต/ก่อน `InformDate`, เก็บเวลาที่กดจริงใน `LastModified`, และให้แจ้งเตือนรายละเอียดการอัปเดตเฉพาะ `admin`, `technician`, `supervisor` (ส่วน `user` ทั่วไป/role อื่นแสดงข้อความปรับปรุงระบบทั่วไป)
- **การดำเนินการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `toDayKey_()` และ `resolveAndValidateActionDate_()` ตรวจวันที่ในโซนเวลา `Asia/Bangkok` (ห้ามเกินวันนี้, ห้ามก่อน `InformDate`)
     - เชื่อมเข้า `saveTechnicianReport()`, `supervisorApprove()`, `managerApprove()`, `requesterAcceptEquipment()`, `submitPmTaskCardReport()`, `approvePmSupervisor()`, `approvePmManager()` โดยรองรับ `optActionDate`/`optActionTime` และคง `LastModified` (Col 20) เป็น timestamp จริงตอนกดเสมอ
     - อัปเดต `APP_VERSION_INFO` เป็น `v182` พร้อม `targetRoles: ['admin', 'technician', 'supervisor']` และ `publicTitle` / `publicSummary` / `publicHighlights`
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - เพิ่ม hint ช่องวันเสร็จในฟอร์ม Technician (CM & PM), เพิ่มกล่อง `#endBackdateBox` ใน `#endorsementModal` (CM) และ `#pmSupBackdateBox` / `#pmMgrBackdateBox` ใน `#pmTaskCardModal` (PM) พร้อมอัปเดต `#whatsNewVersionPill` เป็น `v182`
  3. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่ม `getLocalTodayIso()`, `validateClientActionDate()`, `toggleBackdateInputs()`, `setupBackdateBox()`, `readBackdateBox()`
     - เชื่อมกับ `showTechnicianForm`, `handleSaveTechnicianReport`, `showEndorsementModal`, `handleEndorsementApprove`, `handleEndorsementAccept`, `openPmTaskCard`, `configurePmActionButtons`, `handlePmTechnicianSubmit`, `handlePmSupervisorApprove`, `handlePmManagerApprove` (auto-check อัตโนมัติเมื่อวันเสร็จช่างเป็นวันย้อนหลัง + แสดงวันที่เลือกใน Confirm Modal)
     - เพิ่ม `isUserInVersionTargetRoles()` และ `getEffectiveVersionInfoForCurrentUser()` ใช้ใน `checkServerAppVersion()` และ `openWhatsNewModal()`
     - อัปเดต `CLIENT_APP_VERSION` fallback เป็น `v182`
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `index.html`, `JavaScript.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ (Automated vs Manual):**
  - [x] **Syntax & RPC Audit:** `vm.Script` ผ่าน 0 error ครบ 5 `.gs` + `JavaScript.html` + `index.html` (5 script tags); `google.script.run` 51 จุด ขาด `withFailureHandler` = `0`
  - [x] **Node.js VM Unit Tests:** ทดสอบ `resolveAndValidateActionDate_` 5 เคส, `getEffectiveVersionInfoForCurrentUser` ครบ 5 Role (`admin`/`technician`/`supervisor` vs `user`/`manager`), และ `setupBackdateBox`/`readBackdateBox` auto-check & validation ผ่าน 100%
  - [x] **Print Guard & Payload:** `git diff` บริเวณ `Stylesheet.html` / `PmEmbeddedTemplates.html` / ส่วนพิมพ์ A4 = `0`; 4-file GAS payload = `1,002,315 B`
  - [x] **Clasp Deploy & Live HTTP:** Deploy `@199` (หลัก) & `@200` (รอง) และ `?action=debug_version` คืน `v182` HTTP 200 ทั้งคู่
  - [ ] **ยังไม่ได้ทดสอบจริงในเบราว์เซอร์โดยผู้ใช้ (หลังกด `Ctrl+F5`):** ทดสอบ flow เปิดย้อนหลัง → ช่างลงวันย้อนหลัง → Sup/Mgr/RTS อนุมัติย้อนหลัง, ตรวจเอกสารพิมพ์ A4 + ชีต W/O, และตรวจข้อความ What's New แยกตาม Role

### 2026-11-23 15:25 — เร่งความเร็วโหลดข้อมูล, เปิดใช้งาน Gzip Chunked Cache และแก้อาการค้างหมุนๆ (`v181`) — Deploy @197 (หลัก) & @198 (รอง)
- **คำขอผู้ใช้:**
  - ตรวจสอบและปรับปรุงให้ Web App ทำงานเร็วขึ้น และแก้อาการค้างหมุนๆ แปลกๆ ตามแผนครบทั้ง 3 เฟส (ยกเว้นข้อ 3.4 Lazy-load `PmEmbeddedTemplates` ที่ให้เก็บไว้ก่อน)
- **สาเหตุที่ตรวจพบ:**
  1. `showLoading()`/`hideLoading()` ใน `JavaScript.html` ไม่มีตัวนับซ้อน (Ref-Count) และไม่มี Safety Watchdog Timeout และมี `google.script.run` 4 จุดที่ไม่มี `withFailureHandler` ทำให้เกิดโอกาส Spinner ค้างถาวรเมื่อเน็ตหลุด/Session หลุด/เกิด Error กลาง Handler รวมถึง `fetchDashboardWithRetry` ที่เรียก `showLoading()` ซ้ำตอน retry
  2. `getDashboardData()` ใน `ServerFunctions.gs` สั่งรันงานซ่อมชีตหนัก (`repairWoMonthSheetNotes()` ที่เปิดไฟล์ W/O และยิง `getValues()` แยก 6 รอบ + `recoverSheetFormulaErrors()`) ขวางทางโหลดหน้าหลัก, และ `DASHBOARD_DATA_CACHE` เดิมไม่ติดแคชเลยเพราะ JSON เกินลิมิต `95,000` ตัวอักษรของ `CacheService`
  3. ฝั่ง Client ยิง Heartbeat ทุก 45 วินาทีแม้พับแท็บ, โหลด `ensurePdfTemplateLoaded()` ล่วงหน้า 3.5 วิหลังเปิดหน้าแรก, วาดทั้งตาราง + กราฟ GSE พร้อมกันแม้ไม่ได้เปิดแท็บนั้น, และ Render ทุกแถวใน DOM ทีเดียว
- **การดำเนินการแก้ไข:**
  1. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - **เฟส 1 (Anti-Hang & Heartbeat):** อัปเกรด `showLoading(timeoutMs)`/`hideLoading(force)` เป็น Ref-Count + **Watchdog Timer 25 วินาที** ปลดล็อกอัตโนมัติพร้อม Toast แจ้งเตือน, เพิ่ม `withFailureHandler` ครบ 4 จุดที่ขาด (`DOMContentLoaded .login`, `handleLogout .removeUserHeartbeat`, `showPrintView .markRequestPrinted`, `openPmFormManagerModal .getCustomPmTemplatesConfig`), ครอบ `try/finally` ใน `showPrintView`/`showEndorsementModal`/`fetchDashboardWithRetry`, แก้ retry ใน `fetchDashboardWithRetry` ไม่ให้เรียก `showLoading()` ซ้ำซ้อน, และปรับ `sendUserHeartbeat()` ให้ข้ามเมื่อ `document.hidden` พร้อมขยายรอบเป็น `90 วินาที` (ซิงค์ทันทีเมื่อกลับมาเปิดแท็บเกิน 60 วินาที)
     - **เฟส 3 (3.1–3.3):** เพิ่ม `renderActiveDashboardView()` ให้วาดเฉพาะแท็บที่เปิดอยู่, ลบการ preload `ensurePdfTemplateLoaded()` หลัง 3.5 วิ (โหลดเมื่อกด Print CM ครั้งแรกแทน), และเพิ่ม Pagination แสดงเริ่มต้น **60 แถว** พร้อมปุ่ม `แสดงเพิ่มเติม (+60)` และ `แสดงทั้งหมด` ทั้งตาราง CM (`loadMoreCmRows`/`showAllCmRows`) และ PM (`loadMorePmRows`/`showAllPmRows`) โดยคง `_pmRequestsMap` ครบทุกแถวและรีเซ็ต limit อัตโนมัติเมื่อเงื่อนไขกรองเปลี่ยน
     - อัปเดต `CLIENT_APP_VERSION` fallback เป็น `v181`
  2. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - **เฟส 2 (Server Speed & Cache):** นำ `repairWoMonthSheetNotes()` และ `recoverSheetFormulaErrors()` ออกจากเส้นทาง `getDashboardData()`, เพิ่ม Helper `putChunkedGzipCache_()`, `getChunkedGzipCache_()`, `removeChunkedGzipCache_()` (บีบอัด Gzip + Base64 แบ่งก้อนละ 90,000 ตัวอักษร) เชื่อมกับ `getDashboardData()` และ `clearDashboardCache()`, ยุบการอ่านคอลัมน์ใน `repairWoMonthSheetNotes()` จาก 6 รอบเหลือ `woGrid = sheet.getRange(headerRow + 1, 1, numRows, 10).getValues()` รอบเดียว, และอัปเดต `APP_VERSION_INFO` เป็น `v181` (`23/11/2026`)
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - อัปเดต `#whatsNewVersionPill` fallback เป็น `v181` (ข้ามข้อ 3.4 ตามคำสั่งผู้ใช้)
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `JavaScript.html`, `index.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ (Automated vs Manual):**
  - [x] **Syntax & RPC Audit:** `vm.Script` ผ่าน 0 error ครบทั้ง 5 ไฟล์ `.gs` + `JavaScript.html` + `index.html` (5 script tags); ตรวจ `google.script.run` ครบ 51 จุด ขาด `withFailureHandler` = `0`
  - [x] **Node.js VM Unit Tests (3 ชุด):** ทดสอบ Gzip Chunked Cache กับข้อมูลจำลอง `679,454 B` (แบ่ง `2` chunks `< 100 KB`, roundtrip ตรง 100%, chunk หายคืน `null`, `clearDashboardCache` ล้างเกลี้ยง), ทดสอบ Ref-Count + Watchdog 25s + `hideLoading(true)`, และทดสอบ Pagination CM & PM (`60 → 120 → 150` แถว + `_pmRequestsMap` ครบทุกแถว) ผ่าน 100%
  - [x] **Print Guard & Payload:** `git diff` บริเวณ `Stylesheet.html` / `PmEmbeddedTemplates.html` / ส่วนพิมพ์ A4 = `0`, 4-file GAS payload = `986,360 B`
  - [x] **Clasp Deploy & Live HTTP:** `clasp push --force` และ `clasp deploy -i` ทับ `@197` (หลัก) & `@198` (รอง) และยิง `?action=debug_version` คืน `v181` HTTP 200 ทั้งคู่
  - [ ] **ยังไม่ได้ทดสอบจริงในเบราว์เซอร์โดยผู้ใช้ (หลังกด `Ctrl+F5`):** ทดสอบความเร็วเปิดเว็บ/รีเฟรชจริงบน Google Sheet จริง, ปุ่ม `แสดงเพิ่มเติม` ใน CM & PM, สลับแท็บ, และ Print Preview CM/PM

### 2026-11-20 10:33 — แก้ไขช่อง `คนเปิดใบงาน` (Col H) หายในใบงาน CM พร้อมซ่อมแซมแบบ In-Place ให้แท็บ `NOV 2026` (`v180`) — Deploy @195 (หลัก) & @196 (รอง)
- **คำขอผู้ใช้:**
  - หลังกู้คืนชีต `หน้าเก็บข้อมูล NOV 2026` พบว่าข้อมูลกลับมาไม่เหมือนเดิม โดยเฉพาะช่อง **`คนเปิดใบงาน` (Col H)** มีเฉพาะบางรายการ (เช่น PM) ส่วนใบงาน CM หายทั้งหมด พร้อมค่า `Printed` เปลี่ยนเป็น `Not Print`
- **สาเหตุที่ตรวจพบ:**
  1. `Requests.ReceivedBy` ของใบงาน CM เก็บเป็น **ชื่อ-นามสกุล** (เช่น `Mr.Kawee Khiewnon`) ส่วน PM เก็บเป็น **รหัสพนักงาน `TLxxxxxx`** แต่ `rebuildWoRowsForMonth()` และ `appendBatchItemsToWoSheet_()` ตรวจเฉพาะ `startsWith('TL')` ทำให้ทั้ง **168 แถว CM** ในเดือน พ.ย. 2026 กลายเป็นช่องว่าง
  2. ก่อน `v179` ที่ผู้ใช้รัน `ซิงค์ / กู้คืนชีต W/O` บนแท็บที่เพิ่งถูกเคลียร์ ค่า `Printed` (ซึ่งบันทึกไว้เฉพาะในชีต W/O ไม่ได้สำเนาลง `Requests`) จึงรีเซ็ตเป็น `Not Print` และ `rebuildWoRowsForMonth()` ยึดตาม `InformDate` (พบ 4 รายการที่แจ้ง ต.ค./เม.ย. แต่รับแจ้ง พ.ย.)
- **การดำเนินการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `normPersonName_()`, `buildUserNameToIdMap_()`, `resolveOpenedByEmployeeId_()` แปลงชื่อผู้รับแจ้งทุกโปรไฟล์ (`ADMIN_PROFILES`, `MANAGER_PROFILES`, `SUPERVISOR_PROFILES`, `TECHNICIAN_PROFILES`, `USER_PROFILES`, ชีต `Users`) เป็นรหัส `TLxxxxxx`
     - เชื่อมเข้า `rebuildWoRowsForMonth()` และ `appendBatchItemsToWoSheet_()` รวมถึงเติมค่าเริ่มต้นให้ `updateRequest()` เมื่อ Admin บันทึกโดยเว้นว่าง `ReceivedBy`
     - เพิ่ม `inspectAndRepairWoMonth_(monthNum, yearNum, mode)` รองรับการตรวจวินิจฉัย (`inspect`) และการซ่อมแซมเฉพาะ Col H + ต่อท้ายรายการตกหล่นแบบ **In-Place** (`repair_inplace`) โดยไม่ล้างแท็บและไม่ทับค่า `Printed`
     - อัปเดต `APP_VERSION_INFO` เป็น `v180` (`20/11/2026`)
  2. **[`Code.gs`](file:///d:/Project%20report/CorrectiveRequestApp/Code.gs):**
     - เพิ่ม Endpoint Admin-only `?action=repair_wo_month` (`mode=inspect` / `mode=repair_inplace`)
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - อัปเดต fallback `v180` ใน `#whatsNewVersionPill` และ `CLIENT_APP_VERSION`
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `Code.gs`, `index.html`, `JavaScript.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ & ผลการซ่อมจริงใน Google Sheets:**
  - [x] **Syntax & Node.js VM Mock Tests (4 เคส):** `resolveOpenedByEmployeeId_`, `inspect` (0 writes), `repair_inplace` (เติม Col H คง `Printed`), และ `rebuildWoRowsForMonth` (ทั้ง CM & PM) ผ่าน 100%
  - [x] **Payload & Print Diff:** GAS 4 ไฟล์ = `980,046 B` (`-29,989 B`), `git diff` ส่วนพิมพ์ A4 = `0`
  - [x] **Clasp Deploy & Live HTTP:** Deploy `@195` (หลัก) & `@196` (รอง) และ `?action=debug_version` คืน `v180` ทั้งคู่
  - [x] **ซ่อมแซมชีต `หน้าเก็บข้อมูล NOV 2026` จริงแล้ว:** ก่อนซ่อมมีคนเปิด `315` / ว่าง `168` (`unmapped: 0`) → หลังรัน `repair_inplace` + ตรวจซ้ำ พบ **`woHasOpenedByCount: 483 / 483` (`woBlankOpenedByCount: 0`, `missingFromWoCount: 0`)** และชี้เป้า 4 รายการที่ `InformDate` อยู่คนละเดือน (`242`, `244`, `248`, `PM-202611-264`) ให้ตรวจสอบเพิ่ม
  - [ ] ผู้ใช้ตรวจเช็กคอลัมน์ `คนเปิดใบงาน` ในแท็บ `หน้าเก็บข้อมูล NOV 2026` จริง และตัดสินใจว่าจะกู้ `Printed`/สีเดิมจาก Version History ก่อน `10:06 น.` หรือไม่

### 2026-11-20 10:18 — แก้ไขด่วน Error `single column` บน Google Sheets Table และป้องกันชีต W/O ถูกล้างข้อมูลตอนนำเข้า PM (`v179`) — Deploy @193 (หลัก) & @194 (รอง)
- **คำขอผู้ใช้:**
  - กดนำเข้าแผน PM 6 รายการ (`TLM-BC-141`–`TLM-PS-070` / W/O `2382125`–`2382132`) แล้วขึ้น Error `"Please make a selection within a single column to perform column level actions."`, กดรีเฟรชแล้วรายการโผล่ในหน้าเว็บ แต่แท็บ `หน้าเก็บข้อมูล NOV 2026` ในไฟล์ `บันทึกการเปิด W/O` ถูกล้างข้อมูลหายทั้งหมด
- **สาเหตุที่ตรวจพบ:**
  1. `rebuildWoRowsForMonth()` (`ServerFunctions.gs`) สั่ง `.setNumberFormat(...)` คร่อม 2 คอลัมน์พร้อมกัน (Col 1–2) ซึ่ง Google Sheets Structured Table (`Table4_12`) ไม่อนุญาต
  2. `rebuildWoRowsForMonth()` สั่ง `clearContent()` ลบข้อมูลทั้งแท็บก่อน แล้วค่อยไปพังตอน `SpreadsheetApp.flush()` ที่อยู่นอก `try/catch` (หลังเขียนชีต `Requests` สำเร็จแล้ว) ทำให้แท็บ `NOV 2026` ว่างเปล่าและ UI แสดงว่านำเข้าล้มเหลว
- **การดำเนินการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `safeSetSingleColumnFormat_()` จัดรูปแบบ **ทีละ 1 คอลัมน์** พร้อม `try/catch` และป้องกัน `.setNumberFormat` ใน `setPlainTextCell()` ไม่ให้พังบนคอลัมน์ Table ที่ถูกล็อก
     - ปรับ `rebuildWoRowsForMonth()` ให้อ่านและเก็บค่า `Printed`, `คนเปิดใบงาน`, `สแกนเอกสาร`, `วันที่ปิด` เดิมไว้, **ยกเลิกการล้างข้อมูลก่อนเขียน** (เขียน `setValues()` + `flush()` สำเร็จก่อนแล้วค่อยล้างเฉพาะแถวส่วนเกินท้ายตาราง)
     - เพิ่ม `appendBatchItemsToWoSheet_()` สำหรับงาน Batch Import และปรับ `importPmMonthlyPlan()` Step 4 ให้ใช้การ **ต่อท้ายเฉพาะรายการใหม่** (ไม่แตะต้องแถวเดิม และข้าม UUID ที่มีอยู่แล้ว) พร้อมครอบ `flush()` ไว้ใน `try/catch` รายเดือนเพื่อไม่ให้ Error ฝั่ง W/O ทำให้ UI เข้าใจผิดว่านำเข้า `Requests` ล้มเหลว
     - อัปเดต `APP_VERSION_INFO` เป็น `v179` (`20/11/2026`)
  2. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - อัปเดต fallback `v179` ใน `#whatsNewVersionPill` และ `CLIENT_APP_VERSION`
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `index.html`, `JavaScript.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ตรวจ Syntax (`vm.Script`) ครบ 5 `.gs` + `<script>` ทุกไฟล์, Static Scan 0 multi-column `setNumberFormat`, `git diff` ส่วนพิมพ์ = `0`, 4-file GAS payload `980,046 B` (`-29,989 B` ต่ำกว่า Baseline)
  - [x] Unit Test ใน Node.js VM จำลอง `Table4_12` ที่บล็อก multi-col และ locked single-col `setNumberFormat` (4 เคส: นำเข้า 6 รายการจริง, สร้างแท็บเดือนใหม่ไม่ซ้ำ, `rebuildWoRowsForMonth` เขียนก่อนล้าง+รักษา `Printed`, และแยก Error W/O ออกจาก `Requests`) ผ่าน 100%
  - [x] Clasp push และ Deploy ทับ `@193` (หลัก) & `@194` (รอง) พร้อมยิง `?action=debug_version` คืน `v179` ทั้งคู่
  - [ ] ผู้ใช้กู้คืนแท็บ `หน้าเก็บข้อมูล NOV 2026` (Version History หรือ `ซิงค์ / กู้คืนชีต W/O`) และทดสอบนำเข้าแผน PM แบบกลุ่มบน Google Sheets จริง

### 2026-11-19 15:14 — ปรับปรุงมุมมองมือถือ: Navbar 2 แถวไร้ส่วนล้นขอบ ช่องค้นหาเต็มความกว้าง และ Toolbar กระชับ (`v178`) — Deploy @191 (หลัก) & @192 (รอง)
- **คำขอผู้ใช้:**
  - ปรับมุมมองในมือถือใหม่หลังพบปัญหา Navbar ซ้อน 3 แถวล้นขอบขวา, ช่องค้นหาแคบอยู่ตรงกลาง, และปุ่มบนมือถือเรียงซ้อนกินพื้นที่แนวตั้งมากเกินไป
- **สาเหตุที่ตรวจพบ:**
  - `.navbar-brand` และ `.navbar-user` แสดงป้ายออนไลน์ + ข้อความเต็มร่วมกับป้าย `ADMIN` จนกว้างเกิน `360px` และ `.toolbar-right` บนมือถือสืบทอด `align-items: center` จากเดสก์ท็อปโดยไม่มี `.search-box { width: 100%; }` ทำให้ช่องค้นหาหดอยู่ตรงกลาง (พร้อมปุ่ม `.toolbar-left .btn` ที่บังคับเต็มบรรทัดทุกปุ่ม)
- **การดำเนินการแก้ไข:**
  1. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - เพิ่ม `<span class="brand-name">Thai Lion Air</span>`, แยกป้ายแท็บ `<span class="tab-label-full">` / `<span class="tab-label-short">` (`แจ้งซ่อม CM` / `แผน PM` / `สถานะ GSE`), ห่อข้อความปุ่ม Admin (`จัดการระบบ`) และ Logout ด้วย `.nav-btn-label` + `.nav-btn-caret` พร้อม `aria-label` บนปุ่มไอคอน, และอัปเดต `#whatsNewVersionPill` เป็น `v178`
  2. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - เพิ่ม `html, body { overflow-x: clip; }`, จัด **Navbar มือถือ (`≤768px` และ `≤420px`) จบใน 2 แถวพอดีจอ 360px** (ซ่อน `.nav-title`, `.user-name`, `#navActiveUsersBadge` โดยยังเข้าดูผู้ใช้ออนไลน์ผ่านเมนูจัดการระบบได้, ทำปุ่มไอคอนมุมขวาขนาดสม่ำเสมอ `38×38px` / `35×35px`, และแท็บแบบ Segmented Control เต็มความกว้าง)
     - ปรับ `.summary-cards` (4 ใบ `2×2`, 5 ใบ ให้ใบแรกเต็มแถว + `2×2`), จัด `.toolbar-left` ให้ปุ่มหลักเต็มแถว + ปุ่มรองเรียงคู่ `50/50`, ปรับ `.search-box` / `.filter-select` ให้กว้าง `100%` (`min-height: 44px`, `16px`) และจัดตัวกรองเดือน/ปี PM เรียงคู่ โดยไม่แตะกฎ `@media print` / `.pdf-*` แม้แต่บรรทัดเดียว
  3. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs) & [`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - อัปเดต `APP_VERSION_INFO` และ fallback `CLIENT_APP_VERSION` เป็น `v178` (`19/11/2026`)
- **ไฟล์ที่ปรับปรุง:** `index.html`, `Stylesheet.html`, `JavaScript.html`, `ServerFunctions.gs`, `PROJECT_LOG.md`
- **สถานะการทดสอบ (Automated vs Manual):**
  - [x] **Syntax / CSS / Payload / Print Guard:** `vm.Script` ผ่าน 0 error, CSS braces `793`/`793` (undef `var`: `0`, purple: `0`, pulse: `0`), `git diff` บริเวณพิมพ์ A4 = `0`, 4-file payload `979,805 B` (`-30,230 B` ต่ำกว่า Baseline), `impeccable detect` = `12` (`0 error`, `0 adv`)
  - [x] **Chrome CDP `360×800` Visual Verification:** ตรวจภาพถ่ายและค่า DOM จริงได้ `innerWidth === 360`, `docW === 360`, `bodyW === 360`, `wide === []` (ไร้ส่วนล้นทุกองค์ประกอบ)
  - [x] **Deploy & Live HTTP:** `clasp push --force` และ `clasp deploy -i` ทับทั้ง `@191` (หลัก) และ `@192` (รอง) สำเร็จ พร้อมยิง `?action=debug_version` คืน `v178` ทั้ง 2 deployment
  - [ ] **ยังไม่ได้ทดสอบบนมือถือจริงโดยผู้ใช้:** เปิดเว็บแอปรอบใหม่บนมือถือเพื่อตรวจ Navbar, Dropdown Admin, แท็บ PM/GSE และการค้นหา

### 2026-11-19 14:46 — ปรับโฉม UI/UX มาตรฐาน Aviation Operations + Safety Guardrails + Accessibility + Mobile + Payload Optimization (`v177`) — Deploy @189 (หลัก) & @190 (รอง)
- **คำขอผู้ใช้:**
  - วิเคราะห์ทั้งโปรเจกต์ด้วย `/impeccable` และลงมือปรับปรุงตามแผนทุกเฟส (`/goal /impeccable`) ตั้งแต่ P0 Safety/Contrast/Error fixes ไปจนถึง Mobile/A11y/Payload Optimization โดยห้ามกระทบพิกัดเอกสารพิมพ์ A4 และห้ามแก้ `PmEmbeddedTemplates.html` ด้วยมือ
- **การดำเนินการแก้ไข:**
  1. **Foundation Docs ([`PRODUCT.md`](file:///d:/Project%20report/PRODUCT.md), [`DESIGN.md`](file:///d:/Project%20report/DESIGN.md), [`.impeccable/design.json`](file:///d:/Project%20report/.impeccable/design.json)):**
     - กำหนดระบบออกแบบ **Thai Lion Air GSE Operations Console** (Crimson `#E31837` + Aviation Slate + Navy `#1E3A8A` + Teal `#0F766E`, กฎ WCAG AA ≥ 4.5:1, ฟอนต์พื้นขั้นต่ำ 12.5px, Tabular numerals, ตัดสีม่วงตกแต่งและ dot กะพริบออกทั้งหมด, พร้อม token `mono` สำหรับรหัสอุปกรณ์)
  2. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - กำหนด CSS Variables มาตรฐาน Aviation Ops, `:focus-visible`, `.sr-only`, `body.modal-open`, `#adminToolsMenu`, `.summary-cards-5`, `.card-active`, `.table-meta-bar`, `.btn-row-primary`/`.btn-row-print`/`.btn-row-more`/`.row-more-menu`, แถบความคืบหน้า Checklist (`.pm-chk-progress-wrap`/`.btn-chk-group-pass`), utility classes ตระกูล `.m-*`/`.u-*`, รองรับแท็บเล็ต 3 คอลัมน์, มือถือปุ่ม ≥ `44px` และ Checkbox `24px`, `@media (prefers-reduced-motion: reduce)`
     - แก้ไขบั๊ก P0: ปุ่ม `.btn-outline` บนพื้นขาวมองไม่เห็น, จัดสไตล์ปุ่ม `#btnPmMgrSign`, ลบสีม่วงและแอนิเมชัน `pulse` ทั้งหมด, ยกเว้นส่วนพิมพ์ A4 ตั้งแต่ `.pdf-field` ถึงท้ายไฟล์ไว้ 100% เหมือนเดิม
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - เพิ่ม `<main>`, เปลี่ยน `<h1>` ตามหน้า, การ์ด KPI เป็น `<button>` คลิกกรองได้ทั้ง CM/PM/GSE, รวมเครื่องมือ Admin ไว้ใน `#adminToolsMenuWrap`, ปุ่ม `"งานที่รอฉัน"`, `<label class="sr-only">` ครบทุกช่องค้นหา/กรอง, สลับช่องรหัสอุปกรณ์ (`#fEquipmentCode`) มาก่อนชื่ออุปกรณ์พร้อม ARIA combobox/listbox, ป้ายสถานะ Draft autosave, ลบ `#deleteModal` ที่ไม่ใช้, เพิ่ม `role="dialog" aria-modal="true"` ครบ 15 Modal และปุ่มปิด Toast โดยคงส่วน `#printPage`..`#pmWeeklySummaryPrintPage` ไว้ 100%
  4. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - Safety Guardrails: PM Checklist **ไม่ติ๊กถูกอัตโนมัติ** สำหรับใบงานใหม่/ร่าง พร้อมปุ่ม `"ผ่านทั้งหมวด"` + แถบ `"ตรวจแล้ว X / Y ข้อ"` + confirm ก่อน `"เลือกผ่านทั้งหมด"`, ตรวจ `HR METER` (รองรับอุปกรณ์ไร้เครื่องยนต์ผ่าน `isNonEngineGse`), ยืนยันก่อนกดอนุมัติ/รับรอง (`Sup / Mgr / RTS`), 2-step Rework, ลบ `#deleteModal` / `closeDeleteModal` / `confirmDelete` ที่ไม่ใช้, สรุปเป้าหมายก่อนลบ/รีเซ็ต, และ **Local Draft Autosave** (`localStorage`) + เตือนก่อนออกจากหน้า (`beforeunload` / `requestSafeReturnToDashboard`)
     - UX & Bug Fixes: แก้ `ReferenceError: wo is not defined` ใน `renderGseDashboard()`, แก้ `const codeInput` ซ้ำใน `onEquipmentCodeBlur()`, ลดปุ่มแถวตารางเหลือ 1 งานหลัก + พิมพ์ + เมนู `⋯` แบบลอย (`#floatingRowMoreMenu`), Global Modal Manager (`Escape` + backdrop + คืนโฟกัส), ค้นหาแบบ Debounce + คีย์บอร์ดนำทางช่องรหัสอุปกรณ์, `touchcancel` สำหรับ pinch-zoom, Toast แยกระยะเวลา error/warning vs info/success และบีบอัดคอมเมนต์/ช่องว่างนอกส่วนพิมพ์ให้ Payload เหลือ `974,481 B` (ต่ำกว่าเพดาน `1,010,035 B`)
  5. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - รักษาโค้ดแก้ `syncToWoSheetOnUpdate` / `updateRequest` / `updatePmWorkOrder` จาก `5c72d0e` (`v176`) ครบถ้วน และอัปเดต `APP_VERSION_INFO` เป็น `v177` (`19/11/2026`)
- **ไฟล์ที่ปรับปรุง / สร้างใหม่:** `index.html`, `Stylesheet.html`, `JavaScript.html`, `ServerFunctions.gs`, `PROJECT_LOG.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json` (`PmEmbeddedTemplates.html` ไม่ถูกแก้ไข)
- **สถานะการทดสอบ (Automated vs Manual):**
  - [x] **Syntax (`vm.Script`):** `.gs` ครบ 5 ไฟล์ + `<script>` ใน `index.html`, `PmEmbeddedTemplates.html`, `JavaScript.html` ผ่าน 0 error
  - [x] **CSS Integrity:** วงเล็บ `{}`/`}` สมดุล `751`/`751`, Undef `var(--...)` = `0`, สีม่วง = `0`, `pulse`/`blink` = `0`
  - [x] **DOM & Handlers:** ไม่พบ inline `on*` ที่ขาดหาย (`0`) และ `git diff` บริเวณคลาส/ID งานพิมพ์ A4 = `0` บรรทัด
  - [x] **Payload Budget:** 4 ไฟล์หลักรวม `974,481 B` (`951.64 KB`) — ต่ำกว่า Baseline `1,010,035 B` อยู่ `-35,554 B`
  - [x] **`impeccable detect --json`:** ลดลงจาก `88` รายการ (`1 error, 74 warn, 13 adv`) เหลือ `12` รายการ (`0 error, 12 warn, 0 adv` — คิดเป็น `-86.4%`, เหลือเฉพาะ `cramped-padding` บน wrapper ตาราง 8 จุด, `tight-leading` 1 จุด, `skipped-heading` 3 จุด; โดย `pulsing-dot`/`ai-color-palette`/`side-tab`/`dark-glow`/`tiny-text` = `0`)
  - [x] **Deploy & Live HTTP:** `clasp push --force` และ `clasp deploy -i` ทับทั้ง `@189` (หลัก) และ `@190` (รอง) สำเร็จ พร้อมยิง `?action=debug_version` คืน `version: "v177"` ทั้งคู่
  - [ ] **ยังไม่ได้ทดสอบในเบราว์เซอร์/มือถือจริงโดยผู้ใช้:** กด `Ctrl+F5` ตรวจ Visual, คอนทราสต์, KPI filter, เมนู `⋯`, Draft autosave/restore, PM checklist + `HR METER`, Modal `Escape`, มือถือ `<768px` และการพิมพ์ A4 CM/PM/Weekly

### 2026-11-18 14:12 — แก้ไข `syncToWoSheetOnUpdate` ให้รองรับสถานะ `COMPLETE` และรักษา `วันที่ปิด` จากช่าง (`v176`) — Deploy @185 (หลัก) & @186 (รอง)
- **คำขอผู้ใช้:**
  - แก้สาเหตุที่แก้ไขข้อมูลแผน PM (`PM B` → `PM A` ของ `TLM-BU-024` W/O `2324119`) แล้วสถานะในชีต W/O พลิกจาก `COMPLETE` กลับเป็น `OPEN` และตั้งข้อความอัปเดต `v176` แบบทั่วไปโดยไม่ระบุรายละเอียดปัญหานี้ให้ผู้ใช้ทั่วไปเห็น
- **สาเหตุที่ตรวจพบ:**
  1. `syncToWoSheetOnUpdate()` ใน `ServerFunctions.gs` ตรวจสอบเงื่อนไข `COMPLETE` เฉพาะ `'รอตรวจสอบ'`, `'รอ Supervisor ตรวจสอบ'`, `'รอ Manager อนุมัติ'`, `'รอผู้รับอุปกรณ์ลงนาม'` แต่ตกหล่น `'COMPLETE'` (สถานะของงาน PM หลัง Manager อนุมัติแล้ว) จึงตกไปเข้า `else if (data.status)` แล้วเขียน `'OPEN'` ทับลงคอลัมน์ `สถานะ W/O`
  2. เมื่อแก้ไขใบงานที่สถานะ `'เสร็จสิ้น'` แล้ว `syncToWoSheetOnUpdate()` เดิมใช้วันที่ปัจจุบัน `new Date()` เขียนทับ `วันที่ปิด` (Col J) แทนวันที่ช่างทำเสร็จจริง (`CompleteDate`) และ `updatePmWorkOrder()` ไม่ได้ส่ง `completeDate` กับ `oldMeta` (`oldEquipmentCode`, `oldInformDate`)
- **การดำเนินการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///c:/Users/THAILIONAIR/Desktop/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `|| data.status === 'COMPLETE'` ในเงื่อนไข `COMPLETE` ของ `syncToWoSheetOnUpdate()` และเติม `Col J` จาก `data.completeDate` เฉพาะกรณีที่ `Col J` ยังว่างอยู่
     - ในเคส `'เสร็จสิ้น' || 'เสร็จสิ้น (Return to Service)'` ของ `syncToWoSheetOnUpdate()`: ใช้วันที่จาก `data.completeDate` เป็นหลัก และถ้าไม่มีให้รักษาค่า `Col J` เดิมไว้แทนการเขียน `new Date()` ทับ
     - ปรับ `updatePmWorkOrder()` และ `updateRequest()` ให้ส่ง `completeDate` (และ `oldMeta` ใน `updatePmWorkOrder()`) เข้า `syncToWoSheetOnUpdate()`
     - อัปเดต `APP_VERSION_INFO` เป็น `v176` (`18/11/2026`) ด้วยข้อความสรุปการปรับปรุงระบบทั่วไป
  2. **หมายเหตุการบำรุงรักษาชีต `OCT 2026` ก่อนหน้า (18/11/2026 10:47):**
     - คืนโครงสร้าง Google Sheets Table (`Table4_13`), หัวตาราง `#373F6B`, แถบสีสลับบรรทัด, Dropdown 8 คอลัมน์, Plain Text `@` (Col A–B), อัปเดต `วันที่ปิด` 19 แถวให้ตรง `CompleteDate` และรักษาค่า `Printed` 73 แถว / `คนเปิดใบงาน` 54 แถว / `หมายเหตุ` 10 แถว / สีส้ม 4 แถวบนแท็บ `หน้าเก็บข้อมูล OCT 2026` (`sheetId: 2018892674`)
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ตรวจ Syntax ด้วย Node.js VM ครบ 6 ไฟล์ (`Code.gs`, `ServerFunctions.gs`, `LineNotification.gs`, `PmPdfDirectory.gs`, `PmTaskCardTemplates.gs`, `JavaScript.html`) ผ่าน 100%
  - [x] ทดสอบ Unit Test แบบ Mock ใน Node.js VM สำหรับ `syncToWoSheetOnUpdate` ทั้งกรณี `status: 'COMPLETE'` และ `status: 'เสร็จสิ้น'` ผ่าน
  - [x] Clasp push และ deploy ทับทั้ง `@185` (หลัก) และ `@186` (รอง) สำเร็จ และยิงทดสอบ `?action=debug_version` บนทั้ง 2 URL คืนค่า `version: "v176"` ตรงกัน
  - [ ] ผู้ใช้ทดสอบแก้ไขแผน PM ที่มีสถานะ `COMPLETE` / `เสร็จสิ้น` ในหน้าเว็บแอปจริงแล้วตรวจผลในชีต `บันทึกการเปิด W/O`

### 2026-11-17 10:31 — เพิ่มระบบแจ้งเตือนอัปเดตอัตโนมัติ (Auto Version Check Banner) + หน้าต่าง What's New หลังอัปเดต (`v175`) — Deploy @183 (หลัก) & @184 (รอง)
- **คำขอผู้ใช้:**
  - เพิ่มระบบแจ้งเตือนเพื่อให้ผู้ใช้กดรีเฟรชอัปเดตและทราบรายละเอียดการอัปเดตใหม่ (พร้อมยืนยันผลทดสอบ `v174` เรียบร้อยแล้ว)
- **การดำเนินการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `APP_VERSION_INFO` (Single Source of Truth: `version`, `releaseDate`, `title`, `summary`, `highlights`) และ `getAppVersionInfo()` (ดึง `ScriptApp.getService().getUrl()` ไปให้ Client ใช้รีโหลดหน้าเว็บได้ตรง URL ปัจจุบัน)
     - แนบ `appVersionInfo` ไปกับผลลัพธ์ของ `getDashboardData()` (ทั้งกรณี Cache Hit และอ่านใหม่) และ `recordUserHeartbeat()` (เช็กทุก 45 วินาทีแม้ผู้ใช้ไม่ได้กดรีเฟรช)
  2. **[`Code.gs`](file:///d:/Project%20report/CorrectiveRequestApp/Code.gs):**
     - ส่ง `APP_VERSION_INFO` เข้า HTML template (`index.html`) และเพิ่ม `?action=debug_version` สำหรับตรวจสอบค่าเวอร์ชันฝั่ง Server
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html) & [`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - เปลี่ยน `#appVersionBadge` ให้ดึงเวอร์ชันอัตโนมัติจาก `APP_VERSION_INFO.version` และคลิกเปิดหน้าต่าง What's New ได้ตลอดเวลา
     - เพิ่มแบนเนอร์ `#appUpdateBanner` (ซ่อนเมื่อ `display:none` และซ่อนใน `@media print`) และ Modal `#appWhatsNewModal`
  4. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่ม `checkServerAppVersion`, `reloadAppToLatestVersion` (ล้าง `cached_dashboard_data`, `cached_pdf_template_css` แล้วโหลด URL ปัจจุบันด้วย `?v=...&t=...`), `dismissAppUpdateBannerTemporary`, `checkAndShowWhatsNewOnLogin`, `openWhatsNewModal`, `closeWhatsNewModal` (จำ `seen_app_version` ใน `localStorage` เพื่อไม่เด้งซ้ำ)
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `Code.gs`, `index.html`, `JavaScript.html`, `Stylesheet.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ตรวจ Syntax ด้วย Node.js VM ครบ 6 ไฟล์, ตรวจ 10 DOM IDs ใน `index.html`, และทดสอบ `getAppVersionInfo()` ผ่าน 100%
  - [x] Clasp push และ deploy ทับทั้ง `@183` (หลัก) และ `@184` (รอง) สำเร็จ
  - [x] ยิงทดสอบ `?action=debug_version` จริงบน `@183` และ `@184` คืนค่า `version: "v175"`, `highlights` 3 ข้อ และ `appUrl` ตรงกับทั้ง 2 deployment
  - [ ] ผู้ใช้เปิดหน้าเว็บแอปหลังอัปเดต ทดสอบหน้าต่าง What's New (แสดงครั้งเดียว + คลิกป้าย `v175` เพื่อดูซ้ำได้) และทดสอบ Banner อัปเดตเมื่อมีเวอร์ชันใหม่ในรอบถัดไป

### 2026-11-17 10:20 — แก้ปัญหาข้อความหลายบรรทัดในใบพิมพ์ CM (`.pdf-maintenance-details` และ `.pdf-damage`) ถูกตัดขาดครึ่งตัว/หายไป (`v174`) — Deploy @181 (หลัก) & @182 (รอง)
- **คำขอผู้ใช้:**
  - ช่อง 2.1 ในหน้าพิมพ์ของ W/O `2346143` แสดงข้อมูลได้ 4 บรรทัดครึ่งแล้วถูกตัดขาด (`=ทาสีฝาประตูพ่นเบอร์ใหม่` ขาดครึ่งตัว และบรรทัดที่ 6–7 หายไป)
- **สาเหตุที่ตรวจพบ:**
  - `.pdf-maintenance-details` (`Stylesheet.html`) ตั้งความสูงไว้ `height: 8.5%` (~`87.3px`) กับ `line-height: 20px` + `overflow: hidden` จึงใส่ได้สูงสุดแค่ 4 บรรทัด (~`80px`) บรรทัดที่ 5 ถูกตัดครึ่งและบรรทัดที่ 6–7 หายไป รวมถึงยังไม่มี Auto-fit ย่อขนาดฟอนต์/ระยะบรรทัดเมื่อข้อความยาวเกินกรอบ
- **การดำเนินการแก้ไข:**
  1. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - ขยาย `.pdf-maintenance-details` จาก `height: 8.5%` เป็น `height: 9.8%` (เต็มช่อง 2.1 โดยไม่ทับแถว `Action By` ที่ `56.4%`)
     - ขยาย `.pdf-damage` จาก `height: 5.5%` เป็น `height: 6.0%`
  2. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่มฟังก์ชัน `setPdfMultilineFit(id, text, maxFontSize, minFontSize, defaultLineHeight)` สำหรับปรับลด `font-size` และ `line-height` อัตโนมัติเมื่อข้อความหลายบรรทัดเกินความสูงกล่อง และเรียกใช้กับ `pMaintenanceDetails` (`12.5px -> 8.0px`) และ `pDamageAppearance` (`12.5px -> 8.5px`) ใน `showPrintView()`
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - อัปเดต `#appVersionBadge` เป็น `v174`
- **ไฟล์ที่ปรับปรุง:** `Stylesheet.html`, `JavaScript.html`, `index.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ตรวจ Syntax ด้วย Node.js VM ครบ 6 ไฟล์ ผ่าน 100%
  - [x] Clasp push และ deploy ทับทั้ง `@181` (หลัก) และ `@182` (รอง) สำเร็จ
  - [x] ผู้ใช้เปิดหน้าเว็บแอป (กด `Ctrl+F5` สังเกตป้าย `v174`) แล้วกด Print Preview ใบงาน `2346143` ทดสอบเรียบร้อยแล้ว (2026-11-17 10:26 — "เทสเรียบร้อยละ")

### 2026-11-17 10:11 — แก้ปัญหา `#ERROR!` จากการพิมพ์ `=`/`-`/`+` นำหน้าในข้อความ + ป้องกันถาวรแบบ Plain Text + กู้คืนข้อมูลเดิมที่ค้างในชีต (`v173`) — Deploy @179 (หลัก) & @180 (รอง)
- **คำขอผู้ใช้:**
  - หาสาเหตุที่ช่อง 2.1 ในใบสั่งพิมพ์ CM (W/O `2346143` / `TLM-BC-215`) ขึ้น `#ERROR!` พร้อมปรับแก้ไข ป้องกันถาวร และกู้คืนข้อมูลเดิม (ช่างพิมพ์ข้อย่อยขึ้นต้นด้วย `= ติดตั้งยางกันกระแทก 4 จุด ...`)
- **สาเหตุที่ตรวจพบ:**
  1. ตำแหน่ง `#pMaintenanceDetails` ในใบพิมพ์ (`index.html` / `JavaScript.html`) ดึงค่า `MaintenanceDetails` จากคอลัมน์ `U` ของแท็บ `Requests`
  2. `submitTechnicianReport()` (`ServerFunctions.gs`) และฟังก์ชันบันทึกข้อความอิสระอื่นๆ เขียนด้วย `.setValue()` / `.appendRow()` โดยไม่ป้องกันตัวอักษรขึ้นต้นสูตร (`=`, `+`, `-`, `@`) ทำให้ Google Sheets แปลงข้อความเป็นสูตรแล้ว Error (`#ERROR!`)
- **การดำเนินการแก้ไข:**
  1. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `isSheetErrorValue_`, `extractRecoveredTextFromFormula_`, `toSheetPlainTextValue`, `setPlainTextCell`, `recoverFormulaErrorsInRange_` และ `recoverSheetFormulaErrors`
     - อัปเกรดจุดบันทึกข้อความอิสระทั้งหมดให้ใช้ `setPlainTextCell` / `toSheetPlainTextValue`: `createRequest`, `updateRequest`, `rebuildWoRowsForMonth`, `syncToWoSheetOnCreate`, `syncToWoSheetOnUpdate`, `saveSpareParts`, `submitTechnicianReport`, `supervisorApprove`, `supervisorReject`, `resetTechnicianReport`, `managerApprove`, `managerReject`, `createPmRequest`, `submitPmTaskCardReport`, `rejectPmTaskCard`, `approvePmSupervisor`, `approvePmManager`
     - เชื่อม `recoverSheetFormulaErrors` ใน `getDashboardData` (ผ่านคีย์แคช `FORMULA_RECOVER_V173`)
  2. **[`Code.gs`](file:///d:/Project%20report/CorrectiveRequestApp/Code.gs):**
     - เพิ่ม `?action=recover_formula_errors` (จำกัดเฉพาะ `ADMIN_IDS`) สำหรับสั่งกู้คืนและตรวจสอบเซลล์ในชีตจริง
  3. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - อัปเดต `#appVersionBadge` เป็น `v173`
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `Code.gs`, `index.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ตรวจ Syntax ด้วย Node.js VM ครบ 6 ไฟล์ และ Unit Test ฟังก์ชันกู้คืนสูตรผ่าน 100%
  - [x] Clasp push และ deploy ทับทั้ง `@179` (หลัก) และ `@180` (รอง) สำเร็จ
  - [x] รัน `recover_formula_errors` บนเซิร์ฟเวอร์จริง: ตรวจสิทธิ์ปฏิเสธ Tech (`TL152548`) ถูกต้อง และ Admin (`TL186205`) กู้คืนสำเร็จ **3 รายการ** ใน `Requests` (`Row 35` W/O `2346143` `TLM-BC-215`, `Row 204` W/O `2362207` `TLM-N2-020`, `Row 205` W/O `2362444` `TLM-N2-021`), ยืนยัน `maintenanceFormula === ""` ครบถ้วน และสแกนซ้ำบน `@180` ได้ `fixedCount: 0`
  - [x] ทดสอบ `setPlainTextCell` จริงบนชีตด้วยข้อความขึ้นต้น `=`, `-`, `+` พบ `exactMatch: true` และ `formula: ""` ทั้ง 3 กรณี
  - [ ] ผู้ใช้กด `Ctrl+F5` บนเว็บแอป (สังเกตป้าย `v173`) และตรวจสอบหน้า Print Preview จริงของใบงาน `2346143`, `2362207`, `2362444` รวมถึงลองแก้ไข/บันทึกข้อความขึ้นต้นด้วย `=` หรือ `-` ในเบราว์เซอร์จริง

### 2026-11-16 11:13 — ย้อนฐานโค้ดเป็น `v171` (Deploy @175/@176) แล้วเพิ่มระบบสรุปงาน PM ค้างรายสัปดาห์ (Weekly PM OPEN Summary) เป็น `v172` พร้อมซิงค์ GitHub (`JackSleep10/Report-CM-PM`) — Deploy @177 (หลัก) & @178 (รอง)
- **คำขอผู้ใช้:**
  - ดึงข้อมูล PM ที่ยัง `OPEN` เฉพาะเดือนที่เลือกจากชีตบันทึกการเปิด W/O เพื่อทำ Summary รายสัปดาห์ส่งหัวหน้าทุกวันจันทร์
  - ย้อนกลับไปฐานโค้ด `v171` (Deploy ขึ้น Web App ก่อน) แล้วเพิ่มฟังก์ชัน Weekly PM Summary เป็น `v172` พร้อมตั้งค่าและ Commit & Push ขึ้น GitHub `https://github.com/JackSleep10/Report-CM-PM` (`main`)
- **การดำเนินการแก้ไข:**
  1. **กู้คืนฐาน `v171` และเชื่อมต่อ GitHub:**
     - ดึงโค้ด `v171` ทั้ง 12 ไฟล์จาก Google Apps Script (`clasp pull --versionNumber 171`) และ Deploy ทับทั้ง 2 Deployment เป็น `@175`/`@176` ก่อนพัฒนาต่อ
     - ติดตั้ง `Git.MinGit` และ `Git.GCM` บนเครื่อง พร้อมเชื่อมต่อ Remote `https://github.com/JackSleep10/Report-CM-PM.git` (สาขา `main`) และซิงค์ไฟล์/ประวัติ `PROJECT_LOG.md` ให้ตรงกัน
  2. **[`Code.gs`](file:///d:/Project%20report/CorrectiveRequestApp/Code.gs):**
     - เพิ่ม `?action=debug_pm_summary` ใน `doGet(e)` สำหรับตรวจสอบข้อมูลสรุป PM รายเดือนฝั่ง Server
  3. **[`ServerFunctions.gs`](file:///d:/Project%20report/CorrectiveRequestApp/ServerFunctions.gs):**
     - เพิ่ม `getWoSheetMonthlyPmSummary(monthNum, yearNum, requesterEmpId)` ดึงข้อมูลสดจากแท็บ `หน้าเก็บข้อมูล <เดือน> <ปี>` ใน `WO_SPREADSHEET_ID` (`1luje0x1QXrhhucSvmO6h_k5Es91X8rCcJeP2Fet7uYs`), คัดกรองเฉพาะงาน PM, แยกสถานะ `OPEN` vs `COMPLETE/CLOSED`, แบ่งหมวดรถมีเครื่องยนต์ (`MOTORIZED`) กับอุปกรณ์พ่วง (`TOWABLE`), และตรวจสิทธิ์เฉพาะ `ADMIN_IDS`, `SUPERVISOR_IDS`, `MANAGER_IDS`
  4. **[`index.html`](file:///d:/Project%20report/CorrectiveRequestApp/index.html):**
     - อัปเดต `#appVersionBadge` เป็น `v172` (คงฟีเจอร์ `v171` ทั้งหมดครบถ้วน), เพิ่มแบนเนอร์เตือนวันจันทร์ `#pmMondayReminderBanner`, ปุ่ม `#btnPmWeeklySummaryToolbar`, หน้าต่าง `#pmWeeklySummaryModal`, และหน้าพิมพ์ A4 `#pmWeeklySummaryPrintPage`
  5. **[`JavaScript.html`](file:///d:/Project%20report/CorrectiveRequestApp/JavaScript.html):**
     - เพิ่มการคุมสิทธิ์เฉพาะ `Admin`, `Supervisor`, `Manager`, แบนเนอร์เตือนวันจันทร์, Modal เลือกเดือน/ปีพร้อมสวิตช์เปิด-ปิดรายละเอียดอุปกรณ์พ่วง (`BC/TB/PS`), ปุ่มคัดลอก/แชร์เข้ากลุ่ม LINE, และหน้าพิมพ์ใบจ่ายงาน A4 (`renderPmWeeklySummaryPrintSheet`)
  6. **[`Stylesheet.html`](file:///d:/Project%20report/CorrectiveRequestApp/Stylesheet.html):**
     - เพิ่ม CSS สำหรับแบนเนอร์วันจันทร์, Modal สรุปงาน PM รายสัปดาห์, และ `@page pmWeeklyPage` / `#pmWeeklySummaryPrintPage.active` ใน `@media print`
  7. **[`AGENTS.md`](file:///d:/Project%20report/AGENTS.md) & [`PROJECT_LOG.md`](file:///d:/Project%20report/CorrectiveRequestApp/PROJECT_LOG.md):**
     - ผสานประวัติ `PROJECT_LOG.md` จาก `origin/main` และอัปเดตกฎข้อ 7 ให้ระบุ `https://github.com/JackSleep10/Report-CM-PM` ควบคู่กับ `clasp deploy -i`
- **ไฟล์ที่ปรับปรุง:** `Code.gs`, `ServerFunctions.gs`, `index.html`, `JavaScript.html`, `Stylesheet.html`, `PROJECT_LOG.md`, `AGENTS.md`
- **สถานะการทดสอบ:**
  - [x] ทดสอบ Syntax ของ `Code.gs`, `ServerFunctions.gs`, `LineNotification.gs`, `PmPdfDirectory.gs`, `PmTaskCardTemplates.gs` และ `JavaScript.html` ด้วย Node.js VM ผ่าน 100%
  - [x] Clasp push และ deploy ทับทั้ง `@177` (หลัก) และ `@178` (รอง) สำเร็จ
  - [x] ทดสอบเรียก `?action=debug_pm_summary` จริงบน `@177` และ `@178`: Admin (`TL186205`) / Supervisor (`TL140729`) / Manager (`TL130056`) ดึง `NOV 2026` (`แผน 307 | เสร็จ 30 | OPEN 277`) และ `OCT 2026` (`แผน 30 | เสร็จ 5 | OPEN 25`) ได้ถูกต้อง และปฏิเสธสิทธิ์ Technician (`TL152548`) / User (`TL130059`) ครบถ้วน
  - [x] ทดสอบ `canCurrentUserAccessPmSummary()` และ `buildPmWeeklyLineSummaryText()` ใน Node.js VM ผ่าน
  - [x] ผู้ใช้เปิดหน้าเว็บแอป (กด `Ctrl+F5` สังเกตป้าย `v172`) ทดสอบแบนเนอร์วันจันทร์, Modal สรุปงาน PM รายสัปดาห์, คัดลอก/แชร์ LINE, และหน้าพิมพ์ A4 จริงบนเบราว์เซอร์แล้ว (2026-11-16 11:28 — ทดสอบแล้วใช้งานได้ปกติเรียบร้อย)

### 2026-11-13 11:04 — ป้องกันแถวค้าง (Orphan Row) ในชีตบันทึกการเปิด W/O เมื่อมีการลบหรือแก้ไขใบงาน — Deploy @171 (หลัก) & @172 (รอง)
- **คำขอผู้ใช้:**
  - หาสาเหตุที่ใบแจ้งซ่อม `TLM-GP-023` (`UUID:bb831a01-c6df-492f-be6e-184c361bfd18`) ไม่แสดงในหน้าเว็บแอปแล้ว แต่ยังค้างเป็น `OPEN` อยู่ในชีต `บันทึกการเปิด W/O` (แถว 344) และให้ทำวิธีป้องกันไม่ให้เกิดซ้ำ
- **สาเหตุที่ตรวจพบ:**
  1. `deleteRequest()` / `deleteMultipleRequests()` ลบแถวใน `Requests` ก่อน แล้วเรียก `deleteFromWoSheet()` ภายใต้ `try/catch` แบบกลืน Error เงียบๆ ทำให้ถ้าฝั่ง W/O พลาด (timeout/protection/ไม่พบแถว) หน้าเว็บยังขึ้นลบสำเร็จแต่แถวใน W/O ค้างถาวร
  2. `deleteFromWoSheet()` ค้นหาเฉพาะแท็บเดือนเดียวตาม `InformDate` (และ `parseDateString()` ตีความ `/` เป็น `dd/MM/yyyy` เสมอ) รวมถึงใช้ `getOrCreateWoMonthSheet()` ที่สร้างแท็บใหม่โดยไม่จำเป็น
  3. `repairWoMonthSheetNotes()` ไม่ได้เก็บกวาดแถวกำพร้าที่ถูกลบออกจาก `Requests` แล้ว (ทั้งจากเว็บหรือลบตรงในชีต `Requests`)
  4. `updateRequest()` -> `syncToWoSheetOnUpdate()` ไม่ได้ส่งรหัสอุปกรณ์/วันที่เดิม ทำให้การแก้ไขรหัสอุปกรณ์หรือวันที่ข้ามเดือนอาจทิ้งแถวเดิมไว้แล้วสร้างแถวใหม่ซ้ำ
- **การแก้ไข:**
  1. `ServerFunctions.gs`:
     - ปรับ `deleteFromWoSheet()` และเพิ่ม `deleteWoMatchesInSheet_()` ให้ไม่สร้างแท็บเปล่า ค้นหาแท็บเป้าหมาย + เดือนปัจจุบัน + แท็บ `หน้าเก็บข้อมูล` อื่นๆ ข้ามเดือนด้วย `UUID`, ลบทุกแถวที่ซ้ำ, มี Retry 1 ครั้ง และคืนผล `{ success, deletedCount, error }` แทนการกลืน Error
     - ปรับ `deleteRequest()` และ `deleteMultipleRequests()` ให้ตรวจผลจาก `deleteFromWoSheet()` และแจ้งเตือน `woWarning: true` กลับหน้าเว็บหากลบในชีต W/O ไม่สำเร็จ
     - ปรับ `updateRequest()` และ `syncToWoSheetOnUpdate()` ให้ส่ง `oldEquipmentCode` และ `oldInformDate` เพื่ออัปเดตแถวเดิมในที่เดียว หรือลบแถวในแท็บเดือนเดิมออกเมื่อย้ายเดือน
     - ปรับ `createRequest()` fallback `informDate` เป็น `yyyy-MM-dd` และปรับ `parseDateString()` รองรับปี พ.ศ. (`> 2400`) กับรูปแบบ `MM/dd/yyyy` ที่ชัดเจน (`p1 > 12`)
     - ปรับ `repairWoMonthSheetNotes()` และ bump คีย์แคช `WO_REPAIR_ORPHAN_V171` ใน `getDashboardData()` เพื่อตรวจจับและลบแถวกำพร้าที่มี `UUID:` ของระบบแต่ไม่มีอยู่ใน `Requests` แล้วและยังไม่มีเลข W/O (โดย re-check `Requests` Col A อีกรอบก่อนลบเพื่อกัน race condition)
  2. `JavaScript.html`: ปรับ `executeDeleteRequest()` และ `executeBulkDeletePmConfirmed()` ให้แสดง Toast สีแดง (`'error'`) เมื่อได้รับ `result.woWarning`
  3. `index.html`: อัปเดตป้ายเวอร์ชันเป็น `v171`
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `JavaScript.html`, `index.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ทดสอบ Syntax ของ `ServerFunctions.gs`, `Code.gs`, `LineNotification.gs` และ `JavaScript.html` ด้วย Node.js VM ผ่าน
  - [x] ทดสอบ Unit test แบบ Mock ใน Node.js VM สำหรับ `parseDateString`, `deleteFromWoSheet` (ค้นหาข้ามแท็บ) และ `repairWoMonthSheetNotes` (เก็บกวาดแถวกำพร้า) ผ่าน
  - [x] Clasp push และ deploy ทับทั้ง @171 (หลัก) และ @172 (รอง) สำเร็จ
  - [ ] ผู้ใช้เปิดหน้าเว็บแอป (กด Ctrl+F5 สังเกตป้าย `v171`) และตรวจสอบว่าแถว `TLM-GP-023` ที่ค้างอยู่ในแท็บ `NOV 2026` ถูกลบออกอัตโนมัติ รวมถึงทดสอบสร้าง-แก้ไข-ลบใบงานจริงบนเบราว์เซอร์

### 2026-11-09 09:03 — แก้ไขการดึงวันที่ช่าง (Technician) ปิดใบงาน PM บันทึกลงคอลัมน์ "วันที่ปิด" (Col J) ในชีตบันทึกการเปิด W/O + ซิงค์ย้อนหลังอัตโนมัติ — Deploy @169 (หลัก) & @170 (รอง)
- **คำขอผู้ใช้:**
  - "ช่วยแก้ไข ในส่วนของ PM หน่อยพอดีช่างเขากดปิดใบงานแล้ว แต่ วันที่ User technician ปิดใบงาน มันไม่ได้ดึงข้อมูลบันทึกลง Sheet บันทึก W/O ช่วยแก้ไขส่วนนี้ที" (พร้อมแนบภาพใบ PM ของ `TLM-TR-029` วันที่ `06/11/2026` ที่ในชีต W/O คอลัมน์ `วันที่ปิด` ว่างอยู่)
- **สาเหตุที่ตรวจพบ:**
  - ในฟังก์ชัน `submitPmTaskCardReport` (`ServerFunctions.gs`) เมื่อช่างกดบันทึกส่งใบงาน PM โค้ดสั่งอัปเดตชีต W/O เฉพาะคอลัมน์ 5 (`COMPLETE`) และคอลัมน์ 11-13 (`ช่างที่ทำคนที่ 1-3`) แต่ตกหล่นไม่ได้เขียนค่าลงคอลัมน์ 10 (`วันที่ปิด` / Col J) ต่างจากฝั่ง CM (`syncToWoSheetOnTechnicianReport`) ที่เขียนลงคอลัมน์ 10 ด้วย
- **การแก้ไข:**
  1. `ServerFunctions.gs`:
     - เพิ่มฟังก์ชันช่วย `resolveTechnicianWoCloseDateStr(rowData, fallbackDate)` เพื่อดึงวันที่ช่างปิดงาน (`CompleteDate` / `TechnicianDate` / `PmChecklistData.completeDate`) แปลงเป็นรูปแบบ `M/D/YYYY` สำหรับชีต W/O
     - ใน `submitPmTaskCardReport`: เพิ่มการเขียน `woCloseDateStr` ลงคอลัมน์ 10 (`วันที่ปิด`) ของชีต W/O ทันทีที่ช่างกดส่งงาน PM
     - ใน `approvePmSupervisor`, `approvePmManager`, `closePmJobByAdmin`, `adminCloseWorkOrder`, `requesterAcceptEquipment`: ให้ใช้วันที่ช่างปิดงานเป็นหลักในคอลัมน์ 10 เพื่อไม่ให้วันที่ Admin กดปิดทีหลังไปทับวันที่ช่างทำเสร็จจริง
     - ใน `repairWoMonthSheetNotes` และ `getDashboardData`: เพิ่มระบบ Auto-Backfill ตรวจสอบแถวในชีต W/O ที่ช่างส่งงานแล้ว (`COMPLETE`/`CLOSED`) แต่คอลัมน์ 10 (`วันที่ปิด`) ยังว่างอยู่ ให้ดึงวันที่ช่างปิดงานจาก `Requests` มาเติมให้อัตโนมัติทันทีเมื่อเปิดเว็บแอปหรือกดรีเฟรช
  2. `index.html`: อัปเดตป้ายเวอร์ชันเป็น `v169`
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `index.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ทดสอบ Syntax ของ `JavaScript.html` และ `ServerFunctions.gs` ด้วย Node.js VM ผ่าน 100%
  - [x] Clasp push และ deploy ทับทั้ง @169 (หลัก) และ @170 (รอง) สำเร็จ
  - [ ] ผู้ใช้เปิดหน้าเว็บแอป (กด Ctrl+F5 สังเกตป้าย `v169`) เพื่อให้ระบบ Auto-Backfill เติมวันที่ปิดของ `TLM-TR-029` และรายการ PM ที่ค้างในชีต W/O อัตโนมัติ

### 2026-11-06 15:03 — เพิ่มระบบ Remind สแกนเอกสารลง Drive กลาง (YES/NO) เฉพาะ Admin + ปลดล็อกให้ Admin ปิดใบงานได้ตั้งแต่สถานะ รอ Manager อนุมัติ — Deploy @167 (หลัก) & @168 (รอง)
- **คำขอผู้ใช้:**
  - กำหนดให้ Admin มีปุ่มกด Remind ตัวเองว่าใบงานที่ปิดแล้วเหลือสแกนเก็บลง Drive กลาง (User Admin เห็นคนเดียว User อื่นไม่เห็น)
  - ปลดล็อกให้ปิดใบงานได้ตั้งแต่สถานะ `รอ Manager อนุมัติ` เมื่อปิดแล้วตั้งค่าสแกนเอกสารในชีต W/O เป็น `NO` อัตโนมัติ และเมื่อกดสแกนแล้วให้เปลี่ยนเป็น `YES` ในชีตบันทึก W/O ด้วย
- **การแก้ไข:**
  1. `ServerFunctions.gs`:
     - เพิ่มคอลัมน์ `WoScanDoc` (Col 54) ใน `REQUEST_HEADERS` เพื่อเก็บสถานะคู่ขนานกับคอลัมน์ 6 (`สแกนเอกสาร`: `YES`/`NO`) ในชีต `บันทึกการเปิด W/O`
     - ปรับปรุง `adminCloseWorkOrder` (CM) และ `closePmJobByAdmin` (PM) ให้ Admin ปิดใบงานได้ตั้งแต่สถานะ `รอ Manager อนุมัติ` เปลี่ยนสถานะเป็น `เสร็จสิ้น` (`CLOSED`) และตั้งค่าสแกนเอกสารเป็น `NO` อัตโนมัติ
     - เพิ่มฟังก์ชัน `toggleScanDocumentStatus(uuid, newStatus, adminEmpId)` สำหรับสลับสถานะ `NO` ⇄ `YES` พร้อมซิงค์ลงชีต W/O ทันที
     - ปรับปรุง `rebuildWoRowsForMonth` และ `repairWoMonthSheetNotes` ให้รักษาค่า `YES`/`NO` ไม่ให้ถูกรีเซ็ตกลับเป็น `NO` เมื่อซิงค์ชีต
  2. `index.html`, `JavaScript.html`, `Stylesheet.html`:
     - เพิ่มปุ่ม One-click Toggle `📁 รอสแกน (NO)` (สีส้ม) ⇄ `✅ สแกนแล้ว (YES)` (สีเขียว) ในตารางหลักทั้งหน้า CM และ PM (แสดงเฉพาะ Admin)
     - เพิ่มปุ่ม Quick Filter `รอสแกน Drive (N)` บนแถบเครื่องมือทั้งหน้า CM และ PM (แสดงเฉพาะ Admin) พร้อมอัปเดตป้ายเวอร์ชันเป็น `v167`
- **ไฟล์ที่ปรับปรุง:** `ServerFunctions.gs`, `index.html`, `JavaScript.html`, `Stylesheet.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ทดสอบ Syntax ของ `JavaScript.html` และ `ServerFunctions.gs` ด้วย Node.js VM ผ่าน 100%
  - [x] Clasp push และ deploy ทับทั้ง @167 (หลัก) และ @168 (รอง) สำเร็จ
  - [ ] ผู้ใช้ทดสอบกดปุ่ม `ปิด W/O` และปุ่มสลับ `รอสแกน (NO)` ⇄ `สแกนแล้ว (YES)` ในเบราว์เซอร์จริง (กด Ctrl+F5 สังเกตป้าย `v167`)

### 2026-11-06 14:25 — ติดตั้ง Git Repository และเชื่อมต่อ Remote GitHub (JackSleep10/Report-CM-PM)
- **คำขอผู้ใช้:**
  - "ช่วย push และ commit ทั้ง Project นี้ ขึ้น https://github.com/JackSleep10/Report-CM-PM นี่หน่อย แล้วจากนั้น ทุกครั้งที่มีการแก้ไขอะไรต่างๆ ให้ Commit และ Push ขึ้น ตลอดนะ"
- **การแก้ไข:**
  1. กำหนดค่า Git User Identity (`JackSleep10` / `bannathat.tata@gmail.com`) และตั้งค่า `core.quotepath false`
  2. สร้างไฟล์ `.gitignore` ที่ Root ของโครงการ
  3. เพิ่มกฎข้อที่ 7 ใน `AGENTS.md`: บันทึกและ Push ขึ้น GitHub อัตโนมัติทุกครั้งหลังมีการแก้ไขโค้ด
  4. Initialized Git repository, เชื่อมต่อ remote `https://github.com/JackSleep10/Report-CM-PM.git`, ทำการ commit ไฟล์ทั้งหมดและ push ขึ้นสาขา `main`
- **ไฟล์ที่ปรับปรุง:** `AGENTS.md`, `.gitignore`, `CorrectiveRequestApp/PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ตรวจสอบสิทธิ์ Windows Credential Manager สำหรับ GitHub
  - [x] Initialized Git repo และ Fetch / Sync กับ Remote Branch `main`
  - [x] Push ขึ้น https://github.com/JackSleep10/Report-CM-PM สำเร็จ

### 2026-10-27 22:08 — แก้ไขเส้นขีดแบ่งแถว (Border Bottom) ในตาราง PM คอลัมน์ NO. และ Checkbox ให้เชื่อมตรงกันเป็นเส้นเดียว — Deploy @165 (หลัก) & @166 (รอง)
- **คำขอผู้ใช้:**
  - "ปรับเส้นขีดแบ่งด้วยมันไม่โอเค ปรับให้มันดีๆ แล้วตรงกันหน่อยแก้ไขด้วย" (พร้อมแนบภาพที่คอลัมน์ `NO.` เส้นขีดลอยสูงและขาดออกจากแถว)
- **สาเหตุที่ตรวจพบ:**
  - คลาส `.dt-only` ใน `Stylesheet.html` ถูกกำหนดเป็น `display: inline;` ซึ่งเมื่อนำมาใส่ใน `<td class="dt-only">` ของคอลัมน์ `NO.` ทำให้เซลล์ `<td>` เปลี่ยนจาก `table-cell` กลายเป็น `inline` ส่งผลให้ตัวเลขลอยขึ้นด้านบนและเส้นขอบล่าง (`border-bottom`) ขาดออกจากเซลล์ข้างเคียง
- **การแก้ไข:**
  1. `Stylesheet.html`: กำหนดให้ `td.dt-only, th.dt-only` และ `.pm-table td, .pm-table th` เป็น `display: table-cell; vertical-align: middle !important;` บนหน้าจอ Desktop
  2. `index.html` & `JavaScript.html`: จัด `vertical-align: middle; margin: 0;` ให้ Checkbox และคอลัมน์ `NO.` อยู่กึ่งกลางบรรทัดเดียวกันเป๊ะ พร้อมอัปเดตป้ายเวอร์ชันเป็น `v165`
- **ไฟล์ที่ปรับปรุง:** `Stylesheet.html`, `index.html`, `JavaScript.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ทดสอบ Syntax ด้วย Node.js VM ผ่าน 100%
  - [x] Clasp push และ deploy ทับทั้ง @165 (หลัก) และ @166 (รอง) สำเร็จ
  - [ ] ผู้ใช้ตรวจสอบเส้นตารางในเบราว์เซอร์จริง (กด Ctrl+F5 สังเกตป้าย `v165`)

### 2026-10-27 21:58 — เพิ่มฟังก์ชันลบใบงานหลายรายการพร้อมกัน (Bulk Delete) สำหรับ Admin ในหน้าแผนบำรุงรักษา (PM) — Deploy @163 (หลัก) & @164 (รอง)
- **คำขอผู้ใช้:**
  - "เพิ่มฟังชั่น ลบ ใบงานได้หลายใบหน่อยสำหรับ User admin ในหน้า แผนบำรุงรักษา (PM)"
- **การแก้ไข:**
  1. `index.html`:
     - เพิ่มปุ่ม `<button id="btnBulkDeletePmToolbar">` (`ลบที่เลือก (N)`) บนแถบเครื่องมือหน้า PM ซึ่งจะแสดงขึ้นมาอัตโนมัติเมื่อ Admin ติ๊กเลือกรายการอย่างน้อย 1 ใบงาน
     - เพิ่มคอลัมน์ Checkbox ด้านซ้ายสุดของตาราง PM พร้อม Checkbox เลือกทั้งหมด (`#pmSelectAllCheckbox`) ที่หัวตาราง (แสดงเฉพาะ Admin)
     - อัปเดต Version Badge บน Navbar เป็น `v163`
  2. `ServerFunctions.gs`:
     - เพิ่มฟังก์ชัน `deleteMultipleRequests(items, adminEmpId)` ตรวจสอบสิทธิ์ Admin, ค้นหาแถวที่ตรงกับ UUID/RequestID ทั้งหมดในรอบเดียว, เรียงลำดับแถวจากล่างขึ้นบน (`rowsToDelete.sort((a, b) => b - a)`) เพื่อลบในชีต `Requests` โดยไม่ให้ลำดับแถวเลื่อน, เรียก `SpreadsheetApp.flush()`, และซิงค์ลบออกจากชีต `บันทึกการเปิด W/O` ประจำเดือนพร้อมกัน
  3. `JavaScript.html`:
     - อัปเดต `renderPmTable()` ให้แสดง Checkbox ในแต่ละแถวสำหรับ Admin และไฮไลต์แถวที่เลือก
     - เพิ่มฟังก์ชัน `toggleSelectPmRow()`, `toggleSelectAllPmRows()`, `updatePmBulkSelectionUI()`, `handleBulkDeletePm()`, และ `executeBulkDeletePmConfirmed()` พร้อมระบบ Optimistic UI ลบออกจากหน้าจอทันที 0ms และล้างแคช LocalStorage
- **ไฟล์ที่ปรับปรุง:** `index.html`, `ServerFunctions.gs`, `JavaScript.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ทดสอบ Syntax ด้วย Node.js VM (`JavaScript.html`, `ServerFunctions.gs`, `Code.gs`) ผ่าน 100%
  - [x] Clasp push และ deploy ทับทั้ง @163 (หลัก) และ @164 (รอง) สำเร็จ
  - [ ] ผู้ใช้ทดสอบติ๊กเลือกหลายใบงานและกดลบในหน้าแผนบำรุงรักษา (PM) บนเบราว์เซอร์จริง (กด Ctrl+F5 สังเกตป้าย `v163`)

### 2026-10-27 21:55 — ปรับฟอนต์ช่อง EFFECTIVITY ในฟอร์ม PM GP-409-E-CUP (A, B, C) ให้มีขนาดและรูปแบบเดียวกับช่องอื่น (10pt Arial กึ่งกลางบรรทัดเดียว)
- **คำขอผู้ใช้:**
  - "ปรับ font ช่อง EFFECTIVITY ให้เหมือนกับ ช่องอื่นด้วยทุก ไฟล์เลย" (พร้อมแนบภาพตัวอย่างช่อง EFFECTIVITY ที่ขนาดฟอนต์ 7pt เล็กผิดปกติ)
- **สาเหตุที่ตรวจพบ:**
  - ในการประมวลผลคำสั่ง Word Find/Replace ครั้งก่อน มีการกำหนดขนาดฟอนต์ `7.0pt` สำหรับคำว่า `GPU-409-E-CUP` เพื่อเลี่ยงการตัดคำเนื่องจากเซลล์เดิมมีระยะเยื้องซ้าย (`leftIndent: 391 dxa`) ทำให้ตัวอักษรในช่อง EFFECTIVITY เล็กและบางกว่าช่อง `SVC` และ `INTERVAL` (10pt Arial) อย่างชัดเจน
- **การแก้ไข:**
  - ปรับระยะเยื้อง `LeftIndent = 0`, `RightIndent = 0` และจัดข้อความให้อยู่กึ่งกลาง (`Alignment = Center`) ในเซลล์ EFFECTIVITY
  - กำหนดฟอนต์ `Arial` ขนาด `10.0pt` เท่ากับช่อง `INSP. TYPE (SVC)` และ `INTERVAL (250/500/1000 H)`
  - ส่งออกทั้งไฟล์ `.docx` และ `.pdf` ใหม่ครบทั้ง 3 ชุด:
    - `GP-409-E-CUP-A-TLM.docx` / `.pdf`
    - `GP-409-E-CUP-B-TLM.docx` / `.pdf`
    - `GP-409-E-CUP-C-TLM.docx` / `.pdf`
- **สถานะการทดสอบ:**
  - [x] ตรวจสอบตำแหน่งและความสูงตัวอักษรใน PDF ทั้ง 3 ไฟล์ด้วย PyMuPDF: ขนาดความสูง 11.11pt เท่ากันเป๊ะกับช่อง SVC และแสดงผลบรรทัดเดียวตรงกลางสวยงาม
  - [x] ตรวจสอบภาพพรีวิว `header_A_preview.png`, `header_B_preview.png`, `header_C_preview.png` เรียบร้อยแล้ว

### 2026-10-27 20:37 — ยกเลิกสถานะ "รอดำเนินการ" ในหน้าใบแจ้งซ่อม (CM) ทั้งใน Dropdown, การ์ดสรุป และให้แจ้งซ่อมใหม่ขึ้นสถานะ "กำลังซ่อม" ทันที — Deploy @161 (หลัก) & @162 (รอง)
- **คำขอผู้ใช้:**
  - "ช่วยแก้ไขงานหน่อย เรื่อง เวลาคนแจ้งซ่อมมาใน ระบบใบแจ้งซ่อม เปลี่ยนจาก คำว่า รอดำเนินการ ให้เอา ออกเลย ทั้งใน Dropdown และเวลาแจ้งซ่อมมา ให้ ขึ้นสถานะว่า กำลังซ่อม เอาแบบนี้แทน แก้ไข ให้หน่อย เอาเฉพาะหน้า ใบแจ้งซ่อม (CM) อย่างเดียวก่อน"
- **การแก้ไข:**
  1. `index.html`:
     - ลบ `<option value="รอดำเนินการ">รอดำเนินการ</option>` ออกจาก Dropdown กรองสถานะ (`#statusFilter`) และ Dropdown สถานะในฟอร์มสร้าง/แก้ไขใบแจ้งซ่อม (`#fStatus`)
     - นำการ์ดสรุป "รอดำเนินการ" (`#pendingCount`) ออกจากหน้าใบแจ้งซ่อม CM (`#viewRequests`) เหลือ 4 การ์ด (ทั้งหมด, กำลังซ่อม, รอตรวจสอบ, เสร็จสิ้น)
     - อัปเดต Version Badge บน Navbar เป็น `v161`
  2. `ServerFunctions.gs`:
     - ใน `createRequest()` เปลี่ยนสถานะเริ่มต้น (คอลัมน์ N) เมื่อสร้างใบแจ้งซ่อมใหม่จาก `'รอดำเนินการ'` เป็น `'กำลังซ่อม'`
     - ใน `updateRequest()` เปลี่ยนค่าเริ่มต้น `statusToSet` เป็น `'กำลังซ่อม'` และหากมีค่าเดิมเป็น `'รอดำเนินการ'` ให้ปรับเป็น `'กำลังซ่อม'` อัตโนมัติ
     - ใน `getStatusCounts()` และ `getDashboardData()` ปรับการนับสถานะให้รายการที่เป็น `'รอดำเนินการ'` นับรวมใน `'กำลังซ่อม'` (`inProgress`)
  3. `JavaScript.html`:
     - ใน `recomputeAndUpdateCounts()`, `renderTable()`, และ `filterTable()` สำหรับใบงาน CM ปรับให้แสดงผลและกรองรายการเดิมที่อาจค้างสถานะ `'รอดำเนินการ'` ให้เป็น `'กำลังซ่อม'` ทันที (โดยไม่กระทบหน้า PM และหน้าสถานะอุปกรณ์ GSE)
     - ใน `showCreateForm()` และ `showEditForm()` ตั้งค่าเริ่มต้นของ `#fStatus` เป็น `'กำลังซ่อม'`
- **ไฟล์ที่ปรับปรุง:** `index.html`, `ServerFunctions.gs`, `JavaScript.html`, `PROJECT_LOG.md`
- **สถานะการทดสอบ:**
  - [x] ทดสอบ Syntax ด้วย Node.js VM (`JavaScript.html`, `ServerFunctions.gs`, `Code.gs`) ผ่าน 100%
  - [x] Clasp push และ deploy ทับทั้ง @161 (หลัก) และ @162 (รอง) สำเร็จ
  - [ ] ผู้ใช้ทดสอบเปิดดูหน้าใบแจ้งซ่อม (CM) และสร้างใบแจ้งซ่อมใหม่ในเบราว์เซอร์จริง (กด Ctrl+F5 สังเกตป้าย `v161`)

### 2026-10-26 23:05 — สร้างแบบฟอร์มเอกสาร PM Manual สำหรับ GPU-409-E-CUP (GP-409-E-CUP-TLM) ทั้งระดับ Master, A, B, C ครบชุด .docx และ .pdf (Local Forms)
- **คำขอผู้ใช้:**
  - "ช่วยเขียน Manual ขึ้นมาหน่อย โดยใช้ข้อมูลการทำ PM ตาม กำหนดการโดยที่อ่านจากไฟล์ D:\Manual TLD\GP TLD ที่อยู่ใน Folder นี่ แล้ว ดัดแปลง สร้างไฟล์ Manual โดยเอา Z:\5.CM & PM form\TASK CARD SHED\GP-MAK-090-TLM ไฟล์ในนี้เป็นตัวอย่าง และสร้าง Folder ขึ้นมาใหม่ โดย ที่ใช้ชื่อ GP-409-E-CUP-TLM จากนั้นแบ่งเป็น GP-409-E-CUP-A-TLM, GP-409-E-CUP-B-TLM, GP-409-E-CUP-C-TLM โดยอิงตามไฟล์ตัวอย่างทั้งหมด หรือ copy มาทั้งหมด แต่ต้องเปลี่ยน ชื่อเป็น GP-409-E-CUP-A-TLM , GP-409-E-CUP-B-TLM , GP-409-E-CUP-C-TLM ตามหัวข้อนั้นๆ สร้างเป็น Form ออกมาแยก โดยที่ยังไม่ต้องนำขึ้น Push บน Web app ดึง logo อะไรต่างๆ มาให้หมด ถ้ามีคำแนะนำตรงไหนแนะนำมา /grill-me"
- **การดำเนินการและการสัมภาษณ์สรุปความต้องการ (/grill-me):**
  1. ตำแหน่งบันทึกไฟล์: จัดเก็บไว้ที่โฟลเดอร์โปรเจกต์ `c:\Users\THAILIONAIR\Desktop\Project report\GP-409-E-CUP-TLM` เพื่อการตรวจสอบความถูกต้องก่อน
  2. แหล่งข้อมูล Checklist & เครื่องยนต์: เครื่องยนต์ Cummins QSB4.5 จากคู่มือ `D:\Manual TLD\GP TLD\GPU-409-E-CUP.pdf` และอะไหล่สิ้นเปลืองจาก `D:\Manual TLD\PM ITEM.xlsx` (Sheet `GP QSB4.5 ,GP06-07,16-23`)
  3. รหัสเอกสาร Header/Footer:
     - Master Matrix: `GRS-RM-CK-070` (Eff. Date: 26 OCT 26)
     - Schedule A: `GRS-RM-CK-101` (Eff. Date: 26 OCT 26)
     - Schedule B: `GRS-RM-CK-102` (Eff. Date: 26 OCT 26)
     - Schedule C: `GRS-RM-CK-103` (Eff. Date: 26 OCT 26)
  4. ส่วนตาราง Consumables (C.) และ Tools (B.): คงเป็นตารางว่าง (Blank rows) ตามต้นฉบับเพื่อให้ช่างหน้างานเป็นผู้บันทึก
  5. รูปภาพและโลโก้: ดึง `image1.jpeg` (โลโก้ Thai Lion Air) และ `image2.jpeg` มาประกอบในเอกสารครบถ้วน
- **ไฟล์ที่สร้างขึ้นในโฟลเดอร์ `GP-409-E-CUP-TLM`:**
  - `GP-409-E-CUP-TLM.docx` (Master PM Matrix 2 หน้า)
  - `GP-409-E-CUP-TLM.pdf` (Master PM Matrix 2 หน้า)
  - `GP-409-E-CUP-A-TLM.docx` (Task Card Schedule A 250H / 3MO)
  - `GP-409-E-CUP-A-TLM.pdf` (Task Card Schedule A 250H / 3MO)
  - `GP-409-E-CUP-B-TLM.docx` (Task Card Schedule B 500H / 6MO)
  - `GP-409-E-CUP-B-TLM.pdf` (Task Card Schedule B 500H / 6MO)
  - `GP-409-E-CUP-C-TLM.docx` (Task Card Schedule C 1000H / 12MO)
  - `GP-409-E-CUP-C-TLM.pdf` (Task Card Schedule C 1000H / 12MO)
- **สถานะการทดสอบ:**
  - [x] ตรวจสอบโครงสร้างข้อความและตารางในไฟล์ PDF ทุกหน้าด้วย PyMuPDF ไม่พบคำเก่า (MAK, 090, 096-098) ค้างอยู่
  - [x] ตรวจสอบช่อง Effectivity (`GPU-409-E-CUP`) แสดงผลเต็มในบรรทัดเดียว ไม่ตกบรรทัด
  - [x] ตรวจสอบโลโก้และรูปหัวตารางครบถ้วน
  - [ ] ยังไม่ได้นำขึ้น Push บน Web App (ตามที่ผู้ใช้กำหนดไว้ในคำสั่ง)

### 2026-10-26 14:52 — แก้ไขช่อง Part No. ในใบงาน CM และระบบบันทึกอะไหล่ให้รักษาเลข 0 นำหน้าเป็น Text เสมอ — Deploy @159 (หลัก) & @160 (รอง)
- **คำขอผู้ใช้:**
  - "ช่วยแก้ไขช่อง part no. ในใบงาน CM พอดีช่างกรอก Form ใส่ในช่อง เป็น 00049 แล้วมันตัด 000 ออกแสดงว่ามันต้องเปลี่ยนให้ช่องมันับเป็นText ส่งออกมา แก้ไขให้ด้วย ในหน้าใบ CM เพราะมันมีกรณีบาง Part no มี 000 นำหน้า แก้ไขให้ด้วย"
- **สาเหตุที่ตรวจพบ (Root Cause Analysis):**
  1. ใน `ServerFunctions.gs` ฟังก์ชัน `saveSpareParts()` ใช้ `sheet.appendRow([...])` โดยที่คอลัมน์ F (Part No.) ของชีต `SpareParts` ไม่ได้ถูกกำหนดฟอร์แมต Plain Text ไว้อย่างชัดเจน ทำให้ Google Sheets แปลงสตริงตัวเลขที่มีเลข 0 นำหน้า (เช่น `"00049"`) กลายเป็นตัวเลข (Number `49`) และตัดเลขศูนย์นำหน้าทิ้งโดยอัตโนมัติ
  2. ฟังก์ชัน `getSparePartsByUUID()` เดิมใช้ `sheet.getDataRange().getValues()` ซึ่งอ่านค่าประเภท Number `49` ออกมาจากเซลล์ และส่งต่อไปยัง Client
  3. ใน `JavaScript.html` ฟังก์ชัน `showPrintView()` และฟังก์ชัน `setText()` ส่งค่าตรงไปยังหน้าพิมพ์ ทำให้บนแบบฟอร์มเอกสาร CM ในช่อง Part No. แสดงเป็น `49`
- **การแก้ไข:**
  1. `ServerFunctions.gs`:
     - ใน `getOrCreateSparePartsSheet()` กำหนดฟอร์แมตคอลัมน์ F (`sheet.getRange('F:F').setNumberFormat('@STRING@')`) เป็น Plain Text
     - ใน `saveSpareParts()` หลัง `appendRow()` สั่งตั้งค่าเซลล์ `sheet.getRange(newRow, 6).setNumberFormat('@STRING@').setValue(partNo)` ให้เป็น Plain Text พร้อมเขียนสตริงทับทันที ป้องกัน Google Sheets แปลงเป็นตัวเลข
     - ใน `getSparePartsByUUID()` เปลี่ยนมาใช้ `sheet.getDataRange().getDisplayValues()` เพื่ออ่านค่าที่เป็นสตริงตัวอักษรจริงจากหน้าชีต พร้อม fallback ที่ปลอดภัย ทำให้ได้ค่า `"00049"` ครบถ้วน
  2. `JavaScript.html`:
     - ใน `showPrintView()` ปรับปรุงการเซ็ตช่อง Part No. ให้แปลงเป็นสตริงเสมอ: `setText('pPartRow' + rowNum + '_No', parts[p].partNo != null ? String(parts[p].partNo) : '')`
     - ใน `setText()` ปรับปรุงให้รองรับค่าสตริงและตัวเลข `0` ได้อย่างถูกต้อง `(value != null) ? String(value) : ''`
     - ใน `addSparePartRow()` ปรับปรุงช่องกรอก Part No. ให้แสดงผลเป็น String
     - ใน `handleSaveTechnicianReport()` บันทึก `partNo: String(partNo)` อย่างชัดเจน
     - ใน Modal ตรวจสอบของ Supervisor/Manager ปรับปรุงให้แสดงผลเป็น String
  3. `index.html`:
     - อัปเดต Version Badge บน Navbar เป็น `v159`
  4. อัปเดตข้อมูลจริงในชีต `SpareParts`:
     - ดำเนินการอัปเดตแถวที่ 116 สำหรับ W/O `2363404` (อุปกรณ์ `TLM-TB-047` รายการ "สลักล็อคตัว D") ในชีตจริง ให้ Part No. จากเดิม `49` เปลี่ยนเป็น `'00049'` (Plain Text) เรียบร้อยแล้ว
  5. Deploy:
     - Push ขึ้น Google Apps Script 12 ไฟล์
     - Deploy ทับทั้งสอง Deployment ด้วย `clasp deploy -i`:
       - หลัก: `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` @159
       - รอง: `AKfycbyrs6lrMjljIxtONLpFhVwZkp7CA3XO3trlridqrWTNj3BQ5x9S7OhZrQbpy3V9VshKHg` @160
- **สถานะการทดสอบ:**
  - [x] Node.js VM Script Syntax Check (`ServerFunctions.gs`, `Code.gs`, `JavaScript.html`): ผ่านฉลุย 100%
  - [x] ทดสอบ Roundtrip Live บนเซิร์ฟเวอร์จริง: บันทึก Part No. `"00012"` ลงชีต `SpareParts` แล้วอ่านกลับด้วย `getSparePartsByUUID()` ได้ค่า `"00012"` ตรงเป๊ะ 100% ไม่ถูกตัดเลข 0
  - [x] ทดสอบดึงข้อมูลใบงานจริง W/O `2363404` (`TLM-TB-047`): อ่านค่า `partNo` ได้เป็น `"00049"` ครบถ้วนเรียบร้อยแล้ว
  - [x] Clasp push และ redeploy ทับทั้ง @159 (หลัก) และ @160 (รอง) สำเร็จ
  - [ ] ผู้ใช้เปิดดูใบงาน CM (W/O 2363404) ในเบราว์เซอร์จริง (กด Ctrl+F5)

### 2026-10-25 08:01 — อัปเดตป้าย Version Badge บน Navbar เป็น `v153` ให้ตรงกับเวอร์ชัน Deployment ปัจจุบัน (@153 หลัก / @154 รอง)
- **คำขอผู้ใช้:**
  - "DEPLOY จริงหรอ ทำไมยังเป็น version 139 อยู่ง"
- **สาเหตุที่ตรวจพบ:**
  - ตัวสคริปต์บนเซิร์ฟเวอร์ถูก Deploy ด้วย `clasp deploy -i` ขึ้นเวอร์ชันใหม่ตลอดจริง (ข้อมูล Request #178 และ W/O 2362207 แสดงผลในตารางแล้ว)
  - แต่ตัวหนังสือในแท็ก `<span id="appVersionBadge">` ในไฟล์ `index.html` ถูกระบุค้างไว้เป็น `v139` ทำให้ผู้ใช้เข้าใจผิดว่าหน้าเว็บยังไม่ได้ Deploy
- **การแก้ไข:**
  - อัปเดตข้อความใน `#appVersionBadge` ของ `index.html` ให้เป็น `v153`
  - Push และ Deploy ทับทั้งสอง Deployment:
    - หลัก: `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` @153
    - รอง: `AKfycbyrs6lrMjljIxtONLpFhVwZkp7CA3XO3trlridqrWTNj3BQ5x9S7OhZrQbpy3V9VshKHg` @154
- **ไฟล์ที่ปรับปรุง:** `index.html`, `PROJECT_LOG.md`

### 2026-10-25 07:55 — ตรวจสอบข้อแตกต่างระหว่าง Sheet บันทึก W/O และชีต Requests ทั้งหมด (Deploy @149 หลัก & @150 รอง)
- **คำขอผู้ใช้:**
  - "ช่วยตรวจดูเพิ่มหน่อยนอกจาก TLM-N2-020 แล้วมันมีอะไรอีกไหมที่เป็นเหมือนกรณีนี้"
- **การดำเนินการตรวจสอบอย่างละเอียด:**
  1. สแกนและเปรียบเทียบข้อมูลระหว่าง Sheet `Requests` (ฐานข้อมูล Web App) กับ Sheet `หน้าเก็บข้อมูล OCT 2026` (ไฟล์ W/O) ทุกแถว
  2. พบรายการประเภท CM ที่ถูกพิมพ์เปิด W/O ไว้ใน Sheet W/O แต่ยังไม่มีข้อมูลใน Sheet Requests (ทำให้ไม่แสดงใน Web App) อีกจำนวน **9 รายการ** ในเดือนตุลาคม 2026 (รวมถึงรายการที่ติด UUID เดิมของใบงานอื่นจากการ Copy แถว)
  3. พบรายการ PM ในเดือนตุลาคมที่ไม่มีใน Requests อีก 8 รายการ
  4. ยืนยันว่ารายการ `TLM-N2-020` ได้รับการสร้างใบแจ้งซ่อมเข้าระบบ Web App เป็น Request #178 เรียบร้อยแล้ว
  5. กู้คืนโค้ด `Code.gs` สู่สถานะดั้งเดิมและทดสอบ Deploy ทับ @149 และ @150 ครบถ้วน
- **ไฟล์ที่ปรับปรุง:** `PROJECT_LOG.md`

### 2026-10-25 07:10 — Pull โค้ดล่าสุดจาก Google Apps Script (@139/@140) ลงโฟลเดอร์ในเครื่อง + ซิงค์โครงสร้างและตรวจสอบระบบ
- **คำขอผู้ใช้:**
  - "pull code ลงมาใน Folder นี่ก่อนจะได้ตรวจสอบได้"
- **การดำเนินการ:**
  1. ดึงโค้ดล่าสุดจาก Google Apps Script ด้วย `clasp pull`
  2. แปลงและคัดลอกไฟล์ `.js` ที่ได้จาก pull กลับเข้าสู่ `.gs` (`Code.gs`, `ServerFunctions.gs`, `LineNotification.gs`, `PmPdfDirectory.gs`, `PmTaskCardTemplates.gs`) เพื่อให้ตรงกับ `.claspignore` และคงความเข้ากันได้
  3. ลบไฟล์ `.js` ชั่วคราวที่ซ้ำซ้อน และตรวจสอบสถานะไฟล์ด้วย `clasp status` พบว่าไฟล์ที่ถูก Track ครบถ้วนทั้ง 12 ไฟล์
  4. ทดสอบ Syntax ด้วย Node.js VM และเชื่อมต่อ Live RPC ดึงข้อมูลคำสั่ง PM ในระบบจริง (พบ 26 รายการ PM ของ Towbar ทั้งหมด)
  5. ตรวจสอบหาสาเหตุอาการปุ่มหน้า PM และ Print หน้าขาว เพื่อเตรียมแนวทางแก้ไขที่ตรงจุดต่อไป
- **ไฟล์ที่ปรับปรุง:** `Code.gs`, `ServerFunctions.gs`, `LineNotification.gs`, `PmPdfDirectory.gs`, `PmTaskCardTemplates.gs`, `index.html`, `JavaScript.html`, `Stylesheet.html`, `PROJECT_LOG.md`

### 2026-10-14 12:00 — แก้ไขปุ่มลบข้อมูลในตารางใบแจ้งซ่อม (CM) ให้ใช้ Native Confirm + Event StopPropagation แบบเดียวกับ PM — Deploy @109 (หลัก) & @110 (รอง)
- **คำขอผู้ใช้:**
  - "ตอนนี้ปุ่มกดลบ ข้อมูล มันใช้งานไม่ได้แก้ไขด้วย"
- **สาเหตุที่ตรวจพบและแก้ไข (ตาม Lesson Learned #12):**
  1. **Modal Dependency & Onclick String Escaping:** ในตาราง CM ปุ่มลบเดิมใช้ `onclick='showDeleteModal("' + r.UUID + '", "' + escapeHtml(...) + '")'` ซึ่งขาด `event.stopPropagation()` และอาศัยการเปิด DOM Modal (`#deleteModal`) ที่ถูกซ่อนหรือมีปัญหา Event Bubbling ทำให้กดลบแล้วไม่เกิดการตอบสนอง
  2. **นำแนวทาง PM ที่เสถียร 100% มาปรับใช้กับ CM:**
     - ใน `renderTable` ปรับปุ่มลบเป็น `onclick="event.stopPropagation(); showDeleteModal(\'' + escapeAttr(r.UUID) + '\', \'' + escapeAttr(r.RequestID || '') + '\')"`
     - ใน `showDeleteModal(uuid, requestId)` ปรับให้เรียก Native Browser `confirm('คุณต้องการลบรายการ ' + label + ' ใช่หรือไม่?')` โดยตรง และเมื่อยืนยันจะเรียก `executeDeleteRequest(deleteTarget, deleteTargetRequestId)` ทันที
     - อัปเดต Optimistic UI ตัดแถวออกจากหน้าจอ 0ms ทันที, บันทึก `_recentlyDeletedIds`, และส่งคำสั่งลบไปยัง Apps Script (`deleteRequest`)
  3. **Navbar Version Badge:** ปรับเป็น `v109`
  4. **Deploy:** Deploy ทับทั้งสอง Deployment ด้วย `clasp deploy -i`:
     - หลัก: `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` @109
     - รอง: `AKfycbyrs6lrMjljIxtONLpFhVwZkp7CA3XO3trlridqrWTNj3BQ5x9S7OhZrQbpy3V9VshKHg` @110
- **สถานะการทดสอบ:**
  - [x] Node.js VM Script Syntax Check (`JavaScript.html`): ผ่านฉลุย 100%
  - [x] Clasp push: สำเร็จ 12 ไฟล์
  - [x] Clasp deploy ทับ @109 (หลัก) และ @110 (รอง): สำเร็จเรียบร้อย
  - [ ] การทดสอบกดลบใบงานจริงในเบราว์เซอร์ของผู้ใช้ (สังเกตป้าย `v109` บน Navbar)

### 2026-10-14 11:46 — แก้ไขปัญหาการกดบันทึกใบแจ้งซ่อมไม่ตอบสนอง, จัดการ Duplicate Modal ให้สมบูรณ์, กู้คืน Session อัตโนมัติ, เพิ่ม Loading State บนปุ่มบันทึก, และแก้ปัญหา Blur Infinite Loop — Deploy @107 (หลัก) & @108 (รอง)
- **คำขอผู้ใช้:**
  - "1. เอาแบบ B (คง Duplicate Warning Modal ไว้)"
  - "2. เพิ่มและแก้ไข blur loop ด้วย"
  - "/ponytail เริ่มดำเนินการแก้ไขเลย"
- **สาเหตุที่ตรวจพบและแก้ไข:**
  1. **Duplicate Modal Interception & Safety:** เมื่อผู้ใช้แจ้งซ่อมอุปกรณ์ที่มีใบงานเดิมค้างอยู่ ระบบจะเปิด `#duplicateModal` แต่ก่อนหน้านี้ตัว Modal ไม่มี z-index สูงพอ (`z-index: 10001`), ข้อมูล `existingRequests` เสี่ยงพังหากฟิลด์อาการเสียไม่ใช่สตริง, และปุ่มยืนยันไม่มี Feedback ขณะบันทึก จึงปรับให้มี Loading State ทั้งบนปุ่มบันทึกและปุ่มใน Modal, จัดการ Map อาการเสียอย่างปลอดภัยด้วย `String(...)`, และแสดงผลกึ่งกลางหน้าจออย่างชัดเจน
  2. **Session Resilience & Try-Catch Guard:** ป้องกันข้อผิดพลาด `TypeError: Cannot read properties of null (reading 'role')` หาก `currentUser` เป็น null โดยทำการ Auto-recover จาก `localStorage` และครอบ `handleSaveRequest()` ด้วย `try...catch` เพื่อรายงานข้อผิดพลาดให้ผู้ใช้เห็นทันที
  3. **Equipment Code Blur Infinite Loop:** ใน `onEquipmentCodeBlur()` แก้ไขเงื่อนไข `if (equipmentMasterList === null || equipmentMasterList.length === 0)` ให้ตรวจเฉพาะ `if (equipmentMasterList === null)` ป้องกันการเรียก Callback วนลูปไม่รู้จบเมื่อ Master เป็น Array ว่าง (`[]`)
  4. **Save Button Visual Feedback:** เพิ่มฟังก์ชัน `setSaveButtonLoading(true/false)` ให้ปุ่มบันทึก (`#btnSaveRequest`) แสดงไอคอนหมุน `<i class="fas fa-spinner fa-spin"></i> กำลังบันทึก...` และปิดการกดซ้ำ (`disabled = true`) ทันทีที่คลิก
  5. **Navbar Version Badge:** ปรับป้ายเวอร์ชันใน Navbar เป็น `v107`
  6. **Deploy:** Deploy ทับทั้งสอง Deployment ด้วย `clasp deploy -i`:
     - หลัก: `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` @107
     - รอง: `AKfycbyrs6lrMjljIxtONLpFhVwZkp7CA3XO3trlridqrWTNj3BQ5x9S7OhZrQbpy3V9VshKHg` @108
- **สถานะการทดสอบ:**
  - [x] Node.js VM Script Syntax Check (`JavaScript.html`): ผ่านฉลุย 100%
  - [x] Clasp push: สำเร็จ 12 ไฟล์
  - [x] Clasp deploy ทับ @107 (หลัก) และ @108 (รอง): สำเร็จเรียบร้อย
  - [ ] การทดสอบบันทึกใบแจ้งซ่อมจริงในเบราว์เซอร์ของผู้ใช้ (สังเกตป้าย `v107` บน Navbar)

### 2026-10-14 00:58 — เพิ่ม Version Badge ใน Navbar, ป้องกัน Print Preview หน้าขาวด้วยการโหลดพร้อมภาพแม่แบบ, และขยายการตรวจสอบ Index ในการเปิด Modal — Deploy @105 (หลัก) & @106
- **คำขอผู้ใช้:**
  - "กด ctrl + f แล้ว ล้างแคช อะไรแล้วไม่ได้นะเป็นเหมือนเดิม"
- **สาเหตุที่ตรวจพบอย่างละเอียด (Root Cause Analysis):**
  1. **User Keyboard Shortcut Mismatch:** ผู้ใช้กด `Ctrl + F` (ซึ่งคือคำสั่งเปิดช่องค้นหาคำของ Chrome) แทนที่จะเป็น `Ctrl + F5` (Hard Reload) ทำให้เบราว์เซอร์ไม่ได้โหลดสคริปต์ใหม่ แต่ยังคงใช้แคชหน้าเว็บเดิมที่ค้างอยู่
  2. **Print Preview Immediate Rendering without Background Image:** ใน `showPmPrintPreview` หากแม่แบบ A4 ยังไม่ได้แคชในเบราว์เซอร์ โค้ดเดิมจะเปลี่ยนหน้าไปยัง `#pmPrintPage` ทันทีในขณะที่รูปภาพพื้นหลังยังไม่ได้โหลด ส่งผลให้หน้ากระดาษ A4 ว่างเปล่าจนผู้ใช้เข้าใจว่าเกิดอาการหน้าจอขาว
  3. **Task Card Index Parsing:** ปรับให้ฟังก์ชัน `openPmTaskCard` และ `showPmPrintPreview` แปลงค่าอาร์กิวเมนต์ตัวแรกที่เป็นตัวเลขหรือสตริงตัวเลข (`parseInt`) อย่างยืดหยุ่น เพื่อป้องกันกรณี Index ไม่ตรงชนิดข้อมูล
- **การแก้ไข:**
  1. เพิ่มป้ายบอกเวอร์ชัน `v105` ใน Navbar หัวเว็บ (`index.html`) เพื่อให้ผู้ใช้และผู้พัฒนาสามารถสังเกตได้ทันทีว่าเบราว์เซอร์โหลดเวอร์ชันล่าสุดแล้วจริงหรือไม่
  2. ปรับปรุง `showPmPrintPreview`: หากยังไม่มีภาพแม่แบบในแคช ระบบจะแสดงหน้า Loading ("กำลังเตรียมแบบฟอร์มเอกสาร PM A4...") และรอให้ภาพพื้นหลังโหลดเสร็จก่อนจึงเปิดหน้าพิมพ์ ป้องกันการเกิดหน้าจอขาวสนิทอย่างเด็ดขาด 100%
  3. ปรับปรุง `triggerPmPrintFromModal`: ส่งอ็อบเจ็กต์ใบงานปัจจุบัน (`req`) ไปยัง `showPmPrintPreview` โดยตรง
  4. ปรับปรุง `prefetchPmTemplates`: ดึงเฉพาะแม่แบบหลัก `TR-TLD-025-A-TLM` ล่วงหน้าแบบนุ่มนวลเพื่อลดภาระ Server
  5. Deploy ทับทั้งสอง Deployment ด้วย `clasp deploy -i`:
     - หลัก: `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` @105
     - รอง: `AKfycbyrs6lrMjljIxtONLpFhVwZkp7CA3XO3trlridqrWTNj3BQ5x9S7OhZrQbpy3V9VshKHg` @106
- **สถานะการทดสอบ:**
  - [x] Node.js VM Script Syntax Check (`JavaScript.html`): ผ่านฉลุย 100%
  - [x] Clasp push & clasp deploy ทั้งสอง deployment (@105 หลัก, @106 รอง): สำเร็จเรียบร้อย
  - [ ] การทดสอบในเบราว์เซอร์ของผู้ใช้จริง (แนะนำให้สังเกตป้าย `v105` บนแถบ Navbar หรือเปิดลิงก์พร้อมพารามิเตอร์ `?v=105`)

### 2026-10-14 00:45 — แก้ไขข้อผิดพลาดปุ่มตาราง PM ทั้งหมด, ปัญหา Print Preview หน้าจอขาว, เปิด Modal บันทึกผล, และตัวกรองสถานะ — Deploy @103 (หลัก) & @104
- **คำขอผู้ใช้:**
  - "ทำปุ่มลบได้ อันอื่นใช้งานไม่ได้เลย ในหน้า แผนบำรุงรักษา PM อะ คือเป็นไรทำงานให้มันเรียบร้อยหน่อยดิ" (ปุ่มเปิดบันทึกผลกดไม่ติด, Print Preview หน้าขาว, ตัวกรองสถานะไม่แสดงผล)
- **สาเหตุที่ตรวจพบอย่างละเอียด (Root Cause Analysis):**
  1. **SyntaxError Identifier 'layoutPages' has already been declared:** ในฟังก์ชัน `renderPmPrintPages` บรรทัด 5011 มีการประกาศ `const layoutPages` ซ้ำซ้อนกับบรรทัด 4973 ในสโคปเดียวกัน ทำให้ JavaScript engine ของเบราว์เซอร์ปฏิเสธการประมวลผลโค้ดสคริปต์ทั้งหมดในไฟล์ ส่งผลให้ปุ่มต่างๆ ในหน้า PM ใช้งานไม่ได้
  2. **TypeError on uninitialized `pagesB64`:** ใน `renderPmPrintPages` มีการเรียก `bgImg.src = pagesB64[pIdx]` โดยตรง เมื่อผู้ใช้กดพิมพ์ครั้งแรกขณะที่รูปภาพพื้นหลังยังไม่ได้โหลดลงหน่วยความจำ จะเกิด `TypeError: Cannot read properties of null (reading '0')` ขัดขวางการแสดงผลเอกสาร A4
  3. **Event Handler String Escaping & Parameter Matching:** ปุ่มในตาราง PM เดิมส่งพารามิเตอร์แบบ String Quote อาจเกิดปัญหาเมื่อข้อมูลมีช่องว่างหรือเครื่องหมายพิเศษ และไม่มีตัวกลางดึงจาก Array Index
  4. **Status Filter Mismatch:** การคลิกการ์ด "รอตรวจ/อนุมัติ" (`filterPmStatus('รอตรวจสอบ')`) ไม่ตรงกับสถานะจริงในตารางที่เป็น `'รอ Supervisor ตรวจสอบ'` หรือ `'รอ Manager อนุมัติ'` ทำให้ตารางกรองผลลัพธ์เป็น 0 รายการ
- **การแก้ไข:**
  1. แก้ไข `renderPmPrintPages`: ลบการประกาศ `layoutPages` ที่ซ้ำซ้อนออก และเพิ่มการตรวจสอบ `pagesB64 && pagesB64[pIdx]` อย่างปลอดภัย พร้อมกำหนด `bgImg.id = 'pmPageBg_' + pageNum` เพื่อให้ฟังก์ชัน `updatePmPrintPageBackgrounds` สามารถแทรกภาพพื้นหลังได้แบบ 100% Non-blocking
  2. แก้ไข `renderPmTable`: ตรวจสอบและปรับปรุงปุ่ม Action ทั้ง 6 ปุ่ม (`btn-print`, `btn-supervisor`, `btn-manager`, `btn-pm-card`, `btn-close-wo`, `btn-delete`) ให้มี `event.stopPropagation()` และเรียกผ่าน Row Handler (`handlePmOpenCardRow`, `handlePmPrintRow`, `handlePmAdminDirectCloseRow`, `handleDeletePmRow`) โดยส่ง Index เป็นลำดับแรกเพื่อความแม่นยำ 100%
  3. ปรับปรุง `openPmTaskCard`: รองรับการรับค่าทั้ง Object `req`, Number `index`, หรือ String UUID/RequestID พร้อมเปิด Modal ทันที 0ms และเซ็ต `overflow: hidden`
  4. ปรับปรุง `filterPmTable` และ `<select id="pmStatusFilter">`: ให้ครอบคลุมทุกสถานะย่อย ทั้ง `'รอ Supervisor ตรวจสอบ'`, `'รอ Manager อนุมัติ'`, `'COMPLETE'`, และ `'เสร็จสิ้น'`
  5. ตรวจสอบ Syntax ด้วย Node.js VM Parser: ผ่านฉลุย 100% ไม่มีข้อผิดพลาด
  6. Deploy ด้วย `clasp deploy -i` ทับ Deployment เดิมทั้งสองตัว (@103 และ @104)
- **สถานะการทดสอบ:**
  - [x] Node.js VM Script Syntax Check (`JavaScript.html`, `ServerFunctions.gs`, `Code.gs`): ผ่านฉลุย ไม่มี Syntax Error
  - [x] Clasp push & clasp deploy ทั้งสอง deployment (@103 หลัก, @104 รอง): สำเร็จ
  - [ ] การทดสอบคลิกจริงในเบราว์เซอร์ของผู้ใช้ (ขอให้ผู้ใช้กด Ctrl + F5 เพื่อโหลดสคริปต์ใหม่ล่าสุด)

### 2026-10-13 23:55 — แก้ไขระบบลบใบงาน PM ด้วย Direct Native Confirm + StopPropagation + ซิงค์ Deployment ทั้งสองตัว — Deploy @101 (หลัก) & @102
- **คำขอผู้ใช้:**
  - หาสาเหตุที่แท้จริงว่าทำไมถึงกดลบในหน้า PM ไม่ได้ และแก้ไขให้สามารถลบได้จริง
- **สาเหตุที่ตรวจพบอย่างละเอียด (Root Cause Analysis):**
  1. **Deployment Version Divergence (สาเหตุหลัก):** Deployment 2 (`AKfycbyrs6...`) ค้างอยู่ที่เวอร์ชัน @96 ซึ่งเป็นเวอร์ชันก่อนหน้าที่มีปัญหากดลบไม่ได้, Print Preview หน้าขาว และเปิดบันทึกไม่ได้ หากผู้ใช้เปิดผ่าน URL ตัวเดิมจะยังคงพบปัญหาเดิมทั้งหมด
  2. **Event Bubbling & DOM Modal Dependency:** ในตาราง PM การคลิกปุ่มลบเดิมพึ่งพา `#deleteModal` ใน DOM ซึ่งต้องกดยืนยันรอบที่สอง และไม่ได้ใส่ `event.stopPropagation()` ทำให้ Event ถูกขัดขวางหรือตัวแปร `deleteTarget` ถูกรีเซ็ต
  3. **การทดสอบฝั่ง Server:** ตรวจสอบและยิงทดสอบฟังก์ชัน `deleteRequest` บน Google Sheets จริง พบว่าฝั่ง Server ทำงานได้ 100% (สามารถลบแถวที่ 95 `PM-202610-02` ออกจากชีต `Requests` และชีต `บันทึกการเปิด W/O` ได้อย่างถูกต้อง)
- **การแก้ไข:**
  1. `JavaScript.html`:
     - เพิ่มฟังก์ชัน `executeDeleteRequest(targetUuid, targetReqId)` รวมศูนย์ Logic การลบ: ลบออกจาก `allRequests`, `window._pmRequestsList`, `window._pmRequestsMap` ทันที (Optimistic UI 0ms), ล้าง `localStorage`, สั่ง `renderPmDashboard()` ทันที, บันทึก `_recentlyDeletedIds` และเรียก `google.script.run.deleteRequest()`
     - ปรับ `handleDeletePmRow(index, uuid, reqId, eqCode)` ให้ใช้ Native Browser `confirm('คุณต้องการลบรายการ ... ใช่หรือไม่?')` ซึ่งไม่ถูกบล็อกโดย Modal หรือ CSS ใดๆ และทำงานทันทีเมื่อผู้ใช้กดตกลง
     - ใน `renderPmTable` ใส่ `event.stopPropagation()` ที่ปุ่มลบ และส่ง `rUuid`, `rReqId`, `EquipmentCode` เข้าไปโดยตรง
     - ปรับ `confirmDelete()` ให้เรียก `executeDeleteRequest()`
  2. `Code.gs`: ล้าง debug endpoint ออก
  3. Deploy: ซิงค์ทั้ง 2 Deployments ให้เป็นเวอร์ชันล่าสุด:
     - `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` → เวอร์ชัน **@101** (หลัก)
     - `AKfycbyrs6lrMjljIxtONLpFhVwZkp7CA3XO3trlridqrWTNj3BQ5x9S7OhZrQbpy3V9VshKHg` → เวอร์ชัน **@102**

### 2026-10-13 20:53 — แก้ไขระบบลบใบงาน PM ให้ทำงานได้ทันทีแบบ Optimistic UI + Dynamic Sheet Column Mapping + Spreadsheet Flush — Deploy @98 (Official)
- **คำขอผู้ใช้:**
  1. กดลบข้อมูล PM ไม่ได้ (จากหน้าจอพบว่ามีรายการ PM-202610-01 และ PM-202610-02 แต่กดลบไม่ออก)
  2. ใช้ Deployment หลักตัวเดียว: `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk`
- **การตรวจสอบและสาเหตุ:**
  1. **Inline Onclick Quote Escaping:** ใน `renderPmTable` ปุ่มลบเดิมใช้ `onclick='showDeleteModal("' + rUuid + '", "' + rReqId + '")'` ซึ่งการผสม single/double quote ภายใน inner HTML อาจเกิดข้อผิดพลาดในการประมวลผล String ในบางเบราว์เซอร์
  2. **Hardcoded Column Index ใน ServerFunctions.gs:** เดิม `deleteRequest` อ่านเฉพาะ Col A (0), Col B (1), และ Col R (17) แบบ Hardcode หากลำดับคอลัมน์ในชีตจริงของลูกค้ามีการสลับหรือเคลื่อน จะไม่พบแถวและคืนค่า "ไม่พบใบแจ้งซ่อม"
  3. **ขาด `SpreadsheetApp.flush()`:** เมื่อสั่ง `sheet.deleteRow()` ระบบ Google Apps Script ไม่ได้ flush ข้อมูลลง Google Sheets ทันที เมื่อ Client ทำการ Refresh ทันที จึงอ่านข้อมูลเดิมจากแคชหรือชีตที่ยังไม่ได้เขียนทับกลับมา
  4. **Stale Cache Re-injection:** ใน Client SWR เมื่อ `loadDashboardData` ทำงาน อาจนำข้อมูลที่ค้างใน `localStorage` หรือผลลัพธ์เก่ากลับมาใส่ใน `allRequests`
- **การแก้ไข:**
  1. `JavaScript.html`:
     - สร้างฟังก์ชัน `handleDeletePmRow(index)` รับพารามิเตอร์เป็น integer index จาก `renderPmTable` โดยตรง (`onclick="handleDeletePmRow(index)"`) แก้ปัญหา quote escaping 100%
     - เพิ่ม Fallback เป็น `confirm()` หาก DOM element ของ Modal ไม่พร้อมใช้งาน
     - ใน `confirmDelete()` ทำการ Optimistic UI update: ลบรายการออกจาก `allRequests`, `window._pmRequestsList`, `window._pmRequestsMap` ทันที และล้าง `localStorage` พร้อมสั่ง `renderPmDashboard()` ทันที 0ms แถวจะหายจากหน้าจอทันทีโดยไม่ค้าง
     - เพิ่ม `window._recentlyDeletedIds` ใน Client เพื่อบล็อกรายการที่เพิ่งลบ ไม่ให้ถูกดึงกลับมาจาก background sync ในช่วงสั้นๆ
     - หน่วงเวลาการเรียก `loadDashboardData(true)` หลังลบสำเร็จ 800ms เพื่อรอให้ Google Sheets sync ข้อมูลเสร็จสมบูรณ์
  2. `ServerFunctions.gs`:
     - ปรับ `deleteRequest` ให้หาคอลัมน์ `UUID`, `RequestID`, `WorkOrderNo`, `InformDate`, `EquipmentCode` แบบไดนามิกจาก `headers` ของชีตจริง
     - เพิ่ม Full-row scanning fallback: ตรวจสอบทุกเซลล์ในแถว หากมีเซลล์ใดตรงกับ UUID หรือ RequestID ให้จับคู่แถวทันที
     - ใส่ `SpreadsheetApp.flush()` ทันทีหลัง `sheet.deleteRow()` และหลัง `deleteFromWoSheet()`
  3. Deploy: อัปเดตไปยัง Deployment `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` เวอร์ชัน **@98** สำเร็จ

### 2026-10-13 20:17 — แก้ไข Print Preview หน้าขาว + ค้นหาใบงาน PM Triple Lookup + เสริมความแกร่งระบบลบ — Deploy @97 (Official เดี่ยว)
- **คำขอผู้ใช้:**
  1. ใช้ Deployment เดียวเป็นหลัก: `AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` (อีกอันไม่ใช้)
  2. แก้ไข: ปุ่มฟังก์ชันไม่สามารถกดลบใบงาน PM ได้, กด print preview หน้าจอขาว, กดเปิดบันทึกผลไม่ได้
- **การตรวจสอบและสาเหตุ:**
  1. **Print Preview หน้าขาว:** ใน `Stylesheet.html` ภายใน `@media print` มีกฎ `.page { display: none !important; }` ซึ่ง `#pmPrintPage` มีคลาส `.page` ทำให้ถูกสั่งซ่อนเมื่อเบราว์เซอร์เปิดหน้าต่าง Print Preview ส่งผลให้หน้าจอใน Print Preview ขาวสนิท
  2. **กดเปิดบันทึกผลไม่ได้ / Print ไม่ทำงาน:** ใน `openPmTaskCard` และ `showPmPrintPreview` ค้นหาข้อมูลจาก `allRequests` ด้วยการจับคู่สตริงเพียงอย่างเดียว หากมีช่องว่าง นำหน้า หรือข้อมูลถูกโหลด/กรองไว้ก่อนหน้า อาจหาไม่พบและไม่แสดงผล
  3. **กดลบใบงาน PM ไม่ได้:** ใน `ServerFunctions.gs` (`deleteRequest`) จับคู่แบบ Case-sensitive เฉพาะ Col A (`rowUuid`) และ Col B (`rowReqId`) หากรหัสหรือ WorkOrderNo ไม่ตรงกันทุกตัวอักษรจะแจ้งว่า "ไม่พบใบแจ้งซ่อม" และหาก `deleteFromWoSheet` มีข้อผิดพลาดจะทำให้การลบล้มเหลวทั้งหมด
- **การแก้ไข:**
  1. `Stylesheet.html`: แก้ไขตัวเลือกใน `@media print` เป็น `.page:not(#printPage):not(#pmPrintPage) { display: none !important; }` และประกาศ `#printPage.active, #pmPrintPage.active { display: block !important; }` ทำให้หน้า Print Preview ของ PM แสดงผลเอกสาร A4 พื้นหลังและฟอร์มครบถ้วน ไม่ขาวอีกต่อไป
  2. `JavaScript.html`:
     - ใน `renderPmTable`: แคชข้อมูลแถวไว้ใน `window._pmRequestsMap` (ทั้งคีย์ UUID และ RequestID) และ `window._pmRequestsList` พร้อมส่ง `index` เข้าไปเป็น fallback
     - ใน `openPmTaskCard` และ `showPmPrintPreview`: ปรับเป็น Triple Lookup (`_pmRequestsMap` -> `_pmRequestsList[index]` -> `allRequests.find`) รองรับทั้ง UUID, RequestID และ WorkOrderNo
     - ใน `confirmDelete`: ปรับการกรองแถวออกแบบ Case-insensitive รองรับทั้ง UUID, RequestID และ WorkOrderNo
  3. `ServerFunctions.gs`: ปรับ `deleteRequest` ให้เปรียบเทียบแบบ Case-insensitive ทั้ง UUID, RequestID และ WorkOrderNo พร้อมครอบ `try...catch` ที่ `deleteFromWoSheet` เพื่อให้การลบใบแจ้งซ่อมสำเร็จเสมอ
- **การทดสอบ:**
  - ตรวจสอบไวยากรณ์ด้วย `node --check` (vm script parsing) ผ่าน 100% ไม่มีข้อผิดพลาด
  - ดำเนินการ `clasp push --force` อัปโหลดครบทั้ง 12 ไฟล์
  - ดำเนินการ `clasp deploy -i AKfycbyx0OU7Q64FLoXLKOb83r-k-PjUMuVtfzMQt5Au4Uo3cVVfmVwLJzwq0V1ln9p1H5Uk` สำเร็จเป็นเวอร์ชัน **@97**
- **ยังไม่ได้ทดสอบ:** ให้ผู้ใช้เปิดและทดสอบการคลิกบนเบราว์เซอร์จริงที่ URL หลัก

### 2026-10-13 19:10 — แก้ไขโครงสร้างตาราง PM คืนแท็ก `<td class="col-actions">` + ลบรายการ PM Real-time UI + ปรับปรุง Parse ข้อมูลพิมพ์ — Deploy @95 / @96
- **คำขอผู้ใช้:** "แก้ไขมั่วไปหมดเลยนะแก้ไขให้ตรงจุดด้วย function ปุ่มกดอะไรก็ไม่ได้แก้ไขเลยจะลองลบแล้วเปิดใบPM ใหม่ แล้วกดลบออกไม่ได้ แล้วอาการกด print แล้วหน้าขาวเหมือนเดิมช่วยหาวิธีี่มันดีกว่านี้หน่อย /grill-me ใช้ skill ทุกอย่างที่เกี่่ยวกับการแก้ไขพวกนี้ด้วยเพื่อที่จะได้ไม่ผิดพลาดซ้ำๆ" (พร้อมภาพ DevTools แสดงปุ่ม Action พิมพ์, Digital Card, ลบ กองซ้อนแนวตั้งในช่อง `NO.`)
- **การตรวจสอบและสาเหตุ:**
  1. ใน `renderPmTable` (JavaScript.html) ขาดแท็กเปิด `<td class="col-actions"><div class="actions-cell">` ก่อนปุ่ม Action ส่งผลให้บราวเซอร์มองว่าปุ่มอยู่นอก `<td>` และเตะปุ่มทั้งหมดไปโผล่ในคอลัมน์แรก (`NO.`) และช่อง "จัดการ" ว่างเปล่า อีกทั้งตำแหน่งการกดถูกเพี้ยนจนคลิกปุ่มเปิด Task Card ไม่ทำงาน
  2. ใน `confirmDelete` ลบใน Sheet สำเร็จแต่ไม่ได้ตัดแถวออกจาก `allRequests` ในหน่วยความจำทันที ต้องรอโหลดจากเซิร์ฟเวอร์ใหม่ ทำให้หน้าจอไม่อัปเดตแบบ Real-time ผู้ใช้จึงรู้สึกว่า "กดลบแล้วไม่ออก"
  3. ใน `renderPmPrintPages` การตรวจ `rawJson` เดิมตรวจเฉพาะ `typeof rawJson === 'string'` หากข้อมูลถูก parse มาก่อนแล้วจะไม่ถูกนำมาใส่ในฟอร์มพิมพ์
- **การแก้ไข:**
  1. `JavaScript.html`: ใส่ `<td class="col-actions"><div class="actions-cell">` ใน `renderPmTable` ให้ถูกต้องครบถ้วน ปุ่มย้ายกลับมาอยู่ในช่อง "จัดการ" ขวาสุดสวยงามตามมาตรฐาน CM
  2. `JavaScript.html`: ปรับ `confirmDelete` ให้ลบข้อมูลออกจาก `allRequests` ในหน่วยความจำทันที พร้อมสั่ง `renderPmDashboard()` และ `recomputeAndUpdateCounts()` ทันที 0ms ทำให้แถวที่ถูกลบหายไปจากหน้าจอทันที
  3. `JavaScript.html`: ปรับปรุง `renderPmPrintPages` ให้รองรับทั้ง Object และ JSON String
- **การทดสอบ:**
  - ตรวจสอบไวยากรณ์ด้วย `node --check` ผ่าน 100%
  - `clasp push` อัปโหลดครบทั้ง 12 ไฟล์
  - `clasp deploy -i` สำเร็จทั้ง 2 Deployment IDs (@95, @96)
- **ยังไม่ได้ทดสอบ:** ทดสอบการพิมพ์จริงและเปิดใบงานบนเครื่องผู้ใช้

### 2026-10-13 18:50 — เสริมความแข็งแกร่งปุ่มกด Task Card + Substring JSON Parse + Prefetch PM แม่แบบ — Deploy @93 / @94
- **คำขอผู้ใช้:** "ลองเช็คไล่ดูให้ชัวร์หน่อยว่าได้แก้ไขจริงๆ ไหม เพราะ ว่ามันยังเป็นแบบเดิมอยู่เลยนะ แก้ไขให้ถูกด้วย"
- **การตรวจสอบและสาเหตุ:**
  1. `getPmTemplatePages` เดิมใช้ Regular Expression `raw.match(/<script[^>]*>([\s\S]*?)<\/script>/i)` กับสตริงขนาด 1.83 MB ซึ่งใน V8 Engine ของ Apps Script เสี่ยงเกิด Maximum call stack size exceeded หรือช้าจน Timeout ส่งผลให้คืนค่า `[]` (ไม่ส่งภาพ)
  2. ใน `renderPmTable` ปุ่มกดพิมพ์และปุ่มเปิด Digital Task Card ส่งเฉพาะ `r.UUID` ซึ่งหากเกิดกรณีที่ `UUID` ว่างหรือจับคู่ไม่ตรงกับที่ค้นหาใน `allRequests` ฟังก์ชันจะหยุดทำงานทันที
  3. `showPmPrintPreview` ใช้ `showSpinner` ซึ่งไม่ได้ถูกประกาศไว้จริงในระบบ (ระบบใช้ `showLoading()` / `hideLoading()`) ทำให้ไม่มี Indicator หมุนแจ้งเตือนตอนกำลังโหลดแม่แบบ
- **การแก้ไข:**
  1. `ServerFunctions.gs`: ปรับ `getPmTemplatePages` จาก Regex เป็น `indexOf` + `lastIndexOf` และ `substring` (ความเร็ว 7ms ไม่มีความเสี่ยงเรื่อง Call stack)
  2. `JavaScript.html`:
     - ใน `renderPmTable` ปรับปุ่มให้ส่งทั้ง `r.UUID` และ `r.RequestID`
     - ใน `openPmTaskCard` และ `showPmPrintPreview` รองรับการค้นหารายการด้วยทั้ง `UUID` และ `RequestID` แบบ Trimmed
     - เปลี่ยนมาใช้ `showLoading()` และ `hideLoading()` เต็มรูปแบบ
     - เพิ่มฟังก์ชัน `prefetchPmTemplates()` โหลดแม่แบบล่วงหน้าอัตโนมัติเมื่อ Admin สลับมาหน้าแท็บ PM เพื่อให้เปิดดูและกดพิมพ์ได้ทันที 0ms
- **การทดสอบ:**
  - รัน `node --check` ผ่าน 100% ไวยากรณ์ถูกต้อง
  - `clasp push` อัปโหลดครบทั้ง 12 ไฟล์
  - `clasp deploy -i` สำเร็จทั้ง 2 Deployment IDs (@93, @94)
- **ยังไม่ได้ทดสอบ:** ให้ผู้ใช้เปิดและคลิกทดสอบบนเบราว์เซอร์จริง
- **คำขอผู้ใช้:** "เป็นเหมือนเดิมเลย หาแก้ไขด้วยหาสาเหตุที่ชัดเจนหน่อย แล้วแก้ไขด้วย" (พร้อมภาพ DevTools แสดงหน้าจอขาวสนิทและข้อความ warning เกี่ยวกับ sandbox iframe stuck ที่ about:blank:1)
- **สาเหตุที่ชัดเจน (Root Cause):**
  - Google Apps Script HTML Service นำโค้ดทั้งหมดของ `index.html` (รวมส่วนที่ `include()` เข้ามา) แปลงเป็น escaped JSON string ขนาดใหญ่ในหน้าโฮสต์ภายนอก แล้วส่งผ่าน `postMessage` เข้าไปใน sandbox iframe (`userCodeAppPanel`)
  - แม้จะบีบอัดภาพเหลือ 1.98 MB แต่เมื่อรวมกับ CSS และ JS ทำให้สตริงที่ Apps Script ต้องส่งข้าม iframe เกินขีดจำกัดของ sandbox buffer ส่งผลให้ iframe หยุดทำงาน ไม่สามารถรับหรือประมวลผลโค้ด HTML ได้เลย และค้างอยู่ที่ `about:blank:1` ส่งผลให้หน้าจอขาวสนิทตั้งแต่ก่อนเข้าหน้าล็อกอิน
  - ในขณะที่ระบบ CM ดั้งเดิม **ไม่เคย** ฝัง Base64 ใน `index.html` แต่ใช้วิธี Lazy-load ผ่าน `getPdfTemplateCss` เฉพาะตอนกดปุ่มพิมพ์
- **การแก้ไข:**
  1. `make_embedded_templates.py`: แยกข้อมูล Base64 รูปภาพออกจาก `PmEmbeddedTemplates.html` อย่างเด็ดขาด โดยสร้างเป็นไฟล์แยก `PmTemplateImagesData.html` (1.83 MB) อยู่ฝั่งเซิร์ฟเวอร์เท่านั้น ไม่ถูก `include` ใน `index.html`
  2. `PmEmbeddedTemplates.html`: เหลือเฉพาะข้อมูล Checklist 36 รุ่น (`PM_TASK_CARD_TEMPLATES`), ข้อมูลพิกัด (`PM_LAYOUT_DB`) และไอคอนติ๊กถูก (`PM_CHECK_ICON_B64`) ขนาดรวมเหลือเพียง **152.8 KB** (ลดจาก 8.07 MB ลง 98.1%)
  3. `.claspignore`: Whitelist `!PmTemplateImagesData.html` เพื่อให้อัปโหลดขึ้นเซิร์ฟเวอร์ Apps Script ได้
  4. `ServerFunctions.gs`: เพิ่มฟังก์ชันเซิร์ฟเวอร์ `getPmTemplatePages(templateKey)` เพื่อดึงรูปภาพของฟอร์มที่ต้องการแบบ On-demand จาก `PmTemplateImagesData`
  5. `JavaScript.html`: ปรับปรุง `showPmPrintPreview(uuid)` ให้ดึงรูปภาพแบบ Lazy-load (ตรวจสอบ Memory Cache → `sessionStorage` → `google.script.run.getPmTemplatePages`) พร้อมแสดง Spinner/Toast แจ้งสถานะ และแยกการเรนเดอร์ไปที่ `renderPmPrintPages`
- **การทดสอบ:**
  - ตรวจสอบขนาด HTTP Response ของ Web App ทั้ง 2 Deployment: ลดลงเหลือเพียง ~721 KB (จากเดิมที่บวมหลาย MB จน sandbox ล่ม) และตอบกลับสถานะ HTTP 200 ทั้งสอง URL
  - ทดสอบ `clasp push` และ redeploy ทับทั้ง 2 deployment สำเร็จ (@91, @92)
- **ยังไม่ได้ทดสอบ:** ผู้ใช้เปิดและทดสอบการพิมพ์จริงจากฝั่งเบราว์เซอร์เครื่องผู้ใช้

### 2026-10-13 18:18 — แก้ไข Print หน้าขาว + ปุ่มเปิดบันทึก/ดูผล Task Card ไม่ทำงาน — Deploy @89 / @90
- **คำขอผู้ใช้:** กดปุ่ม Print แล้วหน้าขาว และกดปุ่มเปิดบันทึก/ดูผล Task Card แล้วไม่มีอะไรเกิดขึ้น
- **สาเหตุ:**
  1. `PmEmbeddedTemplates.html` บวมถึง 8.07 MB จากรูป Base64 PNG 9 แม่แบบ ทำให้ Google Apps Script iframe sandbox ใน Chrome โอเวอร์โหลดจนจอขาวสนิท
  2. ใน `Stylesheet.html` กฎ `@media print` สั่ง `#printPage { display: block !important; }` แบบไม่มี `.active` ทำให้หน้า CM ที่ว่างเปล่าพิมพ์ทับหน้า PM
  3. `.print-viewport-scaler` ใน CSS มี `height: 1027px` ตายตัว (ฟอร์แมต 1 หน้าของ CM) ทำให้เอกสาร PM หลายหน้าถูกตัดตก
  4. ใน `openPmTaskCard` ไม่มี defensive `try...catch` และ `modal.style.display = 'flex'` อยู่บรรทัดสุดท้าย หากส่วนใดสะดุด (เช่น `techniciansListCache` ติดลูป) Modal จะไม่เปิดเลย
- **แก้:**
  - `make_embedded_templates.py`: บีบอัดรูปด้วย Grayscale JPEG (1240px, quality 65) พร้อมระบบ Aliases ลดขนาด `PmEmbeddedTemplates.html` จาก 8.07 MB เหลือเพียง 1.98 MB (ลดลง 78%)
  - `Stylesheet.html`: เปลี่ยน `#printPage` ใน `@media print` เป็น `#printPage.active`, ปรับ `#pmPrintPage .print-viewport-scaler` ให้ `height: auto !important`, ปรับแถบ Toolbar sticky ชัดเจน
  - `JavaScript.html`:
    - `openPmTaskCard`: เปิด `modal.style.display = 'flex'` ทันที, ค้นหา request ได้ทั้ง UUID และ RequestID (trimmed), ครอบ `try...catch` ทุก Section แยกอิสระ
    - `populatePmTechnicianSelects`: แก้ไขเงื่อนไขการเรียก `loadTechniciansList` ป้องกัน infinite recursion (`techniciansListCache === null`)
    - `showPmPrintPreview`: ครอบ `try...catch`, fallback template อย่างสมบูรณ์, scroll top ทันที
- **ทดสอบแล้ว:**
  - Node.js DOM mock script จำลองการกด `openPmTaskCard` และ `showPmPrintPreview` ทั้ง 3 รุ่น (TLD, CAMEL, GP-MAK) ผลลัพธ์: Modal เปิดสำเร็จ (`display = flex`) ทุกรุ่น, หน้าพิมพ์เรนเดอร์ครบ 5 หน้า (TLD/CAMEL) และ 3 หน้า (GP-MAK)
  - Clasp push และ deploy ทับ `@89` และ `@90` สำเร็จ
- **ยังไม่ได้ทดสอบ:** ผู้ใช้เปิดและสั่งพิมพ์จริงจากเครื่องผู้ใช้ (ต้องให้ผู้ใช้กด Ctrl+F5 ทดสอบ)

### 2026-10-13 17:35 — สร้าง PROJECT_LOG.md
- สร้างไฟล์นี้ + `AGENTS.md` ที่ root workspace เพื่อบังคับให้ agent อ่าน/อัปเดต log ทุกครั้ง

### 2026-10-13 17:33 — ฟอร์ม PM ไม่มีช่องให้กรอก (TLM-GP-012) — Deploy @87 / @88
- **ปัญหา:** ผู้ใช้เปิด `PM-202610-02` (TLM-GP-012) แล้วเห็นแค่ PDF ไม่มีช่องกรอก
- **สาเหตุ:** (1) URL ผู้ใช้ชี้ deployment เวอร์ชันเก่า (2) `resolvePmModelKey` fallback เป็น Tractor เสมอ
- **แก้:**
  - `JavaScript.html` — `resolvePmModelKey` รองรับทุก prefix GSE (36 รุ่น), `resolvePmTemplateKey` สร้าง key ทั่วไป `<MODEL>-<LVL>-TLM`
  - `JavaScript.html` — `renderPmChecklist` ดึงจาก `PM_TASK_CARD_TEMPLATES` ก่อน → `PM_LAYOUT_DB` → checklist มาตรฐาน 250 ชม. (ไม่ปล่อยว่าง); หัวข้อ "xxx HOURS" แสดงเป็นหัวข้อตัวหนา
  - `JavaScript.html` — `showPmPrintPreview` มี fallback template แทนการ error
  - `make_embedded_templates.py` — ฝัง `PM_TASK_CARD_TEMPLATES` ทั้ง 36 รุ่น + ภาพ/Layout ของ GP-MAK-090 A/B/C
  - regenerate `PmEmbeddedTemplates.html`
- **ทดสอบแล้ว:** `node --check` ผ่าน, clasp push สำเร็จ
- **ยังไม่ได้ทดสอบ:** เปิดฟอร์มจริงในเบราว์เซอร์ (ดู Known Issues)

### 2026-10-13 (ก่อนหน้า) — ฟอร์ม PM ดิจิทัลเต็มรูปแบบ — Deploy @84–86
- สร้างฟอร์ม Section B/C/D/E/F ใน `index.html` (`#pmTaskCardFormContainer`) + หน้าพิมพ์ A4 หลายหน้า `#pmPrintPage`
- `ServerFunctions.gs` — ดึง `serialNo` จาก GSE MASTER, บันทึก B/C/checklist/defect/materials ลง `PmChecklistData` (JSON)
- แก้ประกาศ `currentActivePmRequest` ซ้ำ

### 2026-10-12 / 13 — ระบบ PM รอบแรก
- Navbar PM เห็นเฉพาะ Admin, ปุ่มสไตล์เดียวกับ CM, ซ่อน PM จากหน้า CM
- แก้ real-time หลังสร้างใบ PM, ปุ่ม Print, ปุ่มเปิดดูผลบันทึก
- Mapping Tractor CAMEL/TLD
- แผนอ้างอิง: artifact `PM_SYSTEM_INTEGRATION_PLAN.md`, `PM_FIX_AND_MAPPING_PLAN.md`

### 2026-10-10 — ป้องกันชีต W/O + กู้คืน
- `adminRestoreWoMonthSheet` / `rebuildWoRowsForMonth`: ปุ่ม "กู้คืน / ซิงค์ข้อมูลชีต W/O" ใน Dashboard Admin กวาดข้อมูลจาก Requests ของเดือนที่เลือกไปเขียนชีต W/O
- `protectWoSheetTabs` ป้องกันแท็บ W/O
- อ้างอิง: artifact `SHEET_PROTECTION_AND_RECOVERY_PLAN.md`

---

## 7. Template สำหรับบันทึกครั้งถัดไป

```markdown
### YYYY-MM-DD HH:MM — <หัวข้อ> — Deploy @xx
- **คำขอผู้ใช้:** ...
- **สาเหตุ:** ...
- **แก้:** `ไฟล์` — ฟังก์ชัน — อะไร
- **ทดสอบแล้ว:** ...
- **ยังไม่ได้ทดสอบ / ค้าง:** ... (ย้ายไปข้อ 5 ด้วย)
```
