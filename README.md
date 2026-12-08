# KM PDF Comparison — So sánh bản vẽ PDF

**KM PDF Comparison** — phần mềm miễn phí của **Karma** giúp kiểm tra, đối chiếu hai phiên bản bản vẽ PDF.

Ứng dụng Windows chạy độc lập (file `.exe` portable, không cần cài đặt) để mở và so sánh các phiên bản bản vẽ PDF.

## Tạo file .exe (làm một lần trên máy Windows)

1. Cài **Node.js bản LTS** từ https://nodejs.org (nếu chưa có).
2. Nhấp đúp **`build.bat`** (hoặc mở terminal tại thư mục này và chạy `npm install` rồi `npm run dist`).
3. Chờ vài phút. File thành phẩm: **`dist\KM-PDF-Comparison-Portable.exe`** — copy đi đâu cũng chạy được.

Muốn chạy thử không đóng gói: nhấp đúp `run-dev.bat`.

Có thể mở nhanh bằng dòng lệnh hoặc "Open with": `KM-PDF-Comparison-Portable.exe cu.pdf moi.pdf`.

## Chức năng

| Nhóm | Chi tiết |
|---|---|
| Chế độ xem | **Chồng hình** (đỏ = chỉ có ở bản cũ, xanh = chỉ có ở bản mới, hai màu chồng = đen), **Khác biệt** (nền xám nhạt, chỉ tô phần thay đổi), **Song song** (zoom/di chuyển đồng bộ), **Kéo thanh** (trượt so sánh), **Nhấp nháy** (A/B luân phiên) |
| Tự căn chỉnh | Tự dò độ lệch giữa hai bản (kể cả lệch vài chục pixel), chỉnh tay bằng nút mũi tên, xoay, tỉ lệ; tự co B vừa khổ A khi khác khổ giấy |
| Danh sách thay đổi | Gom vùng thay đổi, phân loại Thêm / Xoá / Đổi, kích thước theo mm, nhấn để nhảy tới, tích "đã duyệt", phím `N` / `P` |
| Nhiều trang | Chuyển trang đồng bộ hoặc độc lập; tab **Các trang** quét cả bộ bản vẽ và cho điểm % giống nhau từng sheet |
| Tinh chỉnh | Mẫu **CAD / In khác máy / Bản scan**, độ nhạy, dung sai lệch nét, lọc nhiễu, gom vùng, bỏ qua lề, DPI 72–200, đổi màu (có bộ màu thân thiện mù màu) |
| Xuất | **Báo cáo PDF vector**: nhúng thẳng trang PDF gốc nên phóng to bao nhiêu cũng nét, chữ trong bản vẽ vẫn chọn/tìm được; gồm tổng quan, chồng hình toàn trang, và từng vùng với 3 ô (cũ vector · mới vector · chồng hình). **PDF bản vẽ B có khung đánh dấu**: đúng khổ giấy gốc, khung + số vector đè lên bản vẽ (kiểu markup của Bluebeam). **PNG** chồng hình, **CSV** danh sách thay đổi |
| Zoom nét | Khi phóng to, chương trình tự dựng lại riêng vùng đang xem ở độ phân giải màn hình (nét vector sắc cạnh, không bị mờ) và tinh chỉnh căn chỉnh dưới 1 px |
| Khác | Kéo thả file, hỗ trợ PDF có mật khẩu, giao diện tối tiếng Việt, phím tắt (nhấn `F1`) |

## Cách phát hiện khác biệt

Hai trang được dựng thành ảnh cùng kích thước → tự căn chỉnh theo kim tự tháp (thô → mịn) → mỗi nét ở bản này được kiểm tra xem bản kia có nét nào trong **dung sai** không. Nhờ vậy nét chỉ lệch nhẹ do in/scan không bị báo sai, còn nét thật sự thêm hoặc mất thì được tô màu. Các điểm khác biệt gần nhau được gom thành một vùng.

## Mẹo

- Bản vẽ CAD xuất PDF vector: dùng mẫu **Bản vẽ CAD**, 100 DPI. Khổ A0/A1 nên để 72–100 DPI.
- Bản scan nhiều nhiễu: chọn mẫu **Bản scan**, hoặc tăng "Dung sai lệch nét" và "Bỏ qua nhiễu nhỏ".
- Thấy khung báo sai ở viền bản vẽ: tăng "Bỏ qua lề trang".
- Khác biệt quá nhỏ không được phát hiện: tăng "Độ nhạy" hoặc giảm "Bỏ qua nhiễu nhỏ".

## Cấu trúc mã nguồn

```
main.js, preload.js     Vỏ Electron (cửa sổ, nạp file PDF từ dòng lệnh)
src/engine.js           Thuật toán: căn chỉnh, so sánh, gom vùng (chạy cả trong Node để test)
src/worker.js           Chạy engine trong Web Worker để giao diện không bị đơ
src/app.js              Giao diện, khung nhìn, xuất báo cáo
src/index.html, style.css
scripts/copy-vendor.js  Chép pdf.js và jsPDF vào src/vendor (tự chạy khi build)
test/engine.test.js     Kiểm thử thuật toán: npm test
```
