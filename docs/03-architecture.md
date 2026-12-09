# BlueBloom implementation architecture

## Provisional stack

Web-first: Next.js + TypeScript, Postgres, private object storage, durable background worker/queue, server-side Venice adapter, Remotion/FFmpeg export worker. Chọn nhà cung cấp auth/DB/storage/queue sau khi so deployment constraints và chi phí; chưa tạo tài khoản hay provision service. Không chạy video render dài trong request web hoặc phụ thuộc một serverless timeout.

Repo tương lai có apps/web, apps/worker và packages/domain, packages/venice, packages/render. Hiện folder chỉ chứa kế hoạch. Chỉ tách package khi có use case thật; không dựng framework lớn trước vertical slice.

## AI boundary

Mọi text/image/video/audio inference đi qua Venice. Bắt đầu với một model text, một model ảnh và một model image-to-video đã được thử trên tài khoản thật; chọn bằng quality/cost/completion benchmark, không bằng số lượng model. Cache capability catalog có TTL; model không khả dụng hiện lỗi rõ, không fallback ngoài Venice.

Remotion giữ text, logo, typography và lắp shot; nó không thay Venice sinh footage. Không chạy code tùy ý do model tạo trong render worker: model xuất storyboard/timeline dữ liệu có schema, renderer dùng component đã cho phép. Giới hạn file size, duration, resolution và tài nguyên worker.

## Data model

User; Project; BrandKit; BriefVersion; Direction; Asset; AssetVersion; Storyboard; Shot; GenerationJob; RenderJob; CostQuote; CreditReservation; LedgerEntry; Export; ShareLink; Feedback. Từng AssetVersion giữ parent/reference provenance, model, tham số, thời điểm và cost; metadata nhạy cảm phải có ACL và retention.

## Job state machine

Draft → quoted → approved → credits_reserved → queued → provider_accepted → processing → retrieving → ready → reconciled.

Nhánh lỗi: failed_before_accept; unknown_after_submit; provider_failed; retrieval_failed; cancelled. Persist queue_id của Venice ngay khi có. Nếu timeout ở submit mà chưa biết provider nhận chưa, giữ unknown và reconcile; không auto-submit job mới. Local idempotency key ngăn double-click trong DB, không giả định provider có idempotency support.

Video API được Venice mô tả là queue/retrieve và không có endpoint list toàn bộ job; lưu queue_id là trách nhiệm của ứng dụng. [Video API](https://docs.venice.ai/guides/media/video-generation).

## Credits and reconciliation

Quote snapshot có expiry/model/params hash. Khi thay tham số phải re-quote. Reserve trong một DB transaction, khóa balance để không overspend khi chạy nhiều job. Settle theo giá chính sách đã duyệt và provider receipt khi có; release phần dư. Lỗi chưa rõ charge → chờ reconcile, không vừa refund vừa trả result không kiểm soát. Ledger bất biến, adjustment entry thay vì sửa balance trực tiếp.

Trước paid alpha cần test double-submit, retry sau timeout, refresh, worker restart, out-of-order completion, thiếu balance, quote hết hạn và upstream đã charge nhưng download lỗi. Fake provider fixtures chỉ dùng trong test; demo dùng thật hoặc ghi rõ demo.

## Asset privacy

Storage private mặc định; signed URLs ngắn hạn đủ cho provider fetch, không public bucket. Authorize source, derivative, thumbnail, export và share separately. Reference URLs cần chống SSRF: không localhost/private IP, redirect tới mạng nội bộ hoặc file quá lớn. Không có URL import ở P0 nếu chưa hoàn thành kiểm tra.

Không gửi nội dung prompt, reference hay secret vào analytics. Project retention, upstream video deletion, share revocation và backup deletion window phải được mô tả trước public launch. Venice privacy theo model không tự bảo vệ database của BlueBloom. [Privacy](https://docs.venice.ai/overview/privacy).

## Observability and release

Job IDs, state transitions, non-content error codes, latency, provider spend và ledger reconciliation. Kill switch theo model và theo global budget. Dev/staging/prod tách secrets, media và ledger. Production deploy cần gate types, meaningful tests, build, runtime job flow và restore exercise; không kế thừa auto-push main của repo khác.
