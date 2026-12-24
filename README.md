# OMR Studio TVL – Ứng dụng chấm phiếu trắc nghiệm THPT

**Phát triển bởi tác giả TVL**

OMR Studio TVL là ứng dụng web chạy tại trình duyệt, dành cho việc tạo bài thi, nhập đáp án, quét phiếu OMR theo mẫu in của ứng dụng, chấm điểm và xuất báo cáo. Ảnh được xử lý ngay trên thiết bị; ứng dụng không gửi ảnh bài làm lên máy chủ.

## 1. Chạy ứng dụng

### Windows

1. Giải nén gói ứng dụng vào một thư mục.
2. Cài Python 3 nếu máy chưa có.
3. Nhấp đúp `run_local.bat`.
4. Mở trình duyệt tại `http://localhost:8000`.

### macOS / Linux

Mở Terminal trong thư mục ứng dụng và chạy:

```bash
chmod +x run_local.sh
./run_local.sh
```

Sau đó truy cập `http://localhost:8000`.

Có thể chạy thủ công bằng lệnh `python3 -m http.server 8000` trong thư mục chứa `index.html`.

> Không mở trực tiếp bằng `file://`. Quyền camera trên trình duyệt chỉ hoạt động trong ngữ cảnh an toàn như `localhost` hoặc trang web HTTPS. Trên iPhone/iPad, hãy dùng Safari; trên Android, ưu tiên Chrome và cấp quyền Camera.

## 2. Quy trình sử dụng đề xuất

1. Vào **Bài thi & đáp án**, tạo bài thi, chọn môn/lớp, số câu mỗi phần và thang điểm.
2. Nhập đáp án thủ công, hoặc tải file CSV/XLSX có cấu trúc như file `Mau_dap_an_OMR.csv`. Mỗi dòng là một mã đề.
3. Bấm **In phiếu OMR** để tạo đúng mẫu phiếu mà bộ nhận dạng sử dụng. In giấy A4 ở tỷ lệ **100% / Actual size**, không chọn “Fit to page”, không co giãn và không cắt bốn dấu vuông đen ở góc.
4. Vào **Quét bài** để dùng camera sau hoặc tải lên một/nhiều ảnh JPG/PNG.
5. Đặt phiếu trên nền phẳng, đủ sáng, không che bốn dấu vuông. Với camera, bốn ô định vị trên màn hình chuyển xanh khi nhận đủ dấu; ứng dụng tự chụp sau ba khung hình ổn định.
6. Kiểm tra các câu/cột bị đánh dấu cam. Chọn đáp án cuối cùng, nhập lại SBD hoặc mã đề nếu máy đọc chưa rõ, rồi xác nhận.
7. Vào **Kết quả** để xem ảnh gốc/ảnh đã chấm, chấm lại từ ảnh gốc hoặc xuất bảng điểm.

## 3. Mẫu phiếu và giới hạn cấu hình

Mẫu OMR tích hợp trong ứng dụng hiện hỗ trợ:

- Phần I: tối đa **40 câu**, mỗi câu tô một trong bốn phương án A/B/C/D.
- Phần II: tối đa **10 câu**, mỗi câu có bốn ý a/b/c/d, mỗi ý tô Đúng hoặc Sai.
- Phần III: tối đa **6 câu**; mỗi câu có tối đa **5 vị trí ký tự**, hỗ trợ chữ số 0–9, dấu âm và dấu phẩy thập phân.
- Số báo danh: **8 chữ số**; mã đề: **4 chữ số**.

Mẫu phiếu được bố trí theo A4 dọc. Chỉ nên dùng phiếu in từ chính ứng dụng; phiếu tự thiết kế hoặc mẫu của hệ thống khác không có cùng tọa độ nhận dạng.

## 4. Nhận dạng ảnh và xử lý vết tẩy

- Nhận diện bốn dấu vuông đen bằng phân tích thành phần liên thông trên ảnh xám.
- Tính phép biến đổi phối cảnh (homography) và làm phẳng ảnh về kích thước chuẩn 1260 × 1782 pixel.
- Đọc ô tô bằng mật độ điểm ảnh tối, kết hợp so sánh ô đậm nhất với ô đậm thứ hai.
- Ô tô mờ, hai ô có độ đậm gần nhau, nhiều đáp án hoặc cột SBD/mã đề chưa rõ sẽ được đưa vào bước xác nhận thủ công.

Các ngưỡng nhận dạng là ngưỡng khởi tạo cho mẫu phiếu này. Bút chì, bút mực, máy in, giấy, ánh sáng, camera và cách tẩy có thể làm thay đổi độ đậm pixel. Trước khi sử dụng chấm chính thức, giáo viên cần thử nghiệm với nhiều phiếu thật, đối chiếu thủ công và điều chỉnh quy trình thu ảnh cho phù hợp.

## 5. Lưu trữ và dữ liệu

- Cấu hình bài thi/đáp án lưu trong `localStorage`.
- Ảnh gốc, ảnh căn chỉnh và ảnh đã chấm lưu trong IndexedDB của trình duyệt.
- Dữ liệu chỉ nằm trên trình duyệt và thiết bị đang sử dụng; không tự đồng bộ giữa các máy hoặc tài khoản.
- Không xóa dữ liệu trang web/cache của trình duyệt khi còn cần hồ sơ bài làm. Nên xuất Excel định kỳ và sao lưu thiết bị.

Nếu trình duyệt chặn IndexedDB hoặc hết dung lượng, ứng dụng vẫn có thể hoạt động trong phiên hiện tại nhưng dữ liệu có thể không tồn tại sau khi đóng trang; hãy xuất bảng điểm trước khi rời trang.

## 6. Excel và CSV

Ứng dụng tích hợp SheetJS qua CDN để đọc/ghi `.xlsx`. Khi trình duyệt không tải được thư viện này (ví dụ đang ngoại tuyến), ứng dụng tự chuyển sang nhập/xuất `.csv`. Nhận dạng ảnh, căn chỉnh, chấm điểm và lưu dữ liệu không phụ thuộc máy chủ xử lý ảnh.

File CSV cần có dòng tiêu đề `MaDe`, các cột `I1 ... In`, `II1a ... II1d`, `II2a ...`, và `III1 ... IIIn`. Cột Phần II nhận `Đ`/`S` hoặc `Đúng`/`Sai`. Đáp án Phần III dùng dấu phẩy cho phần thập phân, ví dụ `-1,25`.

## 7. Lưu ý quan trọng trước khi áp dụng chính thức

Đây là bản MVP/prototype phía trình duyệt, không phải hệ thống khảo thí đã được kiểm định độc lập. Kết quả tự động không nên được coi là tuyệt đối chính xác. Cần thí điểm bằng bộ phiếu in thực tế, kiểm tra các trường hợp tẩy xóa, tô nhạt, lệch trang, bóng đổ và đối chiếu điểm trước khi dùng cho kỳ kiểm tra chính thức. Giáo viên chịu trách nhiệm kiểm tra các cảnh báo và xác nhận kết quả cuối cùng.

---

© OMR Studio TVL · Phát triển bởi tác giả TVL
