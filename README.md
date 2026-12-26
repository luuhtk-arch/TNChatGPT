# TVL-OMR V1.14

## Phạm vi nâng cấp

Bản V1.14 chỉ bổ sung hiệu chỉnh vùng SBD/mã đề và điều kiện chụp dành riêng cho **Phiếu BGD-HTK**. Bộ nhận dạng và quy tắc chấm của **Phiếu BGD-TVL** được giữ nguyên.

## 1. Tăng độ chính xác SBD và mã đề cho BGD-HTK

- Bổ sung dò 11 vạch chữ nhật đen in cạnh vùng SBD/mã đề trên phiếu HTK.
- Dùng ít nhất 6/11 vạch phát hiện được để nội suy sai lệch theo từng hàng chữ số.
- Áp dụng hiệu chỉnh cục bộ vào tọa độ các ô SBD và mã đề trước khi đo độ đậm; không áp dụng sang Phần I, II, III.
- Nếu không đủ vạch căn, ứng dụng vẫn đọc theo tọa độ chuẩn nhưng ghi cảnh báo để người chấm kiểm tra kỹ SBD và mã đề.

## 2. Điều kiện chụp tự động riêng cho BGD-HTK

- Cần ít nhất 3/4 góc khớp, bắt buộc có góc trên phải.
- Cần ít nhất 5/10 mốc vuông lớn nhận diện được.
- Phiếu phải giữ ổn định gần 2 giây, qua ít nhất 3 lần kiểm tra chuyển động.
- Nếu mất mốc/góc trước khi đạt ổn định, ứng dụng cảnh báo phiếu bị rút khỏi khung quá nhanh hoặc còn di chuyển.
- Khi phiếu đã chấm xong, hệ thống chỉ mở khóa để chấm phiếu tiếp theo sau khi nhận thấy phiếu hiện tại thực sự rời khỏi khung; thời gian chờ ổn định không tự mở khóa và không gây chấm lặp.

## 3. BGD-TVL

- Giữ nguyên cấu hình tọa độ, các neo nội bộ, điều kiện camera và nhánh tự động chụp cũ.
- Bộ hiệu chỉnh 11 vạch chỉ chạy khi phiên hiện tại dùng BGD-HTK.

## 4. Cài đặt

1. Giải nén toàn bộ thư mục.
2. Trên Windows, chạy `CHAY_APP_WINDOWS.bat`.
3. Truy cập `http://localhost:8000` nếu trình duyệt chưa tự mở.
4. Chọn đúng loại phiếu BGD-HTK trong phiên làm việc trước khi mở camera.

Khi triển khai trên điện thoại, mở ứng dụng qua HTTPS và tải lại trang sau khi cập nhật để trình duyệt nạp `scanner.worker.js?v=1.14` mới.

## 5. Kiểm thử đã thực hiện

- Kiểm tra cú pháp `app.js` và `scanner.worker.js`.
- Ảnh HTK thực tế đã nắn phối cảnh: nhận diện 11/11 vạch; mã đề mẫu `0404` giữ nguyên 4/4 chữ số; SBD để trống vẫn được đọc là trống.
- Ảnh HTK mô phỏng cong/lệch cục bộ: nhận diện 11/11 vạch; mã đề `0404` tiếp tục được đọc đúng.
- Đối chiếu cấu hình BGD-TVL giữa V1.13 và V1.14: giữ nguyên.
- Chưa thể xác nhận hành vi camera trực tiếp trên từng model điện thoại; cần thử phiếu thực tế trước khi chấm chính thức.
