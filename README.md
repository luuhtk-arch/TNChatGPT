# OMR – Phiên bản camera nguyên bản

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
