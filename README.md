# TVL-OMR – Phiên bản V1.13

## V1.13 – Sửa nhận diện góc camera cho Phiếu BGD-HTK

Bản này tập trung sửa lỗi camera báo chưa nhận đủ mốc hoặc không khớp góc khi sử dụng **Phiếu BGD-HTK**.

### Nguyên nhân đã xác định

- Phiếu BGD-HTK có 10 ô vuông đen lớn nằm thành 5 cặp theo chiều dọc; mẫu này không có các ô vuông neo nhỏ bên trong các khối trả lời như BGD-TVL.
- Kích thước mốc BGD-HTK nhỏ hơn mẫu BGD-TVL. Khi khung camera được thu nhỏ để xử lý, ngưỡng phát hiện mốc cũ có thể loại bỏ các ô vuông HTK.
- Khung canh cũ được đặt vào trong ảnh quá nhiều (90%), trong khi các mốc HTK nằm sát mép phiếu hơn; worker có thể phát hiện đủ 10 mốc nhưng vẫn báo 0/4 góc khớp.
- Chất lượng camera và bước chấm thực tế trước đây dùng ngưỡng mốc tối thiểu khác nhau.

### Các thay đổi

1. Bộ phát hiện mốc có tham số riêng cho BGD-HTK: ngưỡng kích thước tối thiểu, độ đậm và tỷ lệ hình vuông được điều chỉnh theo kích thước in của mẫu này.
2. Khung canh BGD-HTK được mở rộng lên 98% vùng hình camera và dùng đúng tỷ lệ hình học 2048 × 2924 của mẫu HTK.
3. Ngưỡng sai lệch cho 4 góc BGD-HTK được nới theo kích thước khung HTK để tránh báo không khớp do sai số vài pixel khi camera thu nhỏ ảnh.
4. Bỏ điều kiện bắt buộc toàn bộ khung video phải có chiều dọc. Ứng dụng vẫn giữ nguyên thứ tự điểm ảnh nguồn (không xoay); việc nhận dạng dựa trên tỷ lệ hình học của các mốc trên phiếu.
5. Camera và bước chấm thật dùng cùng ngưỡng tối thiểu 5 mốc ngoài cho HTK, tránh camera báo sẵn sàng nhưng worker chấm lại từ chối vì thiếu mốc thứ sáu.
6. Màn hình trạng thái hiển thị số mốc theo đúng mẫu: BGD-HTK là `/10 mốc ngoài`, BGD-TVL là `/8 mốc ngoài`, đồng thời hiển thị mẫu phiếu đang được dùng.
7. Giữ nguyên bộ chấm điểm chung, nhận dạng SBD/mã đề, Phần I, II, III, điểm tổng và overlay. Không thay đổi công thức chấm.

### Kiểm thử

Đã chạy worker trong Chromium với ảnh thật BGD-HTK do người dùng cung cấp và ảnh mô phỏng khung camera:

| Bộ thử | Mốc ngoài | Góc khớp | Kết quả |
|---|---:|---:|---|
| Ảnh BGD-HTK chụp thực tế | 10/10 | 4/4 | Sẵn sàng |
| Nguồn dọc 720 × 1280 | 10/10 | 4/4 (hoặc 3/4 với lệch góc nhẹ) | Sẵn sàng |
| Nguồn ngang 1280 × 720, giữ nguyên điểm ảnh | 10/10 | 4/4 | Sẵn sàng |
| Chấm ảnh BGD-HTK nguồn ngang | 10/10 | — | Chấm hợp lệ, đọc được mã đề và các phần trả lời |

### Cách cập nhật

1. Giải nén toàn bộ thư mục `TVL-OMR_V1.13`.
2. Chạy `CHAY_APP_WINDOWS.bat` trên Windows hoặc cập nhật toàn bộ thư mục trên hosting HTTPS.
3. Trên điện thoại, đóng camera, tải lại trang TVL-OMR rồi mở camera lại để trình duyệt nạp `scanner.worker.js` mới.
4. Vào Thiết lập, xác nhận phiên đang mở dùng **Phiếu BGD-HTK**. Trên màn Chấm bài, tên mẫu phiếu cũng phải hiển thị BGD-HTK.

### Lưu ý

Các phép thử camera được mô phỏng từ ảnh thật/ảnh bố trí trong khung video, chưa phải phiên camera trực tiếp trên đúng điện thoại Xiaomi của người dùng. Khi thử thực tế, nếu màn hình báo `10/10 mốc ngoài` nhưng chỉ 2/4 góc khớp, hãy đảm bảo phiếu nằm trọn trong khung canh; không cần xoay ảnh hoặc đổi thuật toán chấm.
