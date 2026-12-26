# TVL-OMR V1.16

## Nâng cấp giao diện camera khi chấm bài

Bản V1.16 chỉ thay đổi phần trình bày và thông báo trong giao diện camera; giữ nguyên bộ nhận dạng BGD-TVL, BGD-HTK, điều kiện chụp của từng mẫu phiếu và thuật toán chấm điểm.

### 1. Thông báo trạng thái camera

- Đưa thông báo như "Chờ camera", "Đang căn chỉnh", "Hãy đưa phiếu vào lại" lên phía trên vùng xem camera.
- Không đặt thông báo ở sát đáy khung hình để tránh che hai góc định vị phía dưới.
- Cảnh báo bằng toast khi đang camera trên điện thoại cũng được đưa lên vùng phía trên, tránh khu vực nút chụp và các mốc góc dưới.

### 2. Thông báo kết quả sau khi chấm

- Khi chấm xong, hiển thị bảng kết quả nổi ở chính giữa khung camera.
- Tổng điểm được hiển thị lớn, màu xanh lá chuối sáng trên nền tối.
- Điểm Phần I, II, III hiển thị nhỏ hơn ở dòng bên dưới; phần không áp dụng hiển thị dấu gạch ngang.
- Thông báo tự ẩn sau khoảng 3,6 giây; khi chấm phiếu tiếp theo sẽ được thay bằng kết quả mới.
- Nếu phiếu chỉ được lưu nhưng chưa đủ dữ liệu tính điểm, bảng sẽ ghi "Đã lưu phiếu / Chưa tính điểm" thay vì hiển thị điểm giả.

### 3. Tinh gọn phần đầu khi camera đang hoạt động

- Ẩn dòng kỹ thuật dưới tiêu đề camera (ví dụ độ phân giải nguồn, thông tin không xoay).
- Khi vào chế độ camera toàn màn hình trên điện thoại, phần đầu chỉ giữ công tắc **Tự động chấm**.
- Thông tin phiên/môn và lựa chọn Phòng/Lớp vẫn được giữ để người chấm kiểm soát phiên đang làm việc.

### 4. Những phần không thay đổi

- Không thay đổi luồng camera, không xoay hoặc ép hướng video.
- Không thay đổi điều kiện chụp BGD-TVL hoặc BGD-HTK.
- Không thay đổi hình học nhận dạng, worker, ngưỡng tô hoặc thuật toán tính điểm.
- Không thay đổi cách lưu ảnh gốc, ảnh overlay, kết quả và Excel.

### Cài đặt

1. Giải nén toàn bộ thư mục TVL-OMR V1.16.
2. Windows: chạy `CHAY_APP_WINDOWS.bat`.
3. Điện thoại: triển khai qua HTTPS và tải lại trang để tải CSS/JS với cache version `1.16`.

### Kiểm tra kỹ thuật

- Kiểm tra cú pháp JavaScript và Worker.
- Kiểm tra markup banner kết quả và trạng thái hidden/visible.
- Kiểm tra trạng thái tổng điểm và điểm từng phần được lấy từ bản ghi đã chấm; không tính lại điểm ở giao diện.
- Kiểm tra CSS: status nằm trên, banner kết quả căn giữa, hai vùng không phủ lên góc định vị dưới.
- Camera và thuật toán nhận dạng/chấm điểm không bị sửa trong bản này.
