# Thiệp cưới Xuân Bộ & Thu Trang

Website thiệp cưới độc lập viết bằng HTML, CSS và Vanilla JavaScript. Bìa phong bì có hai ảnh cưới và mở ra trang đầu với ảnh chung trong khung vòm. Khách cuộn dọc từ thông tin hai gia đình và lịch làm lễ đến album Coverflow 3D, tiệc cưới, RSVP, bản đồ, sổ lưu bút, hộp quà và lời cảm ơn.

## Chạy bằng VS Code Live Server

1. Mở thư mục này trong VS Code.
2. Cài extension **Live Server** nếu máy chưa có.
3. Nhấp phải vào `index.html` → **Open with Live Server**.
4. Bấm **Mở thiệp** để bắt đầu cuộn chậm ngay trong hiệu ứng mở phong bì. Bấm **Tạm dừng cuộn** hoặc vuốt để tự đọc, rồi chọn **Tự cuộn** để tiếp tục từ vị trí đang xem. Kéo ngang hoặc dùng mũi tên để đổi ảnh album. Chạm vào ảnh bên để đưa ảnh vào giữa, rồi chạm ảnh giữa để xem lớn. Thêm `?open=1` vào URL để bỏ qua phong bì, hoặc mở thẳng một mục bằng liên kết như `#lich-lam-le`.

Thiệp chạy trực tiếp bằng Live Server. Great Vibes, Cormorant Garamond và Be Vietnam Pro được phục vụ cục bộ dưới dạng WOFF2 trong `assets/fonts/`, kèm font gốc và giấy phép OFL. Album, bản đồ và danh sách lời chúc bắt đầu tải khi khách cuộn đến gần từng mục.

## Những file chính

- `index.html` chứa cấu trúc thiệp, các mục và hộp thoại album, RSVP, hộp quà.
- `style.css` định nghĩa màu, kiểu chữ, bố cục, chuyển động và chế độ giảm chuyển động.
- `pager.js` quản lý trạng thái mở bìa, tốc độ tự cuộn và liên kết đến từng mục. Chế độ giảm chuyển động của thiết bị sử dụng cuộn thủ công.
- `script.js` hiển thị dữ liệu và điều khiển album, lightbox, countdown, lịch, RSVP, bản đồ, sổ lưu bút, nhạc và hộp quà.
- `album-coverflow.js` dùng CSS transition khi đổi ảnh và nội suy phối cảnh trực tiếp trong lúc kéo.
- `config.js` chứa dữ liệu thiệp. `assets/` chứa ảnh, họa tiết, font và video demo cục bộ.

## Thay thông tin thiệp

Chỉnh các trường trong `config.js`:

- `groom`, `bride`: tên, cha mẹ và địa chỉ.
- `events` lưu ngày giờ, địa điểm mỗi lễ và ngày âm lịch. Mỗi buổi trong `events.receptions` có một giờ bắt đầu và một liên kết lịch riêng. Điền giờ theo ISO với múi giờ `+07:00`. Có thể đặt thêm `end` và `welcomeAt` nếu có giờ kết thúc hoặc đón khách.
- `location.bride` và `location.groom` lưu tọa độ hai ghim **Nhà Gái** và **Nhà Trai**. Địa chỉ hiển thị lấy từ `bride.address` và `groom.address`. Nút **Chỉ đường bằng Google Maps** mở tuyến đường đến ghim đang chọn.
- `heroPhoto` dùng ảnh số 6 trong khung vòm sau khi mở thiệp. `coverPhotos` dùng ảnh số 11 bên trái và số 3 bên phải. `cover` dùng ảnh số 10 ở cuối thiệp.
- `albumPhotos` trong `config.js` đặt thứ tự 16 ảnh album. Ảnh gốc nằm trong `assets/photos/real/web/`, còn thiệp tải bản WebP cùng số từ `assets/photos/real/web/optimized/`. Khi cập nhật ảnh đã có, thay bản WebP cùng số. Khi thêm ảnh mới, bổ sung bản WebP và chèn số ảnh vào vị trí muốn hiển thị trong `albumPhotos`.
- `albumOptions` đặt phối cảnh, tư thế từng lớp ảnh trong `poses`, thời lượng chuyển ảnh và cử chỉ vuốt. Rê chuột vào album để tự chuyển, hoặc bấm nút phát để tiếp tục tự phát khi đưa chuột ra. Nút tạm dừng tắt cả tự phát bằng chuột. Vòng lặp hoạt động khi album có đủ ảnh cho hai mép chuyển ngoài khung nhìn.
- `audio`: thiệp phát lặp bài “Lễ Đường” tại `assets/music/wedding.mp3` ngay khi mở link nếu trình duyệt cho phép. Nếu trình duyệt chặn tự phát, nhạc bắt đầu ở lần chạm đầu tiên, ví dụ khi bấm **Mở thiệp**. Nút **Nhạc nền** ở góc dưới bên phải dùng để tạm dừng hoặc nghe tiếp. Đặt `enabled: false` để tắt nhạc nền.
- `gift.recipients` lưu ảnh QR của cô dâu và chú rể. Trường `preview` chọn vùng ảnh hiển thị. Nút **Lưu ảnh QR** của mỗi người tải tệp gốc tương ứng.

## Sổ lưu bút dùng chung

1. Tạo dự án Supabase có bật Data API. Mở **SQL Editor** và chạy toàn bộ nội dung `supabase/guestbook.sql`.
2. Lấy **Project URL** và **Publishable key** (`sb_publishable_…`) trong Supabase rồi điền vào `guestbook.supabaseUrl` và `guestbook.publishableKey` trong `config.js`. Giữ các khóa bí mật trong Supabase.
3. Mở thiệp và gửi một lời chúc thử. Mở cùng đường dẫn trong cửa sổ riêng tư hoặc trên điện thoại khác để xác nhận lời chúc xuất hiện. Sau khi đưa lên GitHub Pages, thử lại bằng đường dẫn công khai.

Khách gửi lời chúc ngay trên thiệp. Lời chúc xuất hiện công khai cùng tên và thời gian gửi. Bạn có thể xem hoặc xóa lời chúc trong **Table Editor → wishes** trên Supabase. Thiệp tải danh sách khi mở, khi quay lại cửa sổ và sau khi gửi lời chúc.

Khi để trống cả hai trường cấu hình, sổ lưu bút vẫn dùng dữ liệu thử trên trình duyệt đang mở. Các lời chúc thử đã lưu trước đó nằm trên trình duyệt cũ.

## Xác nhận tham dự

Hộp thoại RSVP lưu xác nhận trong `localStorage` của trình duyệt đang mở. Để nhận xác nhận tập trung sau này, có thể triển khai `supabase/rsvp.sql` rồi kết nối form với bảng `rsvps`. Migration tạo bảng có RLS với quyền gửi giới hạn cho khách, và hiện chưa được chạy. Chủ thiệp quản lý dữ liệu từ Dashboard Supabase sau khi tích hợp.

## Kiểm thử cục bộ

Khi kiểm thử form, dùng phản hồi Supabase mô phỏng hoặc một dự án thử riêng. Kiểm tra cả nút, bàn phím và thao tác vuốt của album, kiểm tra vị trí cuộn sau khi đóng popup và thử chế độ **Giảm chuyển động** của hệ điều hành. Kiểm tra nhạc tự phát với trình duyệt cho phép và bắt đầu ở lần chạm đầu tiên với trình duyệt yêu cầu tương tác. Thử tạm dừng và phát tiếp bằng nút ở góc.
