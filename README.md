# Blue Studio

**Ngày bắt đầu: 04/12/2026 · Giai đoạn: local alpha · Founder: Shun**

Blue Studio là công cụ sáng tạo gồm ba phần: **làm hình ảnh, làm video và chat**. Nó giúp founder và creator biến một brief thành bộ nội dung cùng thương hiệu: hình ảnh, video ngắn và nội dung đăng. Blue Studio được phát triển tiếp từ BlueAgent và xây lại trên Venice. Toàn bộ AI được định tuyến qua Venice. Đã kiểm thử cả chat, ảnh, edit và video bằng key riêng; phim demo và ZIP nằm trong `output/`. Chat điều khiển project; canvas, asset library và storyboard là nơi chỉnh sửa kết quả.

**Brand được chốt:** Blue Studio (trước đây là BlueBloom; tài liệu cũ có ngày trong `docs/` và `research/` vẫn giữ tên cũ như hồ sơ lịch sử). **Ticker dự kiến do founder chọn:** $BBB. Chưa phát hành token, chưa xác nhận khả dụng tên/domain/ticker, chưa có quan hệ bảo trợ chính thức với Base hoặc Venice.

## Kết quả ngày đầu

Đã có ứng dụng local gồm project/brief, Canvas, Chat, Assets, Storyboard, upload reference, báo giá và phê duyệt generation, export ZIP và render MP4. Sample pack dùng artwork tự thiết kế, không giả là kết quả Venice. Chưa deploy, gửi outreach hay thay đổi Blue Agent.

Chạy với Node >=22.13 và FFmpeg đã cài:

```sh
npm install
npm run studio
```

Có thể mở `BlueStudio.command` để chạy cả web và worker. Mở http://127.0.0.1:3107 để xem landing; vào `/studio`, chọn **Explore the launch demo** để kiểm tra bản thật đã duyệt mà không gọi thêm AI. Canvas / Storyboard / Assets / Brief đều có sẵn; sửa scene rồi chuyển tab sẽ lưu, refresh giữ project. Bản demo import là bản sao riêng, không sửa master. Đặt key riêng ở `.env.local` theo `.env.example`, rồi khởi động lại web và worker. Kiểm tra kết nối bằng `npm run venice:check` (gọi API thật, có thể mất phí). Tổng ngân sách kiểm thử được chặn tối đa $5; reserve là trần bảo vệ, chưa phải hóa đơn actual usage. Không tự retry generation khi chưa biết provider đã tính phí hay chưa.

Kiểm tra: `npm run typecheck`, `npm test`, `NEXT_DIST_DIR=.next-verify npm run build`.

Xem [trạng thái và điều kiện phát hành](docs/08-alpha-status.md) trước khi dùng với người dùng thật.

## Hướng đi

Một brief → chọn hướng visual → tạo ảnh → storyboard → video ngắn → export pack. Điểm khác biệt cần chứng minh là sửa được từng phần, giữ brand/nhân vật qua nhiều đầu ra và biết chi phí trước khi chạy. Không cạnh tranh bằng số model hay chỉ thêm một model picker.

Tham chiếu giao diện và định vị: [make.design](https://make.design/) (prompt → sửa nhanh bằng chat, giao diện sạch) và [antseed.com](https://antseed.com/) (landing rõ hành động, demo thật, privacy và giá minh bạch). Chỉ học cách trình bày, không sao chép brand hay tuyên bố của họ; xem `research/`.

Định vị tiếng Anh: **A Venice-powered creative workspace for turning ideas into launch-ready visuals and short videos.**

## Đọc theo thứ tự

1. [Product brief](docs/01-product-brief.md): người dùng, khác biệt, MVP và phạm vi.
2. [Trải nghiệm](docs/02-experience.md): workflow, màn hình, chuẩn visual.
3. [Kiến trúc](docs/03-architecture.md): Venice-only AI, jobs, lưu trữ, credits.
4. [Roadmap](docs/04-roadmap.md): lịch 30 ngày và cổng nghiệm thu.
5. [Ngày làm việc đầu tiên](docs/07-day-one.md): quyết định, việc đã làm, việc tiếp theo.
6. [Nguồn nghiên cứu](research/sources.md).

## Thước đo chính

**Weekly export creators:** số người dùng thật xuất ít nhất một asset họ đánh dấu dùng được trong tuần. Theo dõi riêng ai thực sự đăng nội dung; download không đồng nghĩa publish.

Mục tiêu alpha, chưa phải kết quả: 10 design partners; ít nhất 6/10 xuất được pack không cần founder thao tác hộ; ít nhất 4/10 quay lại trong 7 ngày. Tiếp tục đầu tư khi đầu ra có chất lượng, chi phí kiểm soát được và có người sẵn sàng trả tiền.

"Tốt hơn 100 lần" được chuyển thành yêu cầu chất lượng cụ thể: ít bước hơn, sửa cục bộ, không mất tài sản, báo chi phí rõ và output đủ tốt để đăng. Không sử dụng 100× như tuyên bố hiệu năng marketing.

## Việc tiếp theo

Hoàn thiện vertical slice trong đợt 2–3 ngày: kiểm thử Venice thật trong trần $5 khi key sẵn sàng, sửa kết quả ảnh/video, hoàn thiện trải nghiệm và chuẩn bị bản demo. Auth thật, lưu trữ production và thanh toán là cổng bắt buộc trước public launch.

## Interface release

Landing, Studio, Guide và Privacy đã có bản review. Xem `docs/10-interface-release.md` cho bằng chứng QA và các gate còn lại trước public launch.
