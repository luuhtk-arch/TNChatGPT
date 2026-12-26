# TVL-OMR – Phiên bản V1.11

## V1.11 – Hỗ trợ hai mẫu phiếu
- Đổi tên mẫu phiếu đang sử dụng thành **Phiếu BGD-TVL**; giữ nguyên hồ sơ hình học hiện có, bao gồm 8 mốc vuông lớn, các neo vuông nội bộ và toàn bộ tọa độ trả lời.
- Bổ sung mẫu **Phiếu BGD-HTK** từ PDF `phieu-TN_2025_Official-40-8-6-den-trang.pdf`. Hồ sơ hình học riêng có 10 mốc vuông lớn theo 5 hàng; vùng SBD 8 cột, mã đề 4 cột; 40 câu Phần I, 8 câu Phần II x 4 ý, 6 câu Phần III.
- Mỗi phiên làm việc lưu `formType`. Khi tạo phiên mới, người chấm chọn Phiếu BGD-TVL hoặc Phiếu BGD-HTK. Các phiên lưu từ trước được tự gán BGD-TVL để tương thích.
- Khi chấm lại ảnh gốc, ứng dụng lấy đúng loại phiếu, cấu hình môn và đáp án từ phiên của bản ghi đó; việc chấm lại không chuyển phiếu sang phiên đang mở khác.
- Ảnh gốc và ảnh overlay được lưu cùng metadata `formType` trong kho ảnh cục bộ. Khi xuất ảnh, tệp được chia thư mục `anh_goc/BGD-TVL`, `anh_goc/BGD-HTK`, `anh_da_cham/BGD-TVL`, `anh_da_cham/BGD-HTK`.
- File Excel thống nhất cho cả hai mẫu và có thêm cột **Loại phiếu** trong bảng điểm và chi tiết đáp án.
- Không thay đổi bộ chấm điểm: cả hai bộ nhận dạng đều trả về cùng cấu trúc SBD, mã đề, Phần I, Phần II, Phần III và metadata; dữ liệu được chuyển vào cùng hàm tính điểm hiện có.
- Phiếu BGD-HTK không có các ô vuông neo nhỏ bên trong như mẫu BGD-TVL. Mẫu HTK dùng 10 mốc vuông lớn để hiệu chỉnh phối cảnh nhiều điểm, sau đó dò tâm từng hàng/cột và viền ô trả lời.
- Ảnh BGD-HTK không có ô in sẵn tên “Điểm”; bảng tổng điểm và điểm từng phần được chèn vào dải tiêu đề thêm phía trên ảnh đã căn chỉnh, không che vùng trả lời. Ảnh gốc vẫn giữ nguyên.

## Kiểm thử V1.11
- Kiểm tra cú pháp `app.js` và `scanner.worker.js` bằng Node.js.
- Trên PDF HTK đã render 2048 x 2924: phát hiện đúng 10/10 mốc vuông lớn; kiểm tra 602 tâm ô SBD/mã đề/Phần I/II/III và dấu đặc biệt, tất cả tâm kiểm tra nằm trong 7 px so với tâm vòng in trên phiếu.
- Chạy worker với phiếu HTK tổng hợp có tô đáp án: nhận diện 10/10 mốc, SBD `00000001`, mã đề `0001`, Phần I câu 1 `A`, Phần II câu 1 `Đ-S-Đ-S`, Phần III câu 1 `-7,5`; ảnh overlay và ảnh đã nắn đều được tạo.
- Chạy worker với phiếu TVL tổng hợp: nhận diện 8/8 mốc, SBD `00000001`, mã đề `0001`, Phần I câu 1 `A`, Phần II câu 1 `Đ-S-Đ-S`, Phần III câu 1 `7,5`.
- Đối chiếu cấu trúc dữ liệu đầu ra giữa hai hồ sơ: giữ cùng schema và cùng đường đi vào bộ chấm điểm hiện có.
- Chưa kiểm thử trên ảnh chụp thực tế từ nhiều điện thoại, góc nghiêng, ánh sáng và loại bút khác nhau; cần đối soát phiếu thật trước khi chốt điểm chính thức.

---


# TVL-OMR – Phiên bản V1.9

## Thay đổi V1.9
- Bổ sung bảng điểm trực tiếp lên ảnh phiếu đã chấm, đặt gọn bên trong vùng trống của ô "Điểm" ở góc trên bên trái; không che khu vực chữ ký cán bộ coi thi.
- Tổng điểm được đặt ở dòng trên, màu đỏ, cỡ chữ lớn nhất; hiển thị dạng `điểm đạt / điểm tối đa`. Bên dưới hiển thị điểm Phần I, II, III trên một dòng để vừa chiều rộng của ô điểm.
- Bên dưới hiển thị riêng điểm Phần I, Phần II và Phần III; các phần không áp dụng hiển thị dấu gạch ngang.
- Ảnh overlay được cập nhật ngay sau khi chấm; xem lại ảnh từ bảng kết quả, duyệt phiếu trước/sau và xuất bộ ảnh đều có bảng điểm.
- Khi giáo viên sửa đáp án hoặc thông tin phiếu và lưu lại, điểm từng phần/tổng điểm được tính lại và bảng điểm trên ảnh được cập nhật theo.
- Không thay đổi hình học phiếu, camera, thuật toán nhận dạng ô tô, quy tắc tính điểm hay màu X tím của đáp án sai.

## Kiểm tra V1.9
- Kiểm tra cú pháp JavaScript của `app.js` và `scanner.worker.js`.
- Kiểm tra điểm từng phần lấy trực tiếp từ `p1Score`, `p2Score`, `p3Score`; tổng điểm và điểm tối đa lấy từ `score` và `maxScore` sau `scoreRecord()`.
- Kiểm tra ảnh mới, ảnh xem lại, ảnh sửa kết quả và ảnh xuất ZIP đều được chèn bảng điểm.
- Kiểm tra vùng ghi điểm chỉ nằm trong ô trống "Điểm" của mẫu TLTN; bỏ qua ảnh không đúng tỷ lệ mẫu để tránh ghi đè sai vùng.
- Chưa kiểm thử trực tiếp trên điện thoại vật lý hoặc bộ ảnh phiếu thật đa dạng.

---


## Thay đổi V1.8
- Bỏ tiêu đề hướng dẫn “Đưa phiếu vào khung camera” và đoạn mô tả dài “Đặt trọn phiếu vào vùng camera…” ở màn Chấm bài để giảm phần chữ chiếm diện tích.
- Khu vực **Phiếu vừa chấm** có nút **Phiếu trước / Phiếu sau**, duyệt các phiếu theo thứ tự thời gian trong cùng phiên làm việc; vị trí hiển thị dạng `x/y`.
- Thẻ phiếu chỉ giữ ảnh đã chấm, SBD, mã đề, điểm và nút **Sửa kết quả phiếu này**. Đã bỏ chú thích overlay, ghi chú cảnh báo và bảng kiểm tra Phần III khỏi khu vực này.
- Điểm được phóng lớn, tô đỏ để dễ quan sát; ảnh giữ tỷ lệ gốc và có giới hạn chiều cao để thẻ không quá dài trên điện thoại.
- Điều hướng trước/sau lấy ảnh overlay theo ID phiếu; nếu overlay không còn thì ưu tiên ảnh căn chỉnh, sau đó dùng ảnh gốc. Không thay đổi nguồn camera, phép xoay hoặc thuật toán chấm.

## Kiểm tra V1.8
- Kiểm tra cú pháp `app.js` và `scanner.worker.js`.
- Kiểm tra các nút trước/sau cập nhật đúng bản ghi và khóa nút tại đầu/cuối danh sách.
- Kiểm tra ảnh được lấy theo `record.id` trong cùng phiên, không dùng lẫn ảnh của phiếu khác.
- Kiểm tra giao diện phiếu vừa chấm chỉ còn SBD, mã đề, điểm và nút sửa; điểm nổi bật màu đỏ.
- Kiểm tra bỏ phần hướng dẫn dài ở màn Chấm bài, giữ nguyên các điều khiển camera và khung canh.
- Chưa kiểm thử trực tiếp trên điện thoại vật lý.

---

## Thay đổi V1.7
- Bổ sung thẻ thông tin **Phiên làm việc / Môn thi** ở màn Chấm bài, đặt ngay phía trên lựa chọn **Chấm theo: Phòng thi / Lớp**.
- Tên phiên và môn thi được lấy trực tiếp từ phiên đang hoạt động; khi đổi phiên hoặc tạo phiên mới, thông tin trên màn Chấm bài tự cập nhật.
- Tên phiên dài được cắt gọn để không tràn chiều ngang; khi cần có thể xem tên đầy đủ qua thuộc tính tiêu đề.
- Khi camera mở toàn màn hình trên điện thoại, thẻ phiên/môn vẫn hiển thị cùng các điều khiển phân nhóm; vùng xem camera được đẩy xuống tương ứng để các phần không chồng lấn.
- Giữ nguyên thuật toán nhận dạng, chấm điểm, camera nguồn, Phần III, trạng thái cảnh báo và lưu trữ của V1.6.

## Kiểm tra V1.7
- Kiểm tra cú pháp `app.js` và `scanner.worker.js`.
- Kiểm tra đủ ID giao diện, không có ID trùng và hai trường thông tin phiên/môn có thể cập nhật qua `renderSessionSelect()`.
- Kiểm tra thứ tự DOM: camera header → thông tin phiên/môn → chọn Phòng/Lớp → vùng camera.
- Kiểm tra CSS desktop, mobile và chế độ camera toàn màn hình không chồng lấn các lớp thông tin.
- Chưa kiểm thử trực tiếp trên thiết bị điện thoại vật lý.

---

## Thay đổi V1.6
- Thiết kế lại bảng kết quả chỉ còn đúng **4 cột: SBD, Điểm, Trạng thái, Ảnh** trên cả máy tính và điện thoại.
- Bỏ các cột phiên, môn, mã đề, phòng/lớp và điểm từng phần khỏi bảng hiển thị để tránh tràn ngang; thông tin chi tiết vẫn được lưu trong bản ghi và tiếp tục có trong file Excel xuất ra.
- Cột **Ảnh** mở ảnh overlay đã chấm của đúng phiếu; nhấn vào phần còn lại của dòng vẫn mở cửa sổ hiệu chỉnh bài chấm.
- Căn chiều rộng 4 cột theo tỷ lệ 28% / 17% / 35% / 20%, giảm padding và tối ưu cỡ chữ cho điện thoại, không yêu cầu cuộn ngang.
- Giữ nguyên nhận dạng OMR, thuật toán tính điểm, cảnh báo, camera, quản lý phiên, lọc và xuất dữ liệu của V1.5.

## Kiểm tra V1.6
- Kiểm tra cú pháp `app.js` và `scanner.worker.js`.
- Kiểm tra bảng kết quả có đúng 4 tiêu đề và mỗi dòng có đúng 4 ô dữ liệu.
- Kiểm tra trạng thái `Đã chấm`, `Chưa tính`, `Sai mã đề` và `Trùng phiếu` vẫn được hiển thị đúng.
- Kiểm tra nút Ảnh vẫn lấy overlay theo ID phiếu, không kích hoạt nhầm thao tác sửa bài.
- Kiểm tra CSS 4 cột không tràn ngang ở kích thước màn hình nhỏ; chưa kiểm thử trực tiếp trên thiết bị vật lý.

---

# TVL-OMR – Phiên bản V1.5

## Thay đổi V1.5
- Bỏ cảnh báo **sai SBD** và **trùng SBD**. Việc đọc/đối chiếu SBD vẫn được giữ trong dữ liệu và có thể chỉnh sửa thủ công, nhưng không làm phát sinh trạng thái cần rà soát.
- Trạng thái cần rà soát chỉ còn hai nguyên nhân: **sai mã đề** và **trùng phiếu**.
- Bổ sung cột **Xem ảnh** ngay bên cạnh cột Trạng thái trong bảng kết quả. Nhấn nút ở dòng nào sẽ mở ảnh overlay đã chấm của đúng phiếu đó; nếu overlay không còn, ứng dụng ghi rõ khi phải hiển thị ảnh đã căn chỉnh hoặc ảnh gốc.
- Hộp xem ảnh có thể đóng bằng nút ×, chạm vùng nền bên ngoài hoặc phím Escape.
- Không thay đổi thuật toán nhận dạng, tính điểm, camera, Phần III, dữ liệu phiên làm việc hoặc cấu hình phòng/lớp.

## Kiểm thử V1.5
- Kiểm tra cú pháp JavaScript của `app.js` và `scanner.worker.js`.
- Kiểm tra bảng kết quả có đủ 14 cột, trong đó **Xem ảnh** đứng ngay sau **Trạng thái**.
- Kiểm tra sự kiện xem ảnh không kích hoạt nhầm thao tác sửa bài của dòng.
- Kiểm tra modal ảnh lấy `overlay` theo `record.id`, thu hồi URL tạm khi đóng và có phương án dự phòng khi thiếu overlay.
- Kiểm tra trạng thái rà soát không còn phụ thuộc SBD; chỉ còn sai mã đề và trùng phiếu.
- Chưa kiểm thử trực tiếp trên camera điện thoại và chưa thay thế đối soát bằng phiếu thực tế.

---

# TVL-OMR – Lịch sử phiên bản V1.4 (đã được V1.5 điều chỉnh)

## Thay đổi trong V1.4

### 1. Đổi tên ứng dụng
- Tên ứng dụng hiển thị là **TVL-OMR**; phiên bản V1.4 là bản trước V1.5.

### 2. Quy tắc trạng thái cảnh báo
Ở V1.4, trạng thái **Cần rà soát** từng được bật trong bốn trường hợp (đã rút xuống còn hai trường hợp trong V1.5):
- **Sai mã đề:** mã đề không đọc đủ 4 chữ số hoặc không có đáp án tương ứng trong phiên.
- **Trùng phiếu:** ảnh gốc có dấu vân tay SHA-256 trùng hoặc cùng SBD + mã đề + nội dung đáp án đã nhận diện trùng với phiếu đã lưu.

Điểm thấp, chất lượng ảnh, câu chưa nhận dạng, vết tẩy hoặc thiếu đáp án chuẩn có thể vẫn xuất hiện trong phần ghi chú nhưng **không tự chuyển trạng thái thành Cần rà soát**.

Ghi chú về trùng phiếu: phát hiện bằng ảnh gốc giống hệt nhau hoặc bằng chữ ký nội dung gồm môn, SBD, mã đề và toàn bộ đáp án đã đọc trong cùng phiên làm việc. Hai lần chụp cùng tờ giấy có thể có ảnh gốc khác nhau nhưng vẫn được nhận diện trùng nếu nội dung OCR/OMR giống nhau.

### 3. Chấm theo phòng hoặc theo lớp
- Ở bước Chấm bài, chỉ chọn một chế độ: **Phòng thi** hoặc **Lớp**.
- Chỉ có một ô nhập tương ứng với chế độ đang chọn; dữ liệu mới không đồng thời gắn cả phòng và lớp.
- Khi đổi chế độ, ô nhập cũ được xóa để tránh một phiếu bị gắn nhầm hai nhóm.
- Dữ liệu cũ có cả phòng và lớp vẫn được giữ nguyên để tra cứu.

### 4. Lọc kết quả
- Mục Kết quả tiếp tục cho phép lọc độc lập theo phiên làm việc, môn thi, phòng thi hoặc lớp.
- Xuất Excel và xuất bộ ảnh sử dụng đúng phạm vi lọc hiện tại.

## Cài đặt
1. Giải nén toàn bộ thư mục.
2. Trên Windows, chạy `CHAY_APP_WINDOWS.bat`.
3. Mở `http://localhost:8000`.
4. Tạo/chọn phiên, nhập đáp án; tại bước chấm chọn **Phòng thi** hoặc **Lớp** rồi nhập một giá trị.
5. Ở mục Kết quả, lọc theo phiên/môn/phòng/lớp rồi xuất Excel hoặc ảnh.

## Kiểm tra V1.4
- Kiểm tra cú pháp JavaScript cho app và worker.
- Kiểm tra logic 4 điều kiện trạng thái và xác nhận điểm thấp không tự tạo trạng thái rà soát.
- Kiểm tra dấu vân tay ảnh trùng; cảnh báo trùng SBD ở V1.4 đã được bỏ trong V1.5.
- Kiểm tra dữ liệu phân nhóm chỉ có phòng hoặc lớp cho phiếu mới; dữ liệu cũ được giữ nguyên.
- Kiểm tra các ID HTML, CSS, gói ZIP và khởi tạo giao diện.
- Chưa kiểm thử thực tế trên nhiều thiết bị/camera và chưa thay thế đối soát phiếu thật trước khi chốt điểm.

---

# OMR Chấm phiếu – Phiên bản V1.3

## Điểm mới trong V1.3

### 1. Trạng thái “Cần rà soát”
- Chỉ bật khi mã đề không đọc đủ 4 chữ số, mã đề không có đáp án trong phiên hiện tại, hoặc tổng điểm thấp hơn ngưỡng điểm thấp của phiên.
- Ngưỡng mặc định là **2,00 điểm**, có thể điều chỉnh trong phần thiết lập phiên làm việc.
- Các cảnh báo SBD thiếu/sai định dạng, SBD trùng/không thuộc danh sách, chất lượng ảnh, vết tẩy và đáp án chưa rõ vẫn được ghi trong ghi chú nhưng không tự biến trạng thái thành “Cần rà soát”.
- Lưu ý: phần mềm chỉ có thể xác định mã đề sai khi mã đọc được không hợp lệ hoặc không có trong danh sách đáp án của phiên. Nếu tô nhầm một mã đề khác cũng đã được khai báo đáp án, giáo viên cần đối chiếu với đề thực tế.

### 2. Đánh dấu đáp án sai trên ảnh đã chấm
- Trên ảnh overlay, lựa chọn đã tô nhưng khác đáp án chuẩn được đánh dấu **X màu tím**.
- Áp dụng cho Phần I, từng ý Đúng/Sai của Phần II và các ký tự đã chọn trong câu trả lời ngắn Phần III khi đáp án số không khớp.
- Vòng/đánh dấu nhận dạng và cảnh báo hiện có vẫn được giữ; X tím là lớp đối chiếu với đáp án chuẩn để giáo viên xem nhanh.

### 3. Phiên làm việc và môn thi
- Có thể tạo nhiều phiên làm việc, đặt tên phiên và chọn môn thi khi tạo.
- Mỗi phiên lưu riêng môn, cấu trúc câu hỏi, thang điểm, ngưỡng điểm thấp, đáp án theo mã đề và danh sách SBD. Chuyển phiên sẽ nạp lại đúng cấu hình và đáp án của phiên đó.
- Dữ liệu V1.2 cũ được tự động đưa vào một phiên có tên **“Phiên làm việc cũ”**; kết quả đã chấm được giữ lại.

### 4. Cấu trúc môn và “Môn khác”
- Các môn có cấu trúc định sẵn được khóa số câu theo từng phần, tránh sửa nhầm số câu sử dụng.
- Khi chọn **Môn khác**, có thể tự đặt số câu Phần I/II/III và điểm mỗi câu/đơn vị điểm của từng phần.
- Điểm tối đa được tính theo cấu hình của phiên; Excel ghi kèm phiên làm việc, môn, phòng, lớp, điểm từng phần, điểm tối đa, trạng thái và ghi chú.

### 5. Lọc và xuất kết quả
- Có thể xem/xuất tất cả phiếu hoặc lọc theo phiên làm việc, môn thi, phòng thi hoặc lớp.
- Xuất Excel và bộ ảnh sử dụng cùng phạm vi đang chọn.
- Dữ liệu của các phiên khác không bị xóa khi xóa kết quả phiên hiện tại.

### 6. Giao diện điện thoại
- Cỡ chữ, ô nhập và nút thao tác được tăng cho màn hình cảm ứng.
- Bố cục phiên làm việc, cấu hình môn, nhập đáp án, kết quả co theo chiều rộng điện thoại; bảng kết quả trên điện thoại ưu tiên SBD, mã đề, điểm và trạng thái.
- Chế độ camera và thuật toán nhận dạng hiện có được giữ nguyên.

## Cài đặt và sử dụng
1. Giải nén toàn bộ thư mục.
2. Trên Windows, chạy `CHAY_APP_WINDOWS.bat`.
3. Mở `http://localhost:8000`.
4. Tạo phiên làm việc, chọn môn, nhập đáp án và danh sách SBD; nhập phòng/lớp ở bước chấm nếu cần.
5. Ở mục Kết quả, chọn phạm vi muốn xem/xuất trước khi bấm Xuất Excel hoặc Xuất bộ ảnh.

## Kiểm tra V1.3
- Đã kiểm tra cú pháp JavaScript cho `app.js` và `scanner.worker.js`.
- Đã kiểm tra cấu trúc HTML, ID điều khiển và tính toàn vẹn gói ZIP.
- Đã chạy kiểm thử logic: trạng thái rà soát theo mã đề/ngưỡng điểm, cấu hình môn tùy chỉnh, điểm tối đa và dữ liệu Excel nhiều phiên.
- Đã kiểm tra các đoạn vẽ X tím cho đáp án sai ở Phần I, II và III trong worker.
- Chưa kiểm thử trực tiếp trên nhiều điện thoại và chưa thay thế việc đối soát ảnh phiếu thật trước khi chốt điểm chính thức.

---

# OMR – Phiên bản V1.2 (giao diện tối ưu cho điện thoại)

## Thay đổi camera
- Quay lại cách xem trước ban đầu bằng thẻ `<video>` nhận trực tiếp luồng `getUserMedia`.
- Không dùng Canvas để dựng hình xem trước.
- Không xoay 90°, 180° hoặc 270°; không lật ảnh; không ép tỷ lệ 9:16 hay độ phân giải.
- Ảnh chấm được lấy trực tiếp từ khung hình video tại `videoWidth × videoHeight`, không xoay/cắt trước khi gửi bộ nhận dạng.
- Khung canh bốn góc được đặt theo vùng video hiển thị thực tế, giữ đúng tỷ lệ bằng `object-fit: contain`.
- Giữ các chức năng hiện có: căn 3/4 góc, tự động chấm, âm báo, đáp án Excel nhiều mã đề, chấm Phần III, lọc phòng/lớp, xuất Excel/ảnh và chấm lại từ ảnh gốc.

## Chạy trên Windows
1. Giải nén toàn bộ thư mục.
2. Chạy `CHAY_APP_WINDOWS.bat`.
3. Mở `http://localhost:8000`.

## Dùng camera điện thoại
Cần mở app qua HTTPS hoặc localhost và cấp quyền camera cho Chrome. App dùng camera sau nếu trình duyệt chọn được `facingMode: environment`. Hướng và tỷ lệ khung hình phụ thuộc vào luồng gốc mà điện thoại/trình duyệt cung cấp.

## Lưu ý
Đây là bản OMR thử nghiệm; cần kiểm tra với các phiếu thực tế trước khi dùng chốt điểm. Nếu điện thoại cung cấp luồng ngang, app sẽ hiển thị và lưu đúng luồng ngang đó; không tự chuyển thành dọc. Bộ nhận dạng camera đang dùng hướng đầu vào 0°, nên cần đặt phiếu sao cho nội dung nằm đúng hướng trong hình gốc hoặc rà soát kết quả khi app cảnh báo.


## Cập nhật khung canh 4 góc
- Bốn ô canh có kích thước 56 × 68 px (rộng × cao), là hình chữ nhật đặt đứng trên cả máy tính và điện thoại.
- Tâm của mỗi ô vẫn giữ đúng tọa độ mốc vuông đen ngoài phiếu; chỉ đổi kích thước khung hướng dẫn, không thay đổi tọa độ nhận dạng.
- Khi khớp, khung chuyển xanh lá chuối dạng trong mờ để vẫn nhìn thấy mốc đen bên dưới.
- Không thay đổi nguồn camera, hướng ảnh, tỷ lệ video hoặc quy trình chụp/chấm.

## Cấu hình số câu theo môn thi
Ứng dụng tự đặt số câu theo cấu trúc bài thi tốt nghiệp THPT:

| Môn | Phần I | Phần II | Phần III |
|---|---:|---:|---:|
| Toán | 12 | 4 | 6 |
| Vật lí, Hóa học, Sinh học, Địa lí | 18 | 4 | 6 |
| Lịch sử, Giáo dục kinh tế - pháp luật | 24 | 4 | 0 |
| Tin học | 24 | 6 | 0 |
| Công nghệ công nghiệp, Công nghệ nông nghiệp | 24 | 4 | 0 |
| Ngoại ngữ | 40 | 0 | 0 |

Số câu trên là số câu dùng để chấm, không phải tổng số ô in trên phiếu. Các câu/ô nằm ngoài cấu trúc của môn đang chọn được gắn trạng thái `UNUSED`: không tính điểm, không đưa vào cảnh báo bỏ trống và không vẽ vòng tròn đỏ trên ảnh overlay. Khi đổi môn, hãy kiểm tra lại môn và nạp đáp án đúng trước khi quét.

## Quy tắc đọc Phần III – trả lời ngắn
- Mỗi câu dùng tối đa 4 cột lựa chọn; mỗi cột chọn một trong các số 0–9 hoặc dấu đặc biệt được in cùng cột, tô liên tiếp từ trái sang phải.
- Các cột trống ở bên phải chữ số cuối cùng được hiểu là không sử dụng, không bị tô đỏ.
- Nếu bỏ trống một cột ở giữa rồi lại tô cột bên phải, phiếu được đưa vào rà soát vì sai quy tắc tô liên tiếp.
- Bốn cột Phần III là bốn nhóm lựa chọn thống nhất. Cột 1 gồm dấu trừ hoặc số 0–9; cột 2 gồm dấu phẩy sau chữ số thứ nhất hoặc số 0–9; cột 3 gồm dấu phẩy sau chữ số thứ hai hoặc số 0–9; cột 4 gồm số 0–9. Mỗi cột chỉ được chọn một ô.
- Bộ nhận dạng so sánh dấu đặc biệt và các số 0–9 trong cùng cột, sau đó ghép đúng ký tự đã chọn theo thứ tự trái sang phải. Khi dấu phẩy/dấu trừ được chọn, các ô số 0–9 còn lại trong chính cột đó là lựa chọn không dùng và không bị đánh dấu đỏ.
- Dấu tô rõ được tự nhận dạng; dấu tô nhẹ nhưng có một lựa chọn nổi trội được giữ lại với cảnh báo để giáo viên rà soát. Trường hợp hai số gần ngang nhau hoặc chưa đủ tin cậy sẽ không tự kết luận; app hiển thị chữ số dự đoán màu cam trong overlay và trong cửa sổ sửa bài/Excel.
- Excel chi tiết lưu bốn cột lựa chọn (mỗi cột có thể là số, dấu trừ hoặc dấu phẩy), đáp án đã đọc, dự đoán và kết quả đối chiếu.

## Ghi chú kiểm thử phiên bản này
Đã chạy kiểm thử tự động cho các dạng Phần III: 1 chữ số, 2 chữ số, 3 chữ số, 4 chữ số, số âm, số thập phân, dấu phẩy sau chữ số 1 hoặc 2, cột phải để trống, cột giữa bị bỏ trống, ô nghi ngờ và tô hai lựa chọn. Đã kiểm tra tích hợp từ chuỗi đáp án đã đọc đến hàm tính điểm; bộ dữ liệu thử có 6 đáp án đúng cho 6 câu Phần III và đạt 3,0/3,0 điểm theo cấu hình Toán.

Các thử nghiệm dùng ảnh mẫu số hóa và dữ liệu mô phỏng, chưa thay thế việc kiểm thử bằng ảnh chụp thật từ nhiều điện thoại, loại bút, mức độ tô và điều kiện ánh sáng. Khi có phiếu thực tế đọc sai, hãy giữ ảnh gốc, ảnh overlay và bảng Excel chi tiết để hiệu chỉnh ngưỡng theo dữ liệu thực tế.

Nếu xuất hiện dấu nghi ngờ ở một cột bên phải (không phải ô trống sạch), ứng dụng sẽ hiển thị một chữ số dự đoán màu cam nhưng không tự ghép/chấm số đó; giáo viên cần xác nhận trong cửa sổ sửa bài. Cách này tránh việc coi một vết tẩy chưa rõ là một chữ số hợp lệ.

## Sửa nhận dạng dấu phẩy và dấu âm ở Phần III
- Các ô dấu trừ/dấu phẩy được đọc cùng một nhóm với 0–9 theo đúng cột đứng của chúng trên phiếu. Không còn chấm/đánh dấu các ô số khác cùng cột như câu bỏ sót.
- Các lựa chọn dấu tô nhẹ vẫn được giữ khi có bằng chứng tương đối đủ và sẽ gắn trạng thái `RESIDUE` để giáo viên rà soát.
- Ví dụ: cột 1 tô `7`, cột 2 tô `,`, cột 3 tô `5` được ghép thành `7,5`. Nếu cột 1 tô `-`, cột 2 tô `7`, cột 3 tô `,`, cột 4 tô `5`, kết quả là `-7,5`.

### Kiểm thử riêng dấu phẩy/dấu âm
Đã chạy kiểm thử logic cột thống nhất với dữ liệu mô phỏng: `7 | , | 5` → `7,5`; `- | 7 | , | 5` → `-7,5`; `7 | 5 | , | 2` → `75,2`; `1 | , | 2 | 3` → `1,23`; `- | 1 | 2 | 3` → `-123`; `1 | 2 | 3 | 4` → `1234`. Nếu bỏ trống một cột giữa rồi tô cột bên phải, câu được đưa vào rà soát.

Các dấu đặc biệt và chữ số dùng cùng quy trình so sánh trong một cột (nhóm 11 lựa chọn ở cột 1–3 và nhóm 10 lựa chọn ở cột 4). Kiểm thử mô phỏng không thay thế thử nghiệm ảnh chụp thực tế từ điện thoại và bút chì của học sinh.


## Phiên bản V1.1 – Bốn cột lựa chọn thống nhất ở Phần III
- Nhãn **V1.1** hiển thị ở đầu giao diện, cạnh tên OMR Chấm phiếu.
- Bốn cột Phần III là bốn nhóm lựa chọn loại trừ lẫn nhau: cột 1 gồm dấu `-` hoặc số 0–9; cột 2 gồm dấu `,` sau chữ số thứ nhất hoặc số 0–9; cột 3 gồm dấu `,` sau chữ số thứ hai hoặc số 0–9; cột 4 gồm số 0–9.
- Khi một cột đã chọn dấu `-` hoặc `,`, các ô số 0–9 còn lại trong cùng cột chuyển sang màu trung tính, không bị đánh dấu đỏ. Khi chọn số, ô dấu đặc biệt cùng cột cũng chuyển sang màu trung tính.
- Ví dụ: `7 | , | 5 | trống` → `7,5`; `- | 7 | , | 5` → `-7,5`; `7 | 5 | , | 2` → `75,2`; `1 | , | 2 | 3` → `1,23`.
- Các lựa chọn được ghép từ trái sang phải. Cột trống bên phải sau lựa chọn cuối không bị đánh dấu đỏ; bỏ trống ở giữa dãy rồi tô cột bên phải sẽ được cảnh báo.
- Đáp án tối đa 4 ký tự theo 4 cột của phiếu và phải có ít nhất một chữ số. Vì vậy `12,34` có 5 ký tự, không hợp lệ với phiếu 4 cột.
- Overlay, cửa sổ rà soát và Excel chi tiết hiển thị từng cột là số, dấu trừ, dấu phẩy hoặc để trống.

### Kiểm thử V1.1
Đã kiểm tra cú pháp JavaScript và chạy thử logic ghép cột cho `7,5`, `-7,5`, `75,2`, `1,23`, `-123`, `1234` và trường hợp bỏ trống cột giữa. Đã kiểm tra overlay: khi cột 2 chọn dấu phẩy, dấu phẩy chuyển xanh, các số 0–9 bên dưới cùng cột chuyển màu trung tính, không đỏ; cột bên phải không dùng được bỏ qua. Các phép thử dùng dữ liệu mô phỏng, chưa thay thế thử nghiệm với ảnh chụp bút chì thực tế trên điện thoại.


## Phiên bản V1.2 – Tối ưu giao diện điện thoại
- Nhãn phiên bản **V1.2** hiển thị cạnh tên ứng dụng để thuận tiện quản lý bản phát hành.
- Thu gọn thanh đầu trang và thanh chuyển bước; ẩn phần giới thiệu dài trên màn hình nhỏ.
- Tổ chức lại cấu hình môn, số câu và mã đề theo chiều rộng điện thoại; phần đối chiếu danh sách SBD chuyển thành mục mở rộng để không chiếm chỗ mặc định.
- Nâng cỡ chữ, chiều cao ô nhập và nút thao tác để dễ chạm; tránh trình duyệt tự phóng to khi chạm vào ô nhập.
- Rút gọn phần nhập đáp án: tab ba phần rõ ràng, lưới đáp án nhiều cột, vùng danh sách có cuộn riêng thay vì kéo cả trang.
- Màn chấm bài khi camera chưa mở được bố trí gọn theo chiều dọc; khi mở camera, chế độ camera toàn màn hình hiện có được giữ nguyên.
- Màn kết quả ưu tiên SBD, mã đề, điểm và trạng thái; ẩn các cột phụ trên điện thoại để bảng vừa chiều rộng. Các dữ liệu đầy đủ vẫn nằm trong hồ sơ bài chấm và file Excel xuất ra.
- Các mục xuất ảnh, chấm lại và lọc theo phòng/lớp được chuyển thành các nút lớn, xếp thành lưới vừa màn hình.
- Không thay đổi thuật toán nhận dạng, cấu hình số câu theo môn, quy tắc Phần III, dữ liệu đã lưu hoặc xử lý nguồn camera.

### Kiểm tra V1.2
Đã kiểm tra cú pháp JavaScript của ứng dụng và worker, cấu trúc HTML/CSS, các ID điều khiển được JavaScript tham chiếu và cấu trúc ZIP. CSS điện thoại được bổ sung theo các breakpoint 700 px và 360 px; camera live được loại trừ khỏi các quy tắc bố cục thông thường để giữ nguyên màn chụp toàn màn hình. Chưa kiểm thử trên thiết bị Android/iPhone thực tế; cần kiểm tra lại trên điện thoại đang sử dụng, đặc biệt các màn hình rộng 360–430 px.


## V1.11 - Hỗ trợ hai mẫu phiếu

- **Phiếu BGD-TVL**: giữ nguyên bộ tọa độ, mốc ngoài, neo vuông nội bộ và thuật toán nhận dạng hiện có.
- **Phiếu BGD-HTK**: bổ sung hồ sơ hình học riêng đo từ PDF một trang `phieu-TN_2025_Official-40-8-6-den-trang.pdf`: 10 mốc vuông lớn theo 5 hàng; vùng SBD 8 cột, mã đề 4 cột; tọa độ Phần I (40 câu), Phần II (8 câu x 4 ý), Phần III (6 câu với 4 cột lựa chọn). Mẫu HTK không có neo vuông nhỏ bên trong, nên hiệu chỉnh dựa trên 10 mốc lớn và tinh chỉnh từng ô bằng dò viền vòng.
- Khi tạo phiên làm việc mới, chọn **Phiếu BGD-TVL** hoặc **Phiếu BGD-HTK**. Phiên lưu loại phiếu; khi chấm lại ảnh gốc, app dùng lại mẫu của phiên/phiếu đó.
- Excel có thêm cột **Loại phiếu**. Khi xuất ảnh, ảnh gốc và ảnh đã chấm được chia thư mục con `BGD-TVL` / `BGD-HTK`.
- Thuật toán phân loại ô, ghép đáp án, tính điểm và so đáp án dùng chung, không thay đổi.
- Với BGD-HTK, do mẫu giấy không có ô in sẵn tên “Điểm”, bảng điểm được đặt trong một dải tiêu đề bổ sung phía trên ảnh đã chấm để không che nội dung phiếu. Ảnh gốc vẫn giữ nguyên.

### Chọn đúng mẫu phiếu
Tạo phiên làm việc mới và chọn loại phiếu trước khi nhập đáp án/chấm bài. Các phiên cũ tự mặc định là **BGD-TVL** để giữ tương thích. Không dùng lẫn ảnh BGD-HTK trong phiên BGD-TVL hoặc ngược lại.
