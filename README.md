# TVL-OMR V1.15

## Cập nhật điều kiện chụp tự động BGD-HTK

Bản V1.15 chỉ thay đổi điều kiện camera dành cho **Phiếu BGD-HTK**. Bộ nhận dạng hình học, điều kiện chụp và thuật toán chấm **BGD-TVL giữ nguyên**.

### Điều kiện chụp BGD-HTK

- Cần tối thiểu **3/4 góc khớp**; chấp nhận bất kỳ tổ hợp 3 góc nào, không bắt buộc góc trên phải.
- Cần tối thiểu **5/10 mốc vuông lớn** được nhận diện.
- Đã bỏ yêu cầu giữ phiếu ổn định gần 2 giây.
- Đã bỏ yêu cầu tối thiểu 3 lần kiểm tra chuyển động.
- Camera chỉ cần **một cặp khung hình liên tiếp** để so chuyển động. Nếu độ dịch chuyển trung vị không vượt ngưỡng, phiếu được coi là sẵn sàng chụp ngay.
- Nếu phiếu còn di chuyển rõ giữa hai khung hình, camera tiếp tục chờ cặp khung hình tiếp theo; không cần đợi đủ thời gian cố định.
- Điều kiện độ nét, tỷ lệ hình học và số mốc vẫn được giữ nguyên.
- Cơ chế khóa chống chấm lặp và cảnh báo khi phiếu rời khung trước khi nhận dạng hoàn tất vẫn được giữ.

### BGD-TVL

Không thay đổi bất kỳ logic nhận dạng, căn góc, thời gian tự chụp hoặc công thức tính điểm nào của BGD-TVL.

### Cài đặt

1. Giải nén toàn bộ thư mục.
2. Trên Windows, chạy `CHAY_APP_WINDOWS.bat`.
3. Trên điện thoại, triển khai qua HTTPS và tải lại trang để trình duyệt nạp `app.js?v=1.15` và `scanner.worker.js?v=1.15`.

### Kiểm tra kỹ thuật

- Đã kiểm tra cú pháp `app.js` và `scanner.worker.js`.
- Kiểm tra logic worker: mọi tổ hợp 3/4 góc, kể cả không có góc trên phải, được chấp nhận nếu đủ mốc, độ nét và tỷ lệ hình học.
- Kiểm tra gate HTK: khung đầu tiên chỉ lưu mốc; khung thứ hai ổn định được phép chụp ngay, không đợi timer hoặc bộ đếm 3 lần.
- Kiểm tra tình huống phiếu đang di chuyển: gate từ chối cặp khung hình có dịch chuyển lớn và chấp nhận cặp tiếp theo khi đã đứng yên.
- Nhánh xử lý BGD-TVL được giữ nguyên.
- Chưa kiểm thử trực tiếp camera trên điện thoại Xiaomi của người dùng.
