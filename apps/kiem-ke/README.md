# Kiểm kê siêu thị Thiên Kim

Ứng dụng độc lập trong `apps/kiem-ke/`. Xem [quy trình cho người kiểm kê](guide.html). Trang `app/kiem-ke/` chuyển đến trang này. Không dùng API đăng nhập và cơ sở dữ liệu của các ứng dụng cũ.

## Quản lý kỳ kiểm

Đặt tên và thời điểm theo giờ Việt Nam khi nhập Excel. Chia sẻ link từ nút sao chép hoặc TongHop!B25. Tham số phieu chỉ tham chiếu phiên cục bộ. Quản lý có thể hủy từng lượt từ Đối chiếu trước khi chốt, giữ nguyên hàng trong tồn gốc. [Hướng dẫn khóa và sửa sai](guide.html#period).

## Nhập nhanh từ Excel

[Quản lý mở ca](https://thienkim.id.vn/apps/kiem-ke/?chung=1) bằng khóa kiểm kê, chọn một file .xlsx, kiểm tra phạm vi rồi bấm **Mở ca kiểm chung**. Hệ thống giữ nguyên siêu thị, trạng thái, số dòng nguồn và IMEI. Xem [hướng dẫn](guide.html#one).

Trong ca mở bằng Nhập nhanh, TongHop!B4:B23 là tên theo STT. Các ô trống bị ẩn. Mỗi lượt chụp lại tên, STT và kệ. Với mã hàng không IMEI, hệ thống cộng phần kiểm ở các kệ khác nhau và chặn trùng cùng dòng, cùng kệ. IMEI vẫn duy nhất toàn ca. Quản lý có thể cấp QR riêng theo STT.

Một liên kết chung cho cả ca, nhân viên tự chọn tên. Đây là mã ghi nhận, không xác thực danh tính. Người có link xem được tồn và lịch sử ca. Giữ riêng Sheet của quản lý. Khi dùng Web App, link cho nhân viên có trong TongHop. Chốt ca để ngừng nhận quét. Muốn cố định danh tính theo QR, dùng tùy chọn QR riêng.

## Kiểm chung 2–20 người

- [Mô phỏng không ghi dữ liệu](https://thienkim.id.vn/apps/kiem-ke/?mau=chung) và [hướng dẫn ca thật](guide.html#shared). Chọn Wi-Fi hoặc Google Sheets. Dùng QR riêng, không chia ngành. Nhân viên được xem toàn bộ tồn và nhật ký của ca. QR đại diện người cầm liên kết, không xác thực danh tính cá nhân.
- Khi nhiều máy cùng kiểm, giao dịch SQLite hoặc khóa Apps Script chỉ chấp nhận lượt đầu cho mỗi dòng. Một IMEI tương ứng một dòng. Với hàng tính số lượng, ghi tổng theo SKU và trạng thái. Hủy lượt cũ trước khi đếm lại. Khóa quản lý và các mã QR phải lưu riêng.
- Chạy setupInventory một lần trên dự án riêng. Thiết lập mới tạo ca THỬ gồm 20 QR. Các đợt kiểm chung trên Google có TongHop, TonGoc và NhatKy. Với dự án đã có khóa, cập nhật deployment rồi tạo ca thử ngay từ trang quản lý. Không chạy lại thiết lập.
- Chọn một hệ thống ghi nhận cho từng ca. Chế độ file riêng không phát hiện được trùng giữa nhiều điện thoại theo thời gian thực.

## Kiểm kê theo bộ phận, không cần máy chủ tại cửa hàng

- Mở [Kiểm kê](https://thienkim.id.vn/apps/kiem-ke/) → **Kiểm kê bằng file Excel**. Chọn siêu thị, trạng thái và **Dùng nhiều điện thoại**. Phân công 2–10 người theo ngành, nhóm hoặc chia đều theo số SKU. Mọi dòng của một SKU trong đợt luôn thuộc cùng một người. Quản lý có thể chỉnh từng phần trước khi tạo đợt.
- [Dùng phiếu file](guide.html#team) khi không có dịch vụ chung. Tải và gửi riêng từng phiếu JSON cho từng người. Nhân viên nhận phiếu trên điện thoại, quét rồi xuất tệp kết quả. Quản lý mở lại đúng đợt trong cùng trình duyệt, nhập nhiều tệp kết quả và xuất Excel. Tệp cập nhật cùng lịch sử chỉ bổ sung lượt mới. Tiến độ chỉ thay đổi sau khi nhập. Không dùng cửa sổ riêng tư hoặc xóa dữ liệu trình duyệt. Giữ kín phiếu và kiểm tra nguồn gửi vì tệp không xác thực người dùng.
- [Dùng Google Sheets](guide.html#apps-script) để nhận từng lượt qua Internet. Tạo đợt mới trên dịch vụ. Mỗi người dùng QR riêng, chỉ tải và ghi phần được giao. Giữ kín liên kết vì ai giữ nó đều dùng được phiếu. Với đợt phân công, QR chung không dùng được. Các đợt lưu trên thiết bị, SQLite và Google Sheets độc lập với nhau.
- Trước ca chính, thử 2 điện thoại với dữ liệu giả rồi thử đủ số máy dự kiến. Kiểm tra cả trường hợp nhầm phiếu, gửi lại, mất kết nối, hủy lượt và chốt. Không đưa phiếu, tệp tồn, kết quả hay khóa vào kho mã nguồn.

## Chạy nội bộ

- Windows dùng `Chay-kiem-ke.cmd`. Trên hệ thống khác chạy Node.js 24 với `node backend/local.cjs` từ thư mục này. Không cần npm hay CDN. Mở http://127.0.0.1:4794/apps/kiem-ke/ và chọn Quản lý.
- Khóa quản lý được tạo trong `%LOCALAPPDATA%\ThienKim-KiemKe\khoa-quan-ly.txt`. Hãy giữ khóa ở máy quản lý. Cơ sở dữ liệu SQLite cùng thư mục, nằm ngoài website. Nếu không có LOCALAPPDATA thì sử dụng thư mục người dùng.
- Chọn **Dừng máy chủ trên máy này** trong trang quản lý trên 127.0.0.1 hoặc nhấn Ctrl+C trong cửa sổ chạy. Dừng máy chủ trước khi sao lưu cả thư mục dữ liệu hoặc chuyển chế độ.
- Để thử nhiều máy, chọn 2 hoặc chạy `node backend/local.cjs --lan`. Dùng mạng riêng tin cậy, cho phép kết nối mạng riêng nếu cần. Trên máy chủ mở http://127.0.0.1:4794/apps/kiem-ke/#qr rồi cho điện thoại cùng Wi-Fi quét QR. Mỗi máy chỉ nhập mã siêu thị và User. Máy chủ cấp lại QR khi khởi động. Dùng Chụp tem hoặc Ảnh mã nếu trình duyệt không mở được camera trực tiếp.
- Máy chủ LAN dùng HTTP và chỉ phục vụ localhost cùng các địa chỉ trong mạng con của Wi-Fi đã chọn. Khi có nhiều card mạng có thể đặt biến STOCK_WIFI_IP trước khi chạy. Khóa quản lý chỉ dùng từ localhost. Không mở cổng ra Internet. Hãy giữ máy chủ thức và chạy suốt đợt. Chạy `node --test test.cjs` để kiểm thử dữ liệu giả trong bộ nhớ.

## Một QR cho toàn bộ điện thoại trong mạng nội bộ

Dùng một tên miền do đơn vị kiểm soát. Cấu hình DNS trong mạng để tên này phân giải thành địa chỉ Wi-Fi của máy chạy ứng dụng. Nên đặt trước IP cho máy chủ trong DHCP. Không cần mở cổng trên router. Đơn vị quản lý tên miền có thể cấp chứng chỉ công khai qua [xác minh DNS-01](https://letsencrypt.org/docs/challenge-types/#dns-01-challenge) và gia hạn trước khi hết hạn.

Trên máy chủ Windows, đặt ba tệp trong `%LOCALAPPDATA%\ThienKim-KiemKe\https\`, ngoài mã nguồn và thư mục công khai.

- `hostname.txt` chỉ chứa tên đầy đủ của máy chủ, không kèm giao thức, cổng hay đường dẫn.
- `fullchain.pem` chứa chứng chỉ cho tên đó và chuỗi chứng chỉ trung gian.
- `privkey.pem` là khóa riêng chỉ tài khoản chạy máy chủ được đọc. Không gửi qua chat hoặc đặt vào kho mã nguồn.

Khởi động lại chế độ Wi-Fi. Khi có hostname.txt, app kiểm tra tên miền, thời hạn và khóa rồi dùng cổng 4795. Màn hình QR chỉ hiển thị một QR HTTPS. Trước khi chia sẻ, kiểm tra trên điện thoại rằng DNS trả về đúng địa chỉ, trình duyệt công nhận chuỗi chứng chỉ và điện thoại kết nối được tới máy chủ. Nếu thiếu hostname.txt, app giữ chế độ thử bằng chứng chỉ nội bộ. Sau khi gia hạn, khởi động lại để nạp chứng chỉ mới.

## Camera trên Wi-Fi

- Khi chạy với --lan, máy chủ dùng OpenSSL 3 (có trong Git for Windows) để tạo HTTPS trên cổng sau cổng chính, mặc định 4795. Cổng 4794 vẫn phục vụ điều khiển tại localhost và bản HTTP cũ. Mở http://127.0.0.1:4794/apps/kiem-ke/?camera=1#qr để chọn QR tải chứng chỉ hoặc QR vào phiên quét trực tiếp. Các máy đã dùng bản HTTP cần gửi xong mọi lượt chờ trước khi chuyển sang HTTPS vì hai địa chỉ có bộ nhớ trình duyệt riêng.
- Chứng chỉ dùng 7 ngày cho địa chỉ IPv4 Wi-Fi của máy. Khóa của bên cấp chứng chỉ được dùng một lần rồi loại bỏ. Tệp CA công khai ThienKim-KiemKe.cer, chứng chỉ máy chủ và khóa riêng máy chủ nằm bên ngoài repo trong thư mục tls-<IP> cạnh cơ sở dữ liệu. Chỉ phân phối tệp .cer qua kênh tin cậy cho máy được phép và đối chiếu SHA-256 bằng máy chủ. Tuyệt đối không gửi server-key.pem. Không tự động cài chứng chỉ trên điện thoại. Gỡ chứng chỉ nội bộ sau khi kiểm thử. Xem [các bước trên điện thoại](guide.html#https).
- Tường lửa cần cho phép kết nối từ mạng Wi-Fi thử nghiệm đến TCP 4795 và TCP 4794 nếu tải chứng chỉ tại chỗ. Nếu máy tính đổi IP, phải khởi động lại và cập nhật phạm vi tường lửa. Không mở ra Internet. Ưu tiên triển khai HTTPS được thiết bị tin cậy sẵn khi dùng lâu dài.

## Thiết lập Google Sheets

Cần một dự án Apps Script độc lập cho dịch vụ này, được quản lý bởi tài khoản có quyền lưu dữ liệu tồn kho. Không ghép vào dự án Apps Script đăng nhập hiện tại vì cả hai có doPost. Dữ liệu nội bộ trên SQLite và dữ liệu Google là hai nguồn riêng. Chọn một nguồn chung cho cả đợt.

1. Mở [Apps Script](https://script.google.com/) và tạo dự án dùng V8. Dán nguyên nội dung ba tệp theo thứ tự `core.js`, `backend/service.js`, `backend/Google.gs` vào trình soạn thảo Code.gs. Không đưa local.cjs, test.cjs, app.js hoặc khóa cá nhân vào dự án. Trong PowerShell tại thư mục này có thể sao chép một lần bằng lệnh sau.

   ```powershell
   (Get-Content -LiteralPath core.js,backend/service.js,backend/Google.gs -Raw) -join [Environment]::NewLine | Set-Clipboard
   ```

2. Đặt múi giờ Việt Nam. Chạy hàm setupInventory một lần, cấp các quyền cần thiết và lưu riêng khóa quản lý từ nhật ký thực thi. Chỉ cấp quyền chỉnh sửa dự án cho quản trị viên tin cậy. Máy chủ giữ giá trị băm của khóa. Đợt chia việc dùng QR riêng cho từng người. Riêng đợt không phân công, nhân viên quét QR chung do quản lý mở sau khi đăng nhập. QR chung dùng giá trị stockJoin của dự án, có thể thay bằng chuỗi ngẫu nhiên 32 ký tự hex thường để thu hồi liên kết cũ.
3. Chọn Deploy → New deployment → Web app, chạy với tư cách chủ sở hữu. Giao diện gửi POST không có cookie Google. Chỉ chọn quyền truy cập Anyone khi quy định của đơn vị cho phép. Người có URL vẫn phải có mã ứng dụng hợp lệ. Nếu tổ chức cấm truy cập ẩn danh, giữ máy chủ nội bộ hoặc dùng máy chủ HTTPS có xác thực riêng.
4. Website dùng URL /exec đã đặt trong `window.STOCK_DEFAULT` của `config.js`. Nếu tự triển khai trang riêng, thay URL ở đó. Những địa chỉ đã lưu trên trình duyệt không còn được dùng để gửi khóa quản lý. QR mang thông tin kết nối của ca cho nhân viên. Không điền khóa quản lý vào mã nguồn. Không đăng file tồn, IMEI, nhật ký hoặc thư mục dữ liệu lên Git.
   - Khi cần khôi phục qua email, chỉ chủ dự án thêm tệp backend/KhoaEmail.gs vào dự án Apps Script kiểm kê và đặt thuộc tính tập lệnh inventoryRecoveryEmail bằng địa chỉ riêng của chủ kho. Giữ quyền chỉnh sửa dự án cho người quản trị tin cậy. Chạy kiemTraQuyenGuiThu trong trình biên tập, cấp quyền gửi thư và cập nhật phiên bản Web App hiện tại với cả bốn tệp. Không tạo URL mới. Gửi mã giới hạn 10 thư mỗi 24 giờ. Mỗi mã 8 số dùng một lần trong 10 phút, tối đa 5 lần thử. Chức năng tự đặt khóa dùng PBKDF2 với địa chỉ Web App hiện tại, vì vậy cần giữ nguyên URL khi cập nhật.
5. Đưa giao diện tĩnh lên HTTPS sau khi được phép. Ở chế độ Node nội bộ, config.js luôn trỏ về SQLite. Để thử Google cần dùng giao diện tĩnh. Thử dữ liệu giả trước. Tạo đợt, quét QR trên hai máy với hai User, thử bắn cùng IMEI, mất kết nối, hủy và chốt. Xác nhận nhật ký trên Sheets rồi kiểm tra hiệu năng với số máy dự kiến.
6. Mỗi đợt tạo một bảng tính riêng với TonGoc và NhatKy. Các cột JSON ẩn dùng để đọc lại dữ liệu. Không sắp xếp, sửa trực tiếp hoặc mở quyền chỉnh sửa bảng cho nhân viên. Dùng file Excel xuất để phân tích. Khi cập nhật mã Apps Script, cập nhật phiên bản của bản triển khai.

## Độ chính xác và giới hạn

- Dòng đầu là chín tiêu đề gốc trên trang tính thứ nhất. Hỗ trợ .xlsx tối đa 12 MB, 30.000 dòng và yêu cầu gửi đến máy chủ dưới 10 MB. Mã sản phẩm và IMEI nên xuất dạng văn bản. File có ô công thức trong cột cần đọc, IMEI trùng, hoặc cùng mã và trạng thái mâu thuẫn phải được kiểm tra lại trước khi tạo đợt.
- Tồn gốc khác số thực đếm. Mỗi lượt hợp lệ cộng số thực đếm, giữ bốn chữ số thập phân. Số đếm mỗi IMEI là 1. Khóa trùng nằm trong phạm vi từng đợt. Hàng thường cần phân vùng kệ để tránh đếm lại. Lượt ngoài danh sách là ghi chú trong nhật ký. Hủy lượt tạo bút toán riêng, không xóa lượt gốc. Mọi thay đổi trạng thái được rà soát trong nhật ký.
- Nếu chưa thấy hàng, để trống cho đến khi quản lý xác minh bằng 0. Nếu tìm thấy sau khi đã xác minh bằng 0, ghi nhận như bình thường. Lượt xác minh cũ vẫn có trong lịch sử. Chốt đợt không tự đổi các dòng chưa đếm thành 0.
- Các máy chủ kiểm tra trùng và ghi nhật ký trong cùng một giao dịch SQLite hoặc khóa tập lệnh. Một lượt chờ được giữ tạm trong bộ nhớ trình duyệt cho đến khi máy chủ xác nhận. Không hỗ trợ tiếp tục quét hàng loạt khi mất mạng.
- Người có liên kết QR chung và mã siêu thị có thể xem tồn của siêu thị và ghi lượt với User tự nhập. User chỉ là tên để ghi nhật ký. Không có bước kiểm tra danh tính. Chỉ mở QR cho nhóm kiểm kê. Khi có nhiều đợt cho cùng siêu thị, app chọn đợt tạo gần nhất và hiển thị tên để xác nhận. Quản lý giữ quyền xuất báo cáo, hủy và chốt.
- Google Sheets phù hợp để thử nghiệm có kiểm soát. Khi nhiều điện thoại quét dồn dập, khóa và hạn mức Apps Script có thể gây chờ. Thử tải trên hạ tầng thật. Với tải lớn, ưu tiên cơ sở dữ liệu giao dịch và dịch vụ HTTPS riêng.

Tham khảo [triển khai web app](https://developers.google.com/apps-script/guides/web), [khóa khi ghi Sheets](https://developers.google.com/apps-script/reference/lock/lock), [hạn mức Apps Script](https://developers.google.com/apps-script/guides/services/quotas) và [điều kiện mở camera](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).

Thư viện cục bộ gồm SheetJS 0.20.3 và ZXing JS 0.21.3. Giấy phép đi cùng trong vendor/.

## Đọc tem
- Camera và tệp ảnh dùng BarcodeDetector, ZXing WASM 3.1.9 và ZXing JS dự phòng trên thiết bị. Mã nguồn và giấy phép ở vendor, gồm bản reader của zxing-wasm (MIT) và ZXing-C++ (Apache-2.0).
- Dò tem và Ảnh mã dùng JsBarcode CODE128 3.12.1 (MIT) để so sánh hình vạch với danh sách được cấp cho nhân viên. Kết quả gần đúng chỉ hiện để đối chiếu bằng mắt. Không tự gửi lượt từ gợi ý.
