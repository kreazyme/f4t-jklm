# WordFuse

React, TypeScript, Vite. Chạy Node 20.19+ với npm ci rồi npm run dev. Bản tĩnh dùng npm run build và phục vụ dist/ qua npm run preview ở http://localhost:8080/. Nếu cổng đã bận hãy dùng URL Vite in ra.

Mở trực tiếp để chơi 2–4 người chung máy. Nhấn biểu tượng thanh trượt trước khi nhập từ đầu tiên để chọn số người và thời gian. Trong Free4Talk chỉ host được đổi thời gian, số người lấy từ danh sách mở app. Trong phòng Free4Talk thêm ?app-store-dev=true vào URL, mở App Store → Add New App → http://localhost:8080/. Để thử trên hai máy cần host bản tĩnh tại URL GitHub Pages cùng truy cập được. Nếu Chrome chặn localhost, kiểm tra quyền Local Network Access cho Free4Talk hoặc dùng bản HTTPS. Chưa phát hành.

[Quy định](https://github.com/daoquangphuong/app-store/blob/main/Before-You-Start.md) · [Giao thức](https://github.com/daoquangphuong/app-store/blob/main/Integration-Guide.md)

## Luật đang chạy

PLAN.md là bản khảo sát ban đầu. Trong bản này 2–16 người, 3 mạng, mở đầu AR không tính giờ, sau đó 10, 15, 20 hoặc 30 giây mỗi lượt (mặc định 15). Nhập từ tiếng Anh tối đa 32 chữ chứa cụm liên tiếp. Không lặp từ. Tích 5 chữ đầu khác nhau được thêm 1 mạng, tối đa 5. Hòa ở lượt 300 để giới hạn kích thước snapshot. Người mở muộn xem đến ván sau. Thoát khi đang chơi bị loại. Host có thể bắt đầu lại sau khi kết thúc.

## Dữ liệu và kết nối

node dictionary.mjs tạo lại public/words.txt từ [Letterpress Words](https://github.com/lorenbrichter/Words) CC0 và bộ lọc tự động. Cần rà soát nội dung trước khi gửi duyệt. Dùng Set trên trình duyệt. Không cần API, tài khoản hoặc storage. Host quyết định kết quả và thời gian qua TCP của Free4Talk. Thiết kế dựa trên sự tin cậy giữa người chơi. Mất toàn bộ iframe đồng nghĩa mất ván.

## Kiểm thử

npm test chạy kiểm thử luật và parent mô phỏng. Khi preview đang chạy trên cổng 8080, node test/browser.mjs kiểm tra Chrome local. Sau npm run build, chạy node test/room-browser.mjs để thử bốn iframe trong Chrome bằng parent HTTPS giả lập. Bài này dùng bản dist cục bộ, không gửi dữ liệu đến Free4Talk. Trước phát hành, thử hai người thật, thu nhỏ, mở lại, đối chiếu timer và thoát host giữa ván với ít nhất ba người.
