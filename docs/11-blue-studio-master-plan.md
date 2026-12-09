# Blue Studio — Master Plan (Flagship Studio + Free Craft Micro-Tools)

**Ngày cập nhật:** 2026-12-06 · **Thương hiệu:** Blue Studio (`tryblue.studio` / `useblue.studio`) · **Repo:** `blue-studio`  
**Concept:** *The Private Blue Room for Design, Art & Video — Powered by Venice* (Cobalt Clean `#0047FF` kiểu `make.design`, kết hợp `tryjuice.ai`, `antseed.com` và mô hình phân phối **"One Spine, Many Surfaces"** từ `@sumitthq`).

---

## 1. Kiến trúc hệ sinh thái 2 tầng ("One Spine, Many Surfaces")

Học từ `@sumitthq` (tạo 21K–27K views & 200–316 bookmarks dù dưới 1K followers bằng các craft tools miễn phí/open-source, dồn chuyển đổi về 1 SaaS thu tiền duy nhất):

### Tầng 1: Flagship Paid Product — **Blue Studio** (Venice-Powered)
Sản phẩm thu tiền cốt lõi phục vụ cả Web2 founders/designers lẫn Web3/Base & AI coding agents:
- **Core Spine:** `Brief / Prompt → Format × 16 Taste Presets → 1–4 Variants → 1-Click Use as Reference & Local Edit → 3-Step Video Director (First/Last Frame → Quote & Animate → Deterministic FFmpeg MP4) → Curated ZIP Pack`.
- **Lợi thế khác biệt:**
  - **Taste-First (Zero AI Slop):** 5 Creative Formats × 16 Taste Presets biên dịch thành ràng buộc art-direction thật.
  - **Private by Default (Venice):** Zero data retention theo năng lực model, minh bạch privacy tier và báo giá/reserve trước khi chạy.
  - **Web2 + Web3 Native:** Thanh toán thẻ Web2 (subscription / credit packs có spend cap) song song với Base USDC / x402 / Crossmint card (0 ETH gas).
  - **Agent-Native từ ngày 1:** REST API có quote/cap + MCP Design Skill + `/llms.txt`.

### Tầng 2: Phễu Free / Open-Source Craft Micro-Tools *(triển khai theo nhịp từng drop sau MVP Production)*
Mỗi tool giải quyết 1 việc cực rõ trong `<5 giây` không cần login, đóng vai trò **bookmark magnet** trên X và dẫn tự nhiên về **Blue Studio**:
1. **Blue Film (Browser Launch Film Maker — Remotion):**
   - Đóng gói các template Remotion sẵn có (từ Quadra/BlueAgent) thành web app miễn phí giúp founder Web2/Web3 tạo launch video ngay trên trình duyệt.
   - *Cầu nối về Flagship:* Nút *"Generate custom visuals & motion clips in Blue Studio"* khi người dùng muốn sinh artwork/footage riêng bằng Venice.
2. **Blue Taste Skill (`SKILL.md` + `/llms.txt` + MCP):**
   - Open-source bộ Taste Presets của Blue Studio kèm các hệ thẩm mỹ đặc trưng (*Cobalt Room*, *Swiss Grid*, *Q-001 Retro OS*, *Elysium Fluted-Glass*, *Swiss Monolith*, *Wallet UX*) cho Claude, Cursor, Codex và Antigravity.
   - *Cầu nối về Flagship:* Agents có thể gọi trực tiếp MCP/REST API của Blue Studio để render ảnh/video thật theo đúng Taste Preset.
3. **Blue Tools (100% Client-Side Creative Utilities):**
   - Không cần đăng nhập, chạy hoàn toàn trên trình duyệt: OG Card / X Banner Maker (Cobalt Clean), nén/cắt clip chuẩn X, trích xuất First/Last Frame từ video, và công cụ kiểm tra Venice API Key/catalog.
   - *Cầu nối về Flagship:* Link nhẹ *"Open in Blue Studio"* để đưa frame/asset vừa xử lý vào dự án chính.

---

## 2. Lộ trình triển khai tổng thể

### Giai đoạn 1 & 2 — Brand, Taste System & Studio UX *(Đã xong bản Local Alpha)*
- [x] Đổi tên thư mục sang `blue-studio` & launcher `BlueStudio.command`.
- [x] Rebrand **Blue Studio** (`tryblue.studio`), logo khung phòng xanh Cobalt (`#0047FF`), giao diện sạch kiểu `make.design`.
- [x] Hệ thống `5 Formats × 16 Taste Presets` + tạo song song `1–4` biến thể + scale reserve an toàn.
- [x] Gallery-First + Floating Prompt Dock + 1-click `Use as reference` + Privacy badge theo model Venice.
- [x] 3-Step Video Director (`First / Last Frame` → Quote & Animate → Local FFmpeg Render MP4 + ZIP).
- [x] Xác minh `typecheck`, `23/23 tests`, và `production build` pass.

### Giai đoạn 3 — Production Launch Gates (Cổng phát hành công khai cho Flagship)
1. **Zero-Login Demo Mode (`<5s`):** Giữ đường vào `/studio?demo=1` và chế độ thử Taste Matrix/Brief không cần đăng nhập; chỉ yêu cầu đăng nhập/credit ở bước chạy AI thật hoặc lưu cloud.
2. **Auth & Cloud Data Layer:** Email/Passkey + optional wallet link (Base 8453), Postgres + immutable credit ledger, private object storage (R2/S3) với expiring signed URLs & SSRF guards, distributed worker queue + reconciliation UI.
3. **Hybrid Billing (Web2 + Base):** Thẻ Web2 (Stripe / Crossmint) + Base USDC / x402 (0 ETH gas), giữ nguyên kỷ luật upfront quote & spend cap.
4. **Agent-Native Surface:** Xuất bản `/llms.txt`, `SKILL.md`, REST API (quote → approve → status) và MCP server cho **Blue Studio**.

### Giai đoạn 4 — Launch Phễu Craft Micro-Tools & Phân phối trên X
- Áp dụng 3 quy tắc của `@sumitthq` cho từng lần ra mắt:
  1. **Zero-Login Demo:** Dùng ngay trong `<5 giây`.
  2. **Bookmark Bait > Hot Takes:** Luôn kèm video demo 15–40 giây sắc nét + reply `"open source btw"` (với các micro-tool/skill open-source).
  3. **Agent-Native:** Mỗi micro-tool đều có `/llms.txt` hoặc `SKILL.md` ngay ngày đầu.
- Thứ tự drop đề xuất: **Drop 1:** `Blue Taste Skill` (nhanh nhất, tận dụng ngay 16 Taste Presets vừa build) → **Drop 2:** `Blue Film` (Remotion browser launch film maker) → **Drop 3:** `Blue Tools` (client-side OG/Banner/Frame utilities).

---

## 3. Tài liệu tham chiếu nội bộ
- Nghiên cứu hệ sinh thái: `research/studio-ecosystem-playbook-2026-12-06.md`
- Kiến trúc lõi & Job State Machine: `docs/03-architecture.md`
- Ranh giới kinh doanh & tách BlueAgent: tài liệu nội bộ (không công khai)
- Trạng thái alpha & QA nền: `docs/08-alpha-status.md`, `docs/10-interface-release.md`


---

## 4. Bổ sung Case Study: `@AbhinavXJ` (`jellykit.site`) — Công thức "12-Hour Viral Utility Drop"

### Sự kiện thực tế (30/11/2026)
- **Sản phẩm:** `jellykit.site` — bộ 500+ tiện ích web (PDF, ảnh, data, code, security) chạy **100% client-side** (không upload server, không login, không quảng cáo), được Abhinav Jha (`@AbhinavXJ`) build trong khoảng **12 giờ**.
- **Hook đăng X:** Chỉ 5 từ — **`"college students thank me later"`** + link.
- **Kết quả:** Hàng chục triệu lượt xem, **>1 triệu bookmarks**, **>3 triệu users**.

### 3 bài học cốt lõi & cách áp dụng vào **Blue Studio**
1. **Hook gọi đích danh tệp lớn + giải quyết nỗi đau tức thì:** Không khoe công nghệ; đánh thẳng vào phản xạ **Bookmark để dùng sau** (ví dụ cho tệp của Blue Studio: *"founders & designers thank me later — 100% local creative kit, 0 ads, 0 login, 0 uploads"*).
2. **Client-side 100% = Chịu tải triệu user với chi phí `$0`:** Mọi micro-tool phễu của Blue Studio bắt buộc chạy local trên trình duyệt (Canvas API / WebAssembly / client-side image & frame extractor) để nếu viral mạnh cũng không cháy tiền server hay Venice API.
3. **Khắc phục điểm yếu monetization của JellyKit:** JellyKit viral cực mạnh nhưng thiếu SaaS thu tiền ở tầng sau (chỉ thu qua sponsorship / Buy Me a Coffee). **Blue Studio** kết hợp **sức nổ bookmark của JellyKit (`@AbhinavXJ`)** với **cấu trúc chuyển đổi SaaS của Glyph (`@sumitthq`)**:
   - **Drop tốc chiến (12h sprint) — Blue Studio Creative Kit (`/tools` trên `tryblue.studio`):** 100% client-side, 0 login, tập trung vào các tool creator dùng hằng ngày (trích xuất Color Palette/Tokens, xóa EXIF, nén/crop 1:1 · 9:16 · 16:9, OG Card / X Banner Cobalt Clean, trích xuất First/Last Frame từ MP4, và 16 Taste Preset Prompt Builder) → gắn nút chuyển tự nhiên **"Open in Blue Studio →"** cho các tác vụ AI Venice trả phí.
