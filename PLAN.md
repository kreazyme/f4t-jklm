# Kế hoạch game nối lượt với từ tiếng Anh

## Phạm vi và nguồn tham khảo

Game riêng cho nhóm bạn, dùng cơ chế tìm từ chứa cụm chữ dưới áp lực thời gian. Dùng tên, giao diện, đồ họa, âm thanh và dữ liệu riêng.

- [FAQ chính thức JKLM](https://jklm.fun/faq/) xác nhận BombParty hỗ trợ 2–16 người, có phòng riêng. Đồng hồ chung khởi tạo ngẫu nhiên 10–30 giây, tiếp tục giảm qua các lượt. Khi đáp án đúng, nếu thời gian còn lại thấp hơn mức tối thiểu (mặc định 5 giây) thì nâng lên mức đó. Sau khi nổ mới bốc lại thời gian. Dùng đủ các chữ hiển thị để được thêm mạng. Chủ phòng chỉnh được giới hạn mạng. Từ điển gốc được giữ riêng.
- [GameLepak](https://gamelepak.com/games/jklm-bombparty/) mô tả cụm 2–3 chữ liên tiếp ở bất kỳ vị trí nào, tránh lặp từ, người cầm bom mất mạng khi hết giờ, người cuối cùng còn mạng thắng. Đây là nguồn cộng đồng. Chưa xác minh được thuật toán chọn đề, bộ chữ thưởng mặc định hoặc phạm vi chống lặp từ từ FAQ.

## Thiết kế đề xuất cho MVP

React + Vite + TypeScript. Tách logic thuần TypeScript khỏi React để dùng lại trên Node.js. Chơi chung thiết bị trước. Khi chơi qua mạng, mỗi phòng có một tiến trình xử lý tuần tự các sự kiện qua WebSocket. Server giữ đáp án, thời hạn, thứ tự và kết quả. Client chỉ vẽ trạng thái và gửi thao tác.

- Lobby → playing → finished. Khóa cấu hình và phiên bản từ điển khi bắt đầu. Người vào muộn xem đến ván sau. Xáo thứ tự một lần. Mỗi người 3 mạng, tối đa 5.
- Biến thể riêng dùng 45 giây mỗi người cho cả ván. Đồng hồ chỉ chạy khi đến lượt. Trả lời đúng được cộng 2 giây, tối đa 45. Hết giờ mất 1 mạng, nếu còn mạng thì nạp 15 giây cho lượt sau. Chuyển lượt và đổi đề sau khi đúng hoặc hết giờ. Bỏ qua người bị loại. Một người còn mạng thì kết thúc.
- Chuẩn hóa trim, kiểm tra /^[A-Za-z]{1,32}$/, chuyển lowercase. Phải chứa cụm hiện tại theo đúng thứ tự liên tiếp. Ví dụ ART nhận party, từ chối train. Chấp nhận dạng chia chỉ khi có trong danh sách. Không tự bỏ dấu câu. Mỗi từ chỉ dùng một lần trên toàn phòng mỗi ván. Sai được gõ lại, đồng hồ vẫn chạy.
- Thưởng riêng bằng cách tích lũy 5 chữ cái đầu khác nhau từ các đáp án đúng của từng người. Đủ 5 thì thêm 1 mạng nếu chưa chạm trần và xóa tiến độ. Hiển thị rõ cho người chơi.
- submit(matchId, turnId, word) lấy người chơi từ phiên kết nối. Kiểm tra ván, lượt, người đang chơi và thời điểm nhận trước khi chấm. Nếu now >= deadline thì xử lý hết giờ đúng một lần. Mỗi chuyển lượt tăng turnId, bỏ qua timer cũ và gói lặp. Mất kết nối vẫn chạy giờ, kết nối lại nhận snapshot. Đặt giới hạn tần suất và độ dài gói.
- Ghi nhận lý do từ chối riêng cho sai định dạng, thiếu cụm, trùng, ngoài từ điển và lượt cũ. Không gửi danh sách gợi ý trong ván.

## Dữ liệu và độ khó

Chọn [Letterpress en.txt bản cố định](https://github.com/lorenbrichter/Words/blob/f4976d6a6d34beb431dec8d4b443a138f4dc8bee/Words/en.txt). [README](https://github.com/lorenbrichter/Words) mô tả chính tả Mỹ, Anh và Úc, có thể còn viết tắt. Repo lưu trữ từ 2019. Giữ bản sao [LICENSE](https://github.com/lorenbrichter/Words/blob/master/LICENSE), commit, SHA-256, quy tắc lọc và danh sách sửa đổi khi phát hành. [CC0](https://creativecommons.org/publicdomain/zero/1.0/) cho phép sửa và phân phối thương mại trong phạm vi quyền được từ bỏ, không bảo đảm quyền bên thứ ba. Phương án dự phòng [ENABLE1](https://github.com/brokensandals/wordlists/blob/master/README.md) được nguồn tổng hợp ghi public domain, 172.823 dòng trong [bản mirror](https://github.com/dolph/dictionary/blob/master/enable1.txt).

Chạy node measure.mjs với Node 20+ để tải bản cố định, kiểm checksum và tái đo. Có thể truyền đường dẫn en.txt làm đối số. Kết quả trước khi duyệt từ nhạy cảm và bổ sung từ mới là 274.802 từ duy nhất, 2.812.285 byte văn bản, 579.721 byte Brotli.

Tạo bảng đếm ở bước build sau mọi thay đổi từ điển. Với mỗi từ, lấy tập con chuỗi liên tiếp độ dài 2 và 3, mỗi cụm chỉ cộng một lần mỗi từ. Đây là cụm ký tự, không cần tách âm tiết. Khi dùng một từ, giảm bộ đếm mọi cụm của từ đó đúng một lần trong ván.

| Độ khó đề xuất theo số từ còn lại | Cụm 2 chữ lúc đầu | Cụm 3 chữ lúc đầu |
|---|---:|---:|
| Dễ, từ 200 |402|1974|
| Vừa, 50–199 |87|1566|
| Khó, 10–49 |66|2077|

Bốc đều trong nhóm đã chọn, tránh 5 đề gần nhất. Hết lựa chọn thì bỏ giới hạn lặp đề, sau đó mở rộng sang nhóm dễ hơn hoặc bất kỳ cụm còn đáp án. Không còn đề thì kết thúc hòa. ING có 25.140 đáp án, XYZ chỉ 2 nên loại XYZ khỏi vòng chọn thông thường. Số lượng từ chỉ là chỉ báo ban đầu. Chạy thử với người chơi và điều chỉnh theo tỷ lệ bỏ lượt cùng thời gian trả lời.

## Tra cứu và biểu diễn dữ liệu

- Offline tải văn bản nén Brotli qua HTTP Content-Encoding br, giải nén bằng trình duyệt, tạo Set<string> trong Web Worker. Tra chính xác bằng has. Đo RAM trên điện thoại vì Set tốn nhiều bộ nhớ hơn file nén. Nếu cần giảm RAM, dùng mảng byte đã sắp xếp kèm Uint32Array offset và tìm nhị phân.
- Online ưu tiên Set dùng chung trên server, mỗi phòng có usedWords riêng. Nếu cần giữ kín danh sách thì chỉ gửi đề cho client. Khóa giải mã nhúng trong frontend không giữ được bí mật. Bloom filter cũng cho phép thử từng từ ứng viên.
- [Bloom filter](https://redis.io/docs/latest/stack/bloom/) chỉ kiểm tra thành viên, không tìm các từ chứa cụm. Chỉ cân nhắc khi cần lọc âm trước một truy vấn tốn chi phí. Nếu có bit 0 thì loại, nếu mọi bit đều 1 thì phải tra chính xác. Client lệch phiên bản phải bỏ qua bộ lọc và hỏi server. Không dùng cho usedWords.

Với n từ và xác suất dương tính giả p, chọn m = 8 ceil(-n ln(p) / (8 ln²(2))) bit và k = round(m ln(2) / n). Script đo dùng SHAKE256 trên UTF-8, đọc k số uint32 little-endian, lấy modulo m, đặt bit thấp trước trong từng byte. Khi lưu file kèm metadata phiên bản, checksum dữ liệu chuẩn hóa, m, k, thuật toán và thứ tự byte. Đây là cách mã hóa thành bitset, không cung cấp tính bí mật. Script dùng Node crypto, cần thư viện SHAKE256 tương thích nếu đọc trên web.

| p mục tiêu | k | Byte bitset | Nhận nhầm trên 1 triệu chuỗi ngoài tập |
|---|---:|---:|---:|
| 0,001 |10|493874|1048|
| 0,0001 |13|658499|85|
| 0,000001 |20|987748|1|

Không có âm tính giả khi thử toàn bộ từ đã thêm. Mẫu âm tổng hợp có tiền tố zzq, không đại diện phân bố lỗi gõ thực tế. So sánh dung lượng tải, chưa đo độ trễ hay RAM trình duyệt.

## Các mốc kiểm thử

1. Build từ điển, kiểm tra checksum, tính nhất quán chuẩn hóa, cụm lặp trong banana, từ có dấu nối và từ bị loại.
2. Viết engine với đồng hồ giả và nguồn ngẫu nhiên có seed. Test đúng sát hạn, đúng tại hạn, trùng khác hoa thường, thưởng khi đầy mạng, loại người cuối trước khi xác định thắng.
3. Làm màn hình chơi chung thiết bị, thử bàn phím điện thoại, đo thời gian tải và RAM.
4. Thêm phòng WebSocket, thử hai tab gửi cùng lúc, timer trễ, gửi lại gói sau reconnect và client dùng từ điển cũ.
