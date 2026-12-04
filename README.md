# Thiệp cưới Xuân Bộ & Thu Trang

Website thiệp cưới độc lập, viết bằng HTML5, CSS3 và Vanilla JavaScript ES modules. Giao diện được dựng theo đặc tả `CODEX_SPEC.md` với phong cách Minimalism Dark Red: đỏ rượu vang, vàng đồng, giấy kem và bố cục mobile-first.

## Chạy bằng VS Code Live Server

1. Mở thư mục này trong VS Code.
2. Cài extension **Live Server** nếu máy chưa có.
3. Nhấp phải vào `index.html` → **Open with Live Server**.
4. Truy cập URL được mở, bấm **Mở thiệp** hoặc lướt dọc qua các trang. Vuốt ngang ngay trên album để đổi ảnh. Thêm `?open=1` để đi thẳng đến trang Hai gia đình.

Thiệp chạy trực tiếp bằng Live Server. Great Vibes, Cormorant Garamond và Be Vietnam Pro được tải từ Google Fonts về `assets/fonts/` kèm giấy phép OFL, để điện thoại dùng font trực tiếp từ máy phục vụ thiệp.

## Những file chính

- `index.html`: các trang thiệp và hộp thoại album, hộp quà.
- `style.css`: design system, responsive mobile-first, giấy/hoa/trang trí, dialog và reduced motion.
- `script.js`: render dữ liệu, album, lightbox, countdown, lịch Google, RSVP, sổ lưu bút, bản đồ và hộp quà.
- `pager.js`: hiệu ứng mở thiệp và hiện dần từng khối khi khối đó đi vào tầm nhìn.
- `config.js`: toàn bộ dữ liệu thiệp cần thay đổi.
- `assets/`: ảnh trong manifest và video tham chiếu `assets/video/demo.mp4`. Đoạn 00:09–00:12 là mốc cho hiệu ứng mở thiệp và ảnh trồi lên từ phong bì. Đoạn 00:25–00:30 là mốc cho chuyển ảnh theo phối cảnh 3D.

## Thay thông tin thiệp

Chỉnh các trường trong `config.js`:

- `groom`, `bride`: tên, cha mẹ và địa chỉ.
- `events`: tên lễ và ngày âm lịch. Tiệc cưới dùng ngày dạng `YYYY-MM-DD` khi chưa có giờ, Google Calendar sẽ lưu sự kiện cả ngày. Khi có giờ, điền cả `at` và `end` theo ISO với múi giờ `+07:00`.
- `location`: tiêu đề bản đồ, địa chỉ và tọa độ nếu có. Mặc định bản đồ tìm theo địa chỉ nhà trai.
- `cover` và `gallery`: ảnh bìa và 14 ảnh album trong `assets/photos/real/`. Thư mục con `web/` chứa bản hiển thị đã thu nhỏ hoặc xoay đúng chiều.
- `audio`: đặt file nhạc của chủ thiệp vào `assets/music/wedding.mp3`, sau đó đổi `enabled` thành `true`.
- `gift`: đường dẫn ảnh QR chủ thiệp cung cấp. Các thông số `preview` xác định phần ảnh hiện trong hộp quà. Nút **Lưu ảnh QR** tải tệp gốc.

## Sổ lưu bút dùng chung

1. Tạo dự án Supabase có bật Data API. Mở **SQL Editor** và chạy toàn bộ nội dung `supabase/guestbook.sql`.
2. Lấy **Project URL** và **Publishable key** (`sb_publishable_…`) trong Supabase rồi điền vào `guestbook.supabaseUrl` và `guestbook.publishableKey` trong `config.js`. Giữ các khóa bí mật trong Supabase.
3. Mở thiệp và gửi một lời chúc thử. Mở cùng đường dẫn trong cửa sổ riêng tư hoặc trên điện thoại khác để xác nhận lời chúc xuất hiện. Sau khi đưa lên GitHub Pages, thử lại bằng đường dẫn công khai.

Khách gửi lời chúc ngay trên thiệp. Lời chúc xuất hiện công khai cùng tên và thời gian gửi. Bạn có thể xem hoặc xóa lời chúc trong **Table Editor → wishes** trên Supabase. Thiệp tải danh sách khi mở, khi quay lại cửa sổ và sau khi gửi lời chúc.

Khi để trống cả hai trường cấu hình, sổ lưu bút vẫn dùng dữ liệu thử trên trình duyệt đang mở. Các lời chúc thử đã lưu trước đó nằm trên trình duyệt cũ.

## Lưu ý về dữ liệu và chức năng

- Xác nhận tham dự (RSVP) vẫn lưu bằng `localStorage` trên trình duyệt đang mở.
- Mỗi form có validate tên/lời chúc, giới hạn ký tự và trạng thái thành công/lỗi inline.
- Album chạy tự động khi phần ảnh nằm đủ trong viewport. Người xem có thể tạm dừng, vuốt, bấm mũi tên hoặc chọn ảnh trong lightbox. Chế độ giảm chuyển động tắt chuyển cảnh và tự chạy ảnh.
- Bản đồ và nút chỉ đường dùng tọa độ khi được nhập, hoặc tìm theo địa chỉ trong thiệp.
- Nút thêm lịch tạo URL Google Calendar từ thời gian tiệc trong config, không đổi ngày lịch sử sang tương lai.
- Nhạc đang tắt. Hộp quà dùng ảnh QR cục bộ, mở bằng nút trên trang cuối. Họa tiết trang trí lấy từ `assets/theme/`.

## Đã kiểm tra

- Đã tải thành công 30 asset ảnh trong manifest bằng `download-assets.ps1 -Authorized`.
- Đã tạo đủ `index.html`, `style.css`, `script.js`, `config.js`, `README.md` và thư mục asset theo spec.
- Đã kiểm tra tĩnh thứ tự DOM, đường dẫn tương đối, các section, dialog và các nút chính.
- Đã chạy Chrome qua máy chủ HTTP cục bộ để kiểm tra lướt dọc, vuốt album và mở ảnh QR.
