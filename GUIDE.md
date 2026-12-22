# PPTC Christmas Day • Reindeer Race

## สำหรับครู
1. เปิด /admin จากคอมพิวเตอร์ ใส่รหัสผู้จัดส่วนตัว กรอกจำนวนคนจริง 1–80 คน เลือก 1–8 ทีม สูงสุดทีมละ 10 คน ระบบให้มีทีมเดียวเมื่อซ้อมคนเดียว
2. เปิดจอสนามแข่ง /display ย้ายไปโปรเจกเตอร์และกดเต็มจอ เปิดเสียงเฉพาะจอใหญ่ ให้ผู้เล่นสแกน QR หรือเข้า /play ด้วยรหัสหกหลัก ใช้ชื่อเล่นเท่านั้น
3. ตรวจยอดออนไลน์ ครูแตะชื่อเพื่อนำคนที่เข้าเกินออกได้ในล็อบบี้ ถ้าคนมาไม่ครบให้ปรับยอด กรณีจำนวนทีมไม่เหมาะให้สร้างห้องใหม่
4. กดซ้อม 15 วินาที กดตอนสีเขียว หยุดตอนเตือนและไฟแดง กดตอนสีทองได้ระยะทางสองเท่า กดตอนแดงหลังช่วงผ่อนผันจะติดน้ำแข็ง 2 วินาทีหลังไฟแดง
5. เริ่มเมื่อครบและออนไลน์ทุกคน เลือกหยุดชั่วคราวหากต้องแก้เครือข่าย ผู้เล่นควรใช้เบราว์เซอร์และอุปกรณ์เดิมเมื่อกลับมาหลังหลุด ระหว่างพักระหว่างรอบต้องให้ทุกคนกลับมาออนไลน์เพื่อเริ่มรอบถัดไป
6. แข่ง 800 / 1,000 / 1,200 เมตร รอบละไม่เกิน 120 วินาที ทุกทีมเข้าเส้นชัยหรือหมดเวลาจะสรุปคะแนนอัตโนมัติ ปุ่มจบรอบยืนยันคะแนนก่อนเวลา ทีมที่เข้าเส้นชัยรอทีมอื่นได้
7. ผลรอบแรกและสองให้ 100, 80, 60, 50, 40, 30, 20, 10 ตามอันดับ รอบสามสองเท่า เสมอรับแต้มอันดับเดียวกัน คะแนนรวมเท่ากันดูอันดับรอบสุดท้าย ถ้าเท่าอีกครองแชมป์ร่วม ปิดห้องหลังเก็บผลแล้วออกจากระบบ

ทุกทีมเคลื่อนที่ 5 เมตรเมื่อสมาชิกกดคนละครั้ง (สูงสุด 4 ครั้ง/วินาทีต่อคน) พายุลดระยะครึ่งหนึ่ง ช่วงกล่องของขวัญสะสมเฉลี่ย 10 ครั้งต่อคนได้โบนัส 30 เมตร ผู้จัดสั่งแทรกเหตุการณ์ได้

## Development
Node.js 22.13+ or 24. Run npm ci, npm test, npm run load. For offline development set HOST_PIN in an ignored .env file and run npm start on localhost:3000. No database is written by npm run load. The test uses a separate local server on port 31376. Use only synthetic data for tests.

## Render + Supabase
Use one long-lived Node web service, npm ci --omit=dev, npm start, Singapore, one instance. No extra static site required. Health check /healthz. Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, RACE_SECRET and HOST_PIN privately in Render. Never upload credentials. For a fresh database provision schema.sql with the correct hash. No service role key is needed. Public Git URL deployments require manual deployment after repository changes.

One game at a time per instance. Table reindeer_games holds a JSON snapshot per room with hashed seat identifiers, aliases, team membership, round history and progress. The server saves roughly every 5 seconds during play and on transitions. A restart restores the last committed race paused. If storage is unavailable after launch, pending saves remain in memory and may be lost on restart. Check storage before closing. Limit retention of nicknames to the period needed by the school. No raw taps or admin passwords are written to the database.

