# TKver0.0.5 - Card Click Hardening

## Bug
- Mày xác nhận lại: vẫn không có card nào click được sau bản 0.0.4.
- Root cause: 2 card `data-open="vip"` và `data-open="sales"` có chứa `<a class="login-chip" href="login.html?mode=...">`. Khi click vào card, `e.target.closest("a")` return truthy (chip nằm trong cùng card) → JS return → KHÔNG navigate.

## Sửa
- Đổi điều kiện `closest("a")` → `closest("a.login-chip")` để chỉ skip khi click thẳng vào chip login, không skip toàn bộ card.
- Thêm `console.log` để debug lần sau.
- Inject `tk-auth.js` vào: `apps/index.html`, `apps/edu-lab/index.html`, `pages/module.html`, `me/index.html` để các trang con luôn có `getSavedUser`.
- Version bump: `0.0.4` → `0.0.5`.

# TKver0.0.4 - Card Click Fix

## Bug
- Mày bấm vào card trên trang chủ nhưng không vào được nội dung.
- Nguyên nhân: `index.html` không load helper `getSavedUser`, nên JS trong `assets/js/app.js` không nhận diện được user đã đăng nhập và throw lỗi trước khi navigate.

## Sửa
- Thêm `assets/js/tk-auth.js`: expose `getSavedUser`, `saveUser`, `clearUser`, `ROLE_LABELS` ra global.
- Load `tk-auth.js` TRƯỚC `app.js` trong `index.html`.
- Thêm compatibility wrapper `apiLogin(...)` trong `config/google-sheet.js`.
- Version bump: `0.0.3` → `0.0.4`.

# TKver0.0.3 - Setup Guide Modal + Auto Bump Version

## Cập nhật
- Thay `alert()` hướng dẫn Google Drive trong `apps/kho-phan-mem/` bằng modal có thể select/copy code.
- Nút **📋 Copy code** tự động copy toàn bộ code Apps Script vào clipboard.
- Bump version badge: `0.0.2` → `0.0.3`.
- Thêm auto-bump script `tools/bump-version.js` để mỗi lần commit tăng version tự động.

## Quy ước version
- Bản hiện tại: `0.0.3`
- Bản tiếp theo: `0.0.4`
- Mỗi lần có update mới → báo Tao chạy `node tools/bump-version.js` để bump version → mày refresh là thấy version mới ngay.

# TKver0.0.2 - App Center Direct / Permission Excel

- App Center chuyển sang `/apps/`.
- Trang cũ `/app/` tự redirect sang `/apps/`.
- Trang chủ card 5 mở `/apps/`.
- Role badge ở trang chủ bấm về Admin nếu là Admin/VIP/.
- App Manager chỉ hiện cho role VIP hoặc user .
- Chuẩn bị Excel phân quyền Google Sheet.

# TKver8.6 - App Center Cleanup + Apps Folder

- Tắt nút Care nổi.
- Tim hồng chỉ nằm sau role/user.
- Xóa nút Trang chủ và Admin login ở cuối module.
- App Manager chỉ hiện cho role VIP hoặc user .
- Role/user chip có thể bấm về Admin nếu là Admin/VIP/.
- Thêm thư mục `/apps/ai-video/` từ file app bạn gửi.
- Tạo sẵn thư mục `/apps/` cho tất cả app để sau này thay file riêng.
- Create Video trỏ về `/apps/ai-video/`.

# TKver8.6 - Full Feature Build

## Hoàn thành trong bản này
- VIP App Engine.
- Thêm app mới: Create Video.
- Thêm app mới: AI Prompt.
- App VIP có badge 👑 VIP.
- Bấm app VIP lần đầu yêu cầu đăng nhập VIP.
- Sau khi đăng nhập VIP, các app VIP khác không yêu cầu đăng nhập lại trong 24 giờ.
- Smart Ranking: app dùng nhiều sẽ tự lên đầu theo từng user/browser.
- App Manager trong Admin để set app VIP/thường.
- Google Sheet gợi ý cột mở rộng và Apps Script trả thêm cột mở rộng nếu có.
- Mood Widget V2: trái tim nhỏ cạnh dòng chào, nhấp nháy, không chiếm diện tích.
- Version tag chuyển sang màu xanh dương nhỏ.
- Giữ Black Gold theme.

## Gợi ý Google Sheet
Xem file:
`GOOGLE_SHEET_TKVER3.1_COLUMNS.md`


# TKver8.6 - Repair Build

- Sửa lỗi JavaScript ở popup Thiên Kim Care khiến web có thể không chạy.
- Giữ theme Black Gold.
- Version tag: TKver8.6.

# TKver8.6 - Black Gold Edition

## Cập nhật
- Thêm version tag nhỏ góc phải dưới: `TKver8.6`.
- Chuyển màu chủ đạo toàn bộ website sang Đen ánh kim vàng.
- Đồng bộ màu chủ đạo cho các trang/domain con:
  - index
  - login
  - admin
  - me
  - academy
  - app
  - store
  - bi
  - vault
  - pages/module.html
- Giữ nguyên toàn bộ chức năng của TKver8.6.


# TKver8.6 - Thiên Kim Care Popup

- Chuyển cụm Thiên Kim Care sang popup bên hông.
- Thêm nút nổi `💜 Care` để người dùng chủ động mở.
- Không còn chiếm diện tích nội dung chính.

# TKver8.6 - Family Role + Profile Sharing

- Thêm role mới: `Family`.
- Family có quyền viết/sửa phần 1 `Flex Profile` và phần 2 `Academy`.
- Flex Profile thêm chế độ chia sẻ:
  - `public`: ai cũng xem
  - `only`: chỉ nhóm Family xem
- Profile Manager thêm chọn `Public / Only`.
- Thêm `Academy Manager` cho Family/Admin viết nội dung học tập.
- Thêm `DNS_PA_VIETNAM_GUIDE.md` hướng dẫn chuyển sang `thienkim.id.vn`.

Trong Google Sheet, user nào thuộc gia đình thì cột `role` nhập đúng: `Family`.


# TKver8.6 - Flex Profile Timeline

- Tạo trang `me/index.html` riêng cho Flex Profile.
- Hỗ trợ bài viết chia theo năm/tháng.
- Hỗ trợ ảnh cover và nhiều ảnh trong một bài viết.
- Có tab: Nhật ký, Thành tích, Mục tiêu, Thư viện ảnh.
- Có lightbox xem ảnh lớn.
- Thêm `admin/profile-manager.html` để Admin thêm bài viết test.
- Dữ liệu mẫu: `data/profile-info.json`, `data/profile-posts.json`.
- Ảnh mẫu: `assets/uploads/profile/2026/06/`.

Bản này quản lý bài test bằng LocalStorage. Khi muốn đưa bài thành dữ liệu thật, copy JSON từ Profile Manager vào `data/profile-posts.json`, hoặc giai đoạn sau nối Google Sheet `profile_posts`.


# TKver8.6 - API Debug Fix

## Cập nhật
- Sửa `apiLogin()` để thử POST trước, nếu lỗi sẽ fallback sang GET.
- Khi API trả về HTML/lỗi quyền, web sẽ báo rõ hơn thay vì chỉ báo không kết nối.
- Thêm `apps-script/Code.gs` là mã Apps Script chuẩn để paste lại vào Google Apps Script.
- Thêm `api-debug.html` để test trực tiếp API sau khi upload GitHub.

## Cách test
Mở:
`api-debug.html`

Nhập user/password trong Google Sheet để kiểm tra API trả về JSON hay lỗi.


# TKver8.6 - Session Identity

## Cập nhật
- Dòng chào hiển thị đúng danh tính người đăng nhập:
  - Full name
  - Role
- Lưu lịch sử đăng nhập bằng LocalStorage.
- Nếu đã đăng nhập, hệ thống giữ phiên đăng nhập.
- Chỉ tự đăng xuất khi:
  - Không sử dụng trong 80 phút
  - Hoặc người dùng chủ động bấm Đăng xuất
- Thêm thẻ lịch sử đăng nhập trong module để người dùng xem các lần đăng nhập gần nhất.


# TKver8.6 - Comfort Interaction

## Cập nhật
- Xóa phần ghi chú/mô tả dư thừa ở module App Center và các module chung.
- Dòng trạng thái đăng nhập đổi thành `✨ Chào User`.
- Thêm widget cảm xúc: vui, buồn, không muốn chia sẻ.
- Thêm lời động viên theo cảm xúc.
- Thêm câu nói hôm nay.
- Thêm ô lưu thành tựu hôm nay bằng LocalStorage.
- Sau 30 phút trong web sẽ nhắc uống nước/vận động nhẹ.
- App Center tối giản: chỉ icon + tên, không mô tả dài.


# TKver8.6 - Linked Modules + Demo Pages + App Center

## Cập nhật
- Menu Admin đã liên kết thật tới các trang/module.
- Thêm module `Kho Dự Trữ` nằm trên `System Setting`.
- Vault chỉ còn user `` được thấy/truy cập.
- Tạo demo cho:
  - Flex Profile
  - Academy
  - BI/VIP
  - Store bán nước hoa/son/combo
  - App Center dạng lưới giống app center, dùng icon user cung cấp.
- Giữ tài khoản test:
  - Admin:  / 
  - Boss:  / 


# TKver8.6 - Lite Clean Build

- Đã xóa MP4/video cũ, mockup, source ảnh, file backup không dùng.
- Đã tối ưu ảnh card/icon/UI để upload GitHub Pages nhẹ hơn.
- Giữ module/router từ bản trước.
- Giữ tài khoản test offline:
  - Admin:  / 
  - Boss:  / 

Bản tiếp theo mặc định là TKver8.6.


# TKver8.6 - Test Accounts Full Access

## Tài khoản test offline không cần Google Sheet

### Admin full quyền
- Username: ``
- Password: ``
- Role: `Admin`
- Quyền: toàn bộ trang/module/admin/vault

### Boss full quyền test
- Username: ``
- Password: ``
- Role: `Boss`
- Quyền: toàn bộ trang/module/admin/vault để test tính năng khác

## Ghi chú
Hai tài khoản này chạy offline trong source, không phụ thuộc Google Sheet.


# TKver8.6 - Professional Module Architecture

## Cập nhật chính
- Thêm `config/modules.js` để quản lý cấu hình module tập trung.
- Thêm `assets/js/router.js` để điều hướng và kiểm tra quyền.
- Thêm `pages/module.html` làm template chung cho các trang phụ.
- Từ trang chính, 5 card đã liên kết về:
  - me/index.html
  - academy/index.html
  - bi/index.html
  - store/index.html
  - app/index.html
- Các module tương lai có thể tạo bằng cách:
  1. Thêm cấu hình vào `config/modules.js`
  2. Tạo thư mục mới, ví dụ `newmodule/index.html`
  3. Copy mẫu redirect từ module khác và đổi `module=newmodule`

## Có ảnh hưởng gì không?
Không ảnh hưởng cấu trúc hiện tại. Cách này chuyên nghiệp hơn vì nội dung module được tách khỏi portal chính, dễ copy, dễ đổi tên, dễ mở rộng.


# TKver8.6

## Cập nhật
- Đổi chữ `← Về Portal` thành `← Về trang chủ`.
- Thêm tài khoản Admin offline full quyền, không cần Google Sheet:
  - Username: 
  - Password: 
- Tài khoản offline này có role Admin và có quyền vào admin/vault.


# TKver8.6 - Login Position Swap

## Cập nhật
- Ngôi sao được đưa lên vị trí cũ của dòng `KHO BÁU VIP` / `ADMIN GATEWAY`.
- Dòng `KHO BÁU VIP` / `ADMIN GATEWAY` / `TẠP HÓA CHỐT ĐƠN` được đưa xuống vị trí cũ của ngôi sao, ngay dưới chữ `THIENKIM UNIVERSE`.
- Góc trái giữ nút `← Về Portal`.


# TKver8.6 - Small Center Login Star

## Cập nhật
- Ngôi sao trong trang login được thu nhỏ.
- Ngôi sao nằm chính giữa bên dưới chữ `THIENKIM UNIVERSE`.
- Bỏ xoay liên tục để không gây mất tập trung.
- Hiệu ứng mới: thở sáng nhẹ.
- Hover: phóng 115% và nghiêng nhẹ.
- VIP/Sales: bấm vào ngôi sao vẫn chuyển nhanh sang `login.html?mode=admin`.


# TKver8.6 - Unified Login

## Cập nhật
- Đồng bộ giao diện form đăng nhập Admin / Kho Báu VIP / Tạp Hóa Chốt Đơn.
- Logo ngôi sao 8 cánh nằm chính giữa phía trên form.
- Ngôi sao có glow xanh-vàng và xoay chậm 20 giây.
- Hover ngôi sao phóng 115%.
- Ở cổng VIP hoặc Sales, bấm vào logo ngôi sao sẽ chuyển sang `login.html?mode=admin`.
- Đồng hồ hệ thống hiển thị trong form đăng nhập.
- Đã bỏ các dòng mô tả Role và hint không cần thiết.


# TKver8.6

## Sửa lỗi
- Làm sạch nền icon ngôi sao Admin để không còn khung/nền tím tròn phía sau.
- Bỏ dòng: `Admin đăng nhập từ nút góc phải để vào dashboard.`
- Bỏ dòng: `Role: Admin, Boss, Leader, Trưởng ca, TVBH`


# TKver8.6 - THIENKIM UNIVERSE

## Cập nhật chính
- Thay nút Admin góc phải bằng icon ngôi sao 8 cánh mới.
- Hover ngôi sao phóng 115%.
- Click ngôi sao mở `login.html?mode=admin`.
- Không hiển thị chữ Admin, không hiển thị đồng hồ trên Portal.
- Đồng hồ hệ thống chỉ hiển thị trong popup/trang đăng nhập Admin.
- Dòng `5 KHÔNG GIAN • 1 HÀNH TRÌNH • VÔ VÀN GIÁ TRỊ` được căn giữa trực tiếp bên dưới chữ `THIENKIM UNIVERSE`.

## Quy ước version
- Bản hiện tại: TKver8.6
- Bản tiếp theo: TKver8.6
- Sau TKver8.6 sẽ lên TKver8.6


# TKver8.6 - THIENKIM UNIVERSE

## Quy ước phiên bản
- Bản hiện tại: TKver8.6
- Bản tiếp theo: TKver8.6
- Sau TKver8.6 sẽ lên TKver8.6

## Nội dung bản này
- Portal chính GitHub Pages ready.
- Ngôi sao 8 cánh góc phải là cổng Admin ẩn.
- Bấm ngôi sao để vào `login.html?mode=admin`.
- Admin page chỉ dành cho role Admin.
- Vault chỉ dành cho username `htbmt` hoặc `10341`.
- Domain phụ/module đã tạo sẵn trong source: me, academy, bi, store, app, vault, crm, ai, erp, hr, wiki.
- Domain phụ đang được ẩn khỏi trang chủ.


# THIENKIM UNIVERSE v6 Balanced
- Dùng asset card/icon đã tách riêng.
- Tự trim viền đen ngoài card/icon để card hiển thị lớn hơn và đúng bố cục hơn.
- Bố cục dựa theo landing page chuyên nghiệp: hero 22-24%, cards 60%, footer 14%.
- Không logo góc trái, không bảng xếp hạng, chỉ còn đăng nhập góc phải.
- Galaxy + cloud + starfield + sparkle được cân bằng cho laptop và màn lớn.


## V7 GitHub Ready
- Tối ưu lại bố cục theo kinh nghiệm production responsive.
- Laptop: hero gọn hơn, card lớn hơn, footer cân đối.
- Màn lớn 27–32 inch: không bị lọt thỏm.
- Mobile: carousel ngang, dễ xem trên điện thoại.
- Có .nojekyll để upload GitHub Pages dễ hơn.

## Cách upload GitHub Pages
1. Tạo repository mới.
2. Upload toàn bộ file/thư mục trong project.
3. Vào Settings → Pages.
4. Source: Deploy from branch.
5. Branch: main / root.
6. Mở link GitHub Pages được cấp.


## V8 Clean Cards
- Welcome to + THIENKIM UNIVERSE nằm ngang hàng.
- Dòng 5 KHÔNG GIAN / 1 HÀNH TRÌNH / VÔ VÀN GIÁ TRỊ căn giữa bên dưới.
- Bỏ toàn bộ chữ đề mục trên 5 card, chỉ giữ hình card.
- Giữ nút đăng nhập card 03/04 và nút khám phá.


## V9 Clock + Domain Ecosystem
- Nút đăng nhập góc phải đổi thành đồng hồ live theo giờ hệ thống máy tính.
- Bấm đồng hồ mở cổng Admin riêng.
- Cổng Admin chỉ cho role Admin đăng nhập.
- Admin page chỉ role Admin được xem.
- Vault chỉ user username `htbmt` hoặc `10341` được vào.
- Tạo sẵn module page:
  me/, academy/, bi/, store/, app/, vault/, crm/, ai/, erp/, hr/, wiki/


## V10 Star Hidden Login
- Ẩn toàn bộ domain phụ trên trang chủ.
- Dòng `5 KHÔNG GIAN • 1 HÀNH TRÌNH • VÔ VÀN GIÁ TRỊ` căn giữa dưới `THIENKIM UNIVERSE`.
- Nền galaxy tăng glow/sparkle giống ảnh mẫu.
- Góc phải dùng video ngôi sao xoay làm cổng đăng nhập Admin ẩn.
- Module/domain vẫn có sẵn trong source để sau này copy/đổi tên triển khai.

### VIP Data

Tạo sheet riêng tư `VIP_Documents` trong cùng bảng tính với sheet người dùng. Hàng đầu gồm `id`, `title`, `category`, `keywords`, `status`, `audience`, `download` và `file_id`. Mỗi ID phải duy nhất. Dùng `sales` cho Bán hàng và `media` cho Truyền thông. Chỉ dòng `approved` được hiển thị. Điền tên bộ phận khớp cột `department` của người dùng vào `audience`, cách nhau bằng dấu phẩy. Dùng `*` cho mọi tài khoản có quyền vào kho. Admin xem được toàn bộ tài liệu đã duyệt có đối tượng. Dùng `yes` để cấp quyền tải cho đối tượng của tài liệu.

Lưu tệp nguồn ở Drive riêng tư mà tài khoản triển khai Apps Script có thể đọc. Điền ID tệp vào `file_id`. Giữ quyền chia sẻ Drive phù hợp với nội dung nội bộ. Với tài liệu Google Docs, Sheets hoặc Slides, xuất PDF hay định dạng Office trước khi nhập kho. Mỗi tệp tải tối đa 5 MiB.

Trong bản triển khai thử, đặt Script Property `VIP_DATA_PILOTS` thành danh sách tên đăng nhập thật được phép thử, cách nhau bằng dấu phẩy. Kiểm tra Admin, VIP, nhân viên thuộc từng bộ phận và tài khoản không có quyền. Thử tìm và tải tài liệu cùng bộ phận, xác nhận tài liệu bộ phận khác bị ẩn và bị từ chối tải, rồi thử một tài khoản bị thu hồi quyền. Kho chính thức bị khóa ở cấu hình module và backend. Sau khi xác minh tài khoản thật, cần phát hành bản mở khóa ở cả hai nơi trước khi đặt `VIP_DATA_ENABLED=true`.

#### Chạy thử VIP Data trước khi mở

1. Đăng nhập Google bằng tài khoản quản lý bảng tính trong `SPREADSHEET_ID`. Cần quyền chỉnh sửa bảng và đọc hai tệp Drive thử. Nếu dùng bản sao thử, thay `SPREADSHEET_ID` trong dự án thử bằng ID của bản sao. Chỉ chủ quản và quản trị viên tin cậy được truy cập bảng chứa mật khẩu.
2. Mở Apps Script, tạo dự án thử riêng cho cổng đăng nhập. Chép `apps-script/Code.gs`. Vào Project Settings, bật hiển thị `appsscript.json`, chép nội dung `apps-script/appsscript.json` và lưu. Để mã AI Video trong dự án khác vì cũng định nghĩa doGet và doPost.
3. Kiểm tra hàng tiêu đề của `Users_Permissions` có đủ `username`, `password`, `role`, `department`, `status`, `vip_access`. Dùng định dạng văn bản cho số điện thoại và mật khẩu. Chuẩn bị năm tài khoản riêng đang hoạt động (`Active`) theo thứ tự dưới đây. Dùng tài khoản được phép thử và mật khẩu riêng do người đăng nhập tự nhập.
   - Admin có role `Admin`.
   - VIP có role `VIP`, để trống bộ phận nếu chỉ muốn thử tài liệu chung.
   - Bán hàng có role `TVBH`, department `Bán hàng`, vip_access `Y`.
   - Truyền thông có role `Media`, department `Truyền thông`, vip_access `Y`.
   - Nhân viên chưa cấp quyền có role `TVBH`, vip_access `N`.
4. Tải hai PDF thử khác nhau lên Drive ở chế độ Hạn chế, mỗi tệp tối đa 5 MiB. Kiểm tra cả danh sách người được chia sẻ trực tiếp và quyền kế thừa từ thư mục. Lấy phần ID nằm giữa `/d/` và `/view` của mỗi liên kết.
5. Vào Project Settings → Script Properties. Lưu `VIP_DATA_ENABLED` bằng `false`, `VIP_DATA_PILOTS` bằng năm username thật cách nhau bằng dấu phẩy, `VIP_TEST_FILES` bằng ID tệp Bán hàng và ID tệp Truyền thông cách nhau bằng dấu phẩy, theo thứ tự đó.
6. Trong Editor chọn `setupVipData` → Run. Duyệt quyền Google Sheets và đọc Drive cho dự án vừa tạo. Mở Execution log. Hàm tạo tab nếu thiếu và chỉ thêm bốn dòng mẫu trên tab chỉ có tiêu đề. Khi có dữ liệu trước đó, hàm kiểm tra danh mục hiện có. Nếu gặp lỗi, sửa dòng bị báo rồi chạy lại. Kết quả cấu hình đạt vẫn cần kiểm tra đăng nhập thực tế.
7. Deploy → New deployment → Web app. Cấu hình chạy dưới tài khoản triển khai. Với giao diện tĩnh gọi trực tiếp bằng fetch, bản thử cần cho phép truy cập web app ẩn danh (Anyone). Chỉ dùng khi chính sách tổ chức cho phép. Dùng bản thử cô lập, giữ bảng và tệp Hạn chế. Dùng đường dẫn kết thúc bằng `/exec`. Truy cập URL đó kèm `?action=ping` để kiểm tra trường version bằng `vip-1.0`. Khi sửa script, cập nhật phiên bản trong Manage deployments.
8. Điền URL /exec vào `TK_GOOGLE_SHEET_API_EXEC` của `config/local.js` trên máy thử. Tại thư mục gốc repo chạy `python -m http.server 8765 --bind 127.0.0.1`, rồi mở http://127.0.0.1:8765/login.html?mode=vip&next=bi. Dùng Đăng xuất sau mỗi lần thử và đóng cửa sổ riêng tư giữa các tài khoản.
9. Với đúng bốn mẫu, Admin thấy 3, tải 2. VIP trống bộ phận thấy 1, tải 0. Bán hàng và Truyền thông mỗi bên thấy 2, tải 1 đúng tệp. Nhân viên chưa được cấp quyền thấy thông báo từ chối. Không ai thấy bản nháp. Thử lọc từng nhóm và tìm `bang gia`, `SKU-TEST`, `chien dich`. Kiểm tra nội dung tệp đã tải. Dùng tài khoản thử riêng để kiểm tra việc đổi vip_access từ Y sang N sau khi đã tải danh sách và trước khi nhấn Tải. Khôi phục quyền thử sau đó. Thử lại sau khi đăng xuất và kiểm tra người ngoài danh sách thử bị chặn.
10. Nếu có sai lệch, giữ `VIP_DATA_ENABLED=false`. Xóa danh sách `VIP_DATA_PILOTS` để đóng cả lối thử. Trước khi mở chính thức, bỏ thuộc tính `VIP_TEST_FILES`, chuyển các dòng thử sang draft, kiểm tra danh mục thật, duyệt lại quyền Drive và xác nhận đăng nhập trên đúng bản triển khai sẽ sử dụng. Phiên bản frontend công khai đọc URL từ `config/google-sheet.js` vì `config/local.js` bị Git bỏ qua.

Chạy `node scripts/check-vip.cjs` để kiểm tra lại logic bằng dữ liệu mô phỏng, độc lập với hệ thống thật.

### Đồng bộ source trên máy phát triển Windows

Khi làm việc trên nhánh `main`, lưu mã nguồn trong repo. Đặt tool mới ở `apps/ten-tool/index.html` với tên thư mục gồm chữ thường không dấu, số và dấu gạch ngang. Tiến trình ThienKim GitHub Sync chạy khi đăng nhập Windows, quét danh sách app rồi tự commit và đẩy lên nhánh `main` sau khoảng 10–20 giây kể từ lần lưu cuối. GitHub Pages phát hành từ `main`. Apps Script cần triển khai riêng.

Xem nhật ký ở `%LOCALAPPDATA%\ThienKim-GitSync\sync.log`. Tạo file rỗng `PAUSE` trong cùng thư mục để tạm dừng. Đổi tên file đó để chạy lại. Khi đổi nhánh, có xung đột hoặc đang tự chọn file để commit, tiến trình sẽ chờ.
