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
- Mỗi câu dùng 1 đến 4 cột chữ số; học sinh tô liên tiếp từ cột trái sang phải.
- Các cột trống ở bên phải chữ số cuối cùng được hiểu là không sử dụng, không bị tô đỏ.
- Nếu bỏ trống một cột ở giữa rồi lại tô cột bên phải, phiếu được đưa vào rà soát vì sai quy tắc tô liên tiếp.
- Ô dấu âm và hai vị trí dấu phẩy là các lựa chọn riêng trên phiếu. Dấu phẩy chỉ được đặt sau chữ số thứ nhất hoặc thứ hai theo vị trí in trên phiếu.
- Bộ nhận dạng trả về chữ số ở từng cột theo hàng 0–9, sau đó ghép trái sang phải, thêm dấu âm/dấu phẩy và chuyển kết quả dạng chuỗi sang bộ chấm.
- Dấu tô rõ được tự nhận dạng; dấu tô nhẹ nhưng có một lựa chọn nổi trội được giữ lại với cảnh báo để giáo viên rà soát. Trường hợp hai số gần ngang nhau hoặc chưa đủ tin cậy sẽ không tự kết luận; app hiển thị chữ số dự đoán màu cam trong overlay và trong cửa sổ sửa bài/Excel.
- Excel chi tiết lưu riêng bốn cột số, dấu âm, vị trí dấu phẩy, đáp án đã đọc, dự đoán và kết quả đối chiếu.

## Ghi chú kiểm thử phiên bản này
Đã chạy kiểm thử tự động cho các dạng Phần III: 1 chữ số, 2 chữ số, 3 chữ số, 4 chữ số, số âm, số thập phân, dấu phẩy sau chữ số 1 hoặc 2, cột phải để trống, cột giữa bị bỏ trống, ô nghi ngờ và tô hai lựa chọn. Đã kiểm tra tích hợp từ chuỗi đáp án đã đọc đến hàm tính điểm; bộ dữ liệu thử có 6 đáp án đúng cho 6 câu Phần III và đạt 3,0/3,0 điểm theo cấu hình Toán.

Các thử nghiệm dùng ảnh mẫu số hóa và dữ liệu mô phỏng, chưa thay thế việc kiểm thử bằng ảnh chụp thật từ nhiều điện thoại, loại bút, mức độ tô và điều kiện ánh sáng. Khi có phiếu thực tế đọc sai, hãy giữ ảnh gốc, ảnh overlay và bảng Excel chi tiết để hiệu chỉnh ngưỡng theo dữ liệu thực tế.

Nếu xuất hiện dấu nghi ngờ ở một cột bên phải (không phải ô trống sạch), ứng dụng sẽ hiển thị một chữ số dự đoán màu cam nhưng không tự ghép/chấm số đó; giáo viên cần xác nhận trong cửa sổ sửa bài. Cách này tránh việc coi một vết tẩy chưa rõ là một chữ số hợp lệ.

## Sửa nhận dạng dấu phẩy và dấu âm ở Phần III
- Giữ nguyên tọa độ theo phiếu gốc: ô dấu âm nằm trên cột số thứ nhất; hai ô dấu phẩy tương ứng dấu phẩy sau chữ số thứ nhất hoặc sau chữ số thứ hai.
- Hạ ngưỡng nhận diện riêng cho hai loại ô điều khiển này để nét tô chì/tô nhẹ không bị xem thành ô trống.
- Nếu một vị trí dấu phẩy có nét tô nổi trội nhưng chưa thật đậm, ứng dụng vẫn ghép dấu phẩy vào đáp án và gắn trạng thái `RESIDUE` để giáo viên rà soát, thay vì loại dấu phẩy khỏi số.
- Dấu âm tô nhẹ cũng được giữ trong chuỗi đáp án với trạng thái rà soát.
- Nếu cả hai vị trí dấu phẩy đều có mực rõ, ứng dụng không tự chọn một vị trí mà đưa câu vào hàng chờ xác nhận.
- Ví dụ: tô số `7` ở cột số 1, tô vị trí dấu phẩy sau chữ số thứ nhất, và tô số `5` ở cột số 2 sẽ được ghép thành `7,5`. Nếu tô dấu âm cùng các ô trên thì kết quả là `-7,5`.

### Kiểm thử riêng dấu phẩy/dấu âm
Đã chạy kiểm thử worker với dữ liệu mô phỏng theo đúng tọa độ phiếu: `7,5` (dấu phẩy sau chữ số 1), `75,2` (sau chữ số 2), `-7,5`, số nguyên không có dấu phẩy, câu chỉ có 1 chữ số, câu đủ 4 chữ số, tô đồng thời hai vị trí dấu phẩy và bỏ trống cột số ở giữa. Các trường hợp hợp lệ được ghép đúng; hai vị trí dấu phẩy cùng tô và lỗi bỏ trống giữa dãy được đưa vào rà soát.

Các ngưỡng đã được kiểm tra thêm với dấu phẩy/dấu âm tô nhạt hơn chữ số. Kiểm thử mô phỏng không thay thế thử nghiệm ảnh chụp thực tế từ điện thoại và bút chì của học sinh.
