# Giải trí trên Google Drive

Ứng dụng chính ở `/apps/giai-tri/`. Giữ khóa quyền `doc-truyen` để những tài khoản và thống kê cũ tiếp tục hoạt động. Màn hình đọc chữ cũ ở `/apps/doc-truyen/chu.html`.

## Cài một dự án mới

1. Dùng dự án Apps Script độc lập và tệp kê khai trong thư mục này. Điền `__ROOT__` bằng ID thư mục nguồn và `__AUTH__` bằng địa chỉ Web App đăng nhập Thiên Kim đã xác minh. Chỉ điền các giá trị này trong dự án riêng.
2. Chủ kho chạy `caiDat` một lần. Kiểm tra nhật ký và một lịch `capNhat` mỗi 5 phút. Hàm không sửa các tệp nguồn. Dữ liệu phụ trợ lưu trong vùng dữ liệu riêng của ứng dụng trên Drive.
3. Triển khai Web App chạy bằng tài khoản quản lý. Website tĩnh cần gọi được API. GET chỉ trả trạng thái. POST lấy danh mục cần có phiên Giải trí do máy chủ phát sau khi xác thực với dịch vụ đăng nhập. Không gửi mật khẩu tới dịch vụ khác. Không cấp quyền truy cập công khai cho tệp để khắc phục lỗi đăng nhập.
4. Kiểm tra GET trả `service=tk-relax-v1` và `ready=true`, yêu cầu lấy danh mục không có phiên trả `code=session`. Cấu hình `TK_MEDIA_API` trong `config/google-sheet.js` bằng URL /exec đã xác minh. Cập nhật phiên bản URL của tệp cấu hình ở trang đăng nhập và Giải trí khi thay địa chỉ.
5. Đăng nhập từ thẻ Giải trí bằng tài khoản Thiên Kim có quyền. Phiên đăng nhập cũ trên website không có mã xác thực dành cho Drive. Cần đăng nhập qua Giải trí trên từng thiết bị để truy cập danh mục. Phiên thư viện tối đa 6 giờ trong tab, có thể kết thúc sớm khi bộ nhớ đệm hết hạn. Quyền được kiểm tra khi cấp phiên. Google kiểm tra riêng quyền mở tệp.
6. Kiểm thử bằng tệp TXT tự tạo. Đưa vào Truyện - Chữ, kiểm tra trên điện thoại và máy tính, rồi chuyển sang Chờ phân loại. Danh mục trên cả hai thiết bị cần loại bỏ tệp đó sau lần cập nhật thành công kế tiếp. Tệp mở trên máy, mục yêu thích và vị trí đọc vẫn lưu cục bộ.

## Lịch cập nhật

Chỉ theo dõi tệp ở thư mục gốc và nhánh Audio, Nhạc - Audio, Audio - Truyện, Truyện - Chữ, Phim - Video, Sách nói - Podcast. Bỏ qua shortcut, thư mục Chờ phân loại và nhánh nhắn gửi. Kiểm tra thay đổi mỗi 5 phút và quét lại định kỳ sau 3 giờ. Nếu Drive báo chưa đủ kết quả, giữ bản cũ. Trang đang mở kiểm tra phiên bản mỗi 90 giây và khi quay lại. Nút làm mới lấy bản gần nhất trên máy chủ. Để quét lại ngay, chủ kho chạy `caiDat` trong trình chỉnh sửa.

Xem [Drive Changes](https://developers.google.com/workspace/drive/api/guides/manage-changes), [vùng dữ liệu của ứng dụng](https://developers.google.com/workspace/drive/api/guides/appdata) và [lịch Apps Script](https://developers.google.com/apps-script/guides/triggers/installable).
