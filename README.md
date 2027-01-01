# JKLM

Game tìm từ tiếng Anh theo lượt, viết bằng React, TypeScript và Vite. Chơi chung máy với 2–4 người hoặc chơi trong phòng Free4Talk với 2–16 người.

**Đã tích hợp Free4Talk External Apps ở phía trình duyệt.** Free4Talk cung cấp thông tin phiên và chuyển tin giữa các iframe. Trình duyệt của host giữ trạng thái chính, chấm từ và xử lý hết giờ. Dự án không có backend chấm điểm riêng. Đã kiểm thử với parent giả lập trong Chrome, chưa xác nhận trong phòng thật.

## Chạy thử

Dùng Node.js 20.19+ và npm.

```sh
npm ci
npm run dev
```

Mở [localhost:8080](http://localhost:8080/) để chơi chung máy. Nếu cổng bận, dùng URL Vite in ra. Để chạy bản tĩnh, dùng `npm run build` rồi `npm run preview`. Thư mục `dist/` chứa cả `index.html`, `icon.png` và từ điển.

Để thử trong Free4Talk, thêm tham số `app-store-dev=true` vào URL phòng, mở **App Store → Add New App** và nhập `http://localhost:8080/`. Nếu Chrome chặn truy cập cục bộ, kiểm tra quyền Local Network Access. Khi thử trên nhiều máy, dùng cùng một URL HTTPS của bản build, chẳng hạn GitHub Pages. Mỗi máy tự trỏ `localhost` về chính nó. Thêm app trong Developer Mode không đồng nghĩa với phát hành trên App Store.

Tài liệu Free4Talk gồm [quy định](https://github.com/daoquangphuong/app-store/blob/main/Before-You-Start.md), [giao thức](https://github.com/daoquangphuong/app-store/blob/main/Integration-Guide.md) và [hướng dẫn chạy thử](https://github.com/daoquangphuong/app-store/blob/main/ReadMe.md).

## Luật chơi

- Trong phòng chờ, chọn **Player** để chơi hoặc **Viewer** để xem. Khi chơi chung máy, chọn vai trò cho từng vị trí. Trong Free4Talk, mỗi người chỉ đổi được vai trò của mình. Host có thể là Viewer.
- Host nhấn **Start** khi có ít nhất 2 Player. Trong **Game settings**, host chọn 1–5 mạng mỗi người (mặc định 3) và độ khó ban đầu. Host đếm ngược 3–2–1 trước khi mở ô nhập và bắt đầu tính giờ lượt đầu. Mỗi lượt có 10, 15, 20 hoặc 30 giây, mặc định 15.
- Host chọn **Easy** (mặc định, mức 1), **Medium** (mức 3) hoặc **Hard** (mức 6). Expert chỉ xuất hiện khi ván chơi đạt mức 9 hoặc 10. Cứ sau `3 × số Player ban đầu` lượt, tăng một mức cho đến 10. Thời gian mỗi lượt giữ nguyên.
- Bấm biểu tượng mắt cạnh Word log để xem danh sách Viewer, gồm người chọn xem, người vào giữa ván và người đã bị loại còn trong phòng. Người vào muộn có thể chọn Player khi quay lại phòng chờ.
- Trên Free4Talk, Player có thể gõ trước khi chờ. Bản nháp riêng tư đến khi tới lượt, lúc đó ô nhập sáng vàng và cả phòng thấy chữ đang gõ mà không thấy đánh giá đúng/sai. Người nhập nhận thông báo lỗi riêng sau khi gửi. Chỉ người tới lượt mới gửi được đáp án. Viewer và người bị loại chỉ xem.
- Thanh âm lượng điều chỉnh hiệu ứng trên từng thiết bị. Bật lại loa sẽ khôi phục mức âm lượng trước khi tắt.
- Nhập một từ chứa cụm đề liền nhau, đúng thứ tự, ở bất kỳ vị trí nào. Ví dụ, `party` hợp lệ với `AR`. Có thể nhập chính cụm đề nếu nó là một từ trong bộ từ, như `in` với `IN`. Cụm khớp được tô sáng trong ô nhập và bản nháp công khai, kể cả khi từ chưa hợp lệ. Không lặp từ trong cùng ván.
- Sai được thử lại trong thời gian còn lại. Đúng thì chuyển lượt. Hết giờ mất một mạng. Host chọn ngẫu nhiên ngay từ lượt đầu. Mỗi đề chỉ dùng một lần trong ván, kể cả khi hết giờ hoặc đổi host.
- Người cuối cùng còn mạng thắng. Ván kết thúc hòa khi đạt 300 lượt. Khi Player còn mạng rời danh sách phòng, host tạm dừng đồng hồ và giữ chỗ 20 giây cho từng người. Quay lại với cùng ID trước hạn sẽ giữ mạng và thời gian còn lại. Hết hạn thì bị loại. ID mới chỉ được xem. Cần ít nhất một máy còn giữ trạng thái ván.

### Bộ đề tự sinh

Trước `npm run dev`, `npm test` và `npm run build`, [prompts.mjs](prompts.mjs) duyệt từ điển cục bộ và đếm số từ khác nhau chứa từng cụm 2 hoặc 3 chữ liên tiếp. Mỗi từ chỉ đóng góp một lần cho mỗi cụm. Có 2.945 đề đạt ngưỡng 120 từ. File `src/prompts.generated.ts` được sinh tự động, không cần API.

| Mức | Nhóm | Số từ chứa cụm | Số đề |
| --- | --- | ---: | ---: |
| 1 | Easy | ≥ 8.500 | 97 |
| 2 | Easy | 4.200–8.499 | 90 |
| 3 | Medium | 2.600–4.199 | 120 |
| 4 | Medium | 1.800–2.599 | 138 |
| 5 | Medium | 1.200–1.799 | 200 |
| 6 | Hard | 800–1.199 | 286 |
| 7 | Hard | 550–799 | 325 |
| 8 | Hard | 360–549 | 451 |
| 9 | Expert | 220–359 | 559 |
| 10 | Expert | 120–219 | 679 |

Trong mỗi mức, mỗi đáp án dài tối đa 6 chữ cộng 1 điểm cho cụm. Mỗi đáp án thuộc danh sách từ quen thuộc tự chọn trong script cộng thêm 20 điểm. Host bốc ngẫu nhiên hai lần từ các đề chưa dùng của mức hiện tại rồi lấy đề xếp cao hơn. Đây là cách ưu tiên từ dễ nghĩ ra, chưa đo tần suất hội thoại. Mức khởi đầu được giữ khi quay lại phòng chờ.

Khi ván kết thúc, bảng xếp hạng chỉ gồm Player, kèm số từ đúng và số mạng. Người còn mạng đứng trước, người bị loại muộn hơn xếp trên người bị loại sớm hơn. Nếu hòa các tiêu chí này, ưu tiên số từ đúng, rồi đến thứ tự ban đầu. Pháo hoa chỉ hiện khi có người thắng và thiết bị cho phép chuyển động. Host nhấn **Back to lobby** để mọi người chọn lại vai trò trước ván tiếp theo.

## OWNER, GUEST và host

| Vai trò | Trách nhiệm |
| --- | --- |
| `OWNER` | Người mở phiên app theo Free4Talk. Được ưu tiên khởi tạo ván khi chưa có host. |
| `GUEST` | Người tham gia phiên. Gửi đáp án khi đến lượt, nhận trạng thái từ host. Có thể được bầu làm host. |
| Host của JKLM | Một iframe điều phối ván. Chỉ host được chỉnh thời gian, số mạng và độ khó trước ván và chơi lại sau khi kết thúc. Host quyết định đề, lượt, mạng và kết quả. |

Free4Talk không tự chuyển vai trò `OWNER` khi người đó rời đi. JKLM bầu host riêng, vì vậy một `GUEST` có thể điều phối ván. Thứ tự chơi lấy theo danh sách Player, tối đa 16 vị trí. Người đầu tiên theo danh sách đi trước.

## Dữ liệu đi từ máy này sang máy khác như thế nào?

[session.mjs](src/session.mjs) xử lý `window.postMessage` giữa iframe và trang cha. [room.ts](src/room.ts) xử lý giao thức game. Mở trực tiếp ngoài iframe sẽ dùng chế độ chung máy, không gửi tin lên Free4Talk.

1. Iframe đăng ký listener rồi gửi `READY` một lần đến `https://www.free4talk.com`. Parent trả lần lượt `ME`, `PARTICIPANT_LIST`, `DISPLAY_MODE` và `READY`. Sau đó game mới tìm host.
2. ID chỉ có phạm vi phòng. Danh sách chỉ gồm người đang mở app. Tên hiển thị qua iframe hồ sơ của Free4Talk. Khi thu nhỏ, game tắt âm thanh và tiếp tục đồng bộ.
3. Mọi gói game đi qua `MESSAGE` với TCP. Khi gửi cho nhiều người, trường `to` nối các ID bằng `|` và loại người gửi. Host xử lý thao tác của chính mình trực tiếp qua cùng hàm `apply` như guest.

Mỗi gói mang `version` được tạo khi build từ logic phòng, luật chơi, bộ đề và từ điển. Khi phiên bản host không khớp, client dừng nhận trạng thái và hiện **Version mismatch** cùng nút **Reload**. Khi host phát hiện người dùng bản cũ trong phòng chờ, mọi người cần mở lại cùng bản. Client cũ chưa hỗ trợ kiểm tra phiên bản có thể phải đóng rồi mở lại app thủ công.

Ví dụ, guest B gửi từ cho host A. Các ID và nonce dưới đây chỉ để minh họa.

```json
{
  "cmd": "MESSAGE", "protocol": "TCP", "to": "A",
  "data": { "version": "0123456789abcdef", "t": "ACT", "term": 0, "round": 1, "turn": 1, "nonce": "demo-1", "action": "paint" }
}
```

Iframe A nhận gói từ parent và lấy ID người gửi từ `from` bên ngoài `data`.

```json
{
  "cmd": "MESSAGE", "from": "B",
  "data": { "version": "0123456789abcdef", "t": "ACT", "term": 0, "round": 1, "turn": 1, "nonce": "demo-1", "action": "paint" }
}
```

| Gói trong `data.t` | Hướng gửi | Mục đích |
| --- | --- | --- |
| `WHO` | Iframe → phòng hoặc host | Tìm host hoặc xin lại trạng thái. Host trả riêng `STATE`. |
| `ACT` | Guest → host | Đề nghị chấm một từ. Trong phòng chờ, người tham gia gửi `!player` hoặc `!viewer`, chỉ host được dùng `!start`. Lệnh `!reset` chỉ được xử lý từ host khi đã kết thúc. |
| `STATE` | Host → một người hoặc cả phòng | Gửi `term, rev, round, s, ms, away`. Mỗi mục trong `away` chứa vị trí và thời gian giữ chỗ còn lại bằng mili giây. Khi tạm dừng, `ms` giữ nguyên. `s` chứa cấu hình, trạng thái ván, danh sách và mạng, số lượt, vị trí hiện tại, đề, các đề đã dùng (`drawn`), lịch sử từ đúng và cờ hết giờ. |
| `DRAFT` | Player đến lượt → phòng | Tối đa một bản cập nhật mỗi 100 ms. Máy nhận kiểm tra người gửi, `term, round, turn, seq`. Chỉ chia sẻ tối đa 32 chữ cái tiếng Anh. Bản nháp chỉ phục vụ hiển thị, không ghi vào lịch sử hay thay đổi lượt. |
| `PING` | Host → phòng | Gửi `term, rev, ms` sau khoảng 2,5 giây không phát cập nhật. Nếu thiếu phiên bản, guest xin lại `STATE`. |
| `CAND` | Các iframe còn giữ trạng thái → phòng | Trao đổi `term, rev` khi cần bầu host mới. |

`term` tăng khi đổi host, `round` tăng khi bắt đầu ván và khi trở về phòng chờ, `turn` đếm lượt trong ván và `rev` tăng khi host công bố trạng thái mới. `ms` là thời gian còn lại. Mỗi máy dùng `performance.now()` để đếm ngược tại chỗ, không gửi từng khung hình hay tiếng tích tắc. Độ trễ mạng có thể làm đồng hồ guest lệch nhẹ.

### Khởi tạo và chuyển host

- Khi mở hoặc mở lại, iframe gửi `WHO` và chờ đồng bộ. Nếu chưa có phản hồi, `OWNER` có thể khởi tạo sau khoảng 1,5 giây. Nếu không có `OWNER`, ID nhỏ nhất theo thứ tự chuỗi khởi tạo sau khoảng 2,5 giây.
- Khi host biến mất khỏi danh sách, các máy giữ trạng thái trao đổi `CAND` trong khoảng 650 ms. Ưu tiên `rev` cao nhất, nếu bằng nhau chọn ID nhỏ nhất. Host mới tăng `term`, cập nhật danh sách và phát `STATE` từ bản lưu trong bộ nhớ.
- Nếu host vẫn trong danh sách nhưng im lặng, guest hỏi lại sau khoảng 6,5 giây và tự mở bầu chọn sau khoảng 11 giây nếu vẫn mất liên lạc. Nếu mọi iframe đều đóng, không còn bản lưu để khôi phục.

## Bên nào kiểm tra dữ liệu?

Free4Talk cung cấp kênh chuyển tin. Giao thức công khai không mô tả việc máy chủ Free4Talk chấm đáp án JKLM. Các bước dưới đây chạy trong trình duyệt.

| Nơi kiểm tra | Điều kiện |
| --- | --- |
| Adapter nhận tin | Chỉ nhận từ `window.parent` đúng origin Free4Talk. Với `MESSAGE`, kiểm tra phiên đã sẵn sàng, `from` là thành viên khác và `data` là object. |
| `receive` trên mỗi máy | Giới hạn 12 gói mỗi người gửi trong cửa sổ 1 giây, đếm riêng `DRAFT`. Gói `STATE` từ host áp dụng ngưỡng 60. Bỏ gói nếu `JSON.stringify(data).length` vượt 24.000 đơn vị UTF-16. Đây là giới hạn của game, không phải giới hạn byte của Free4Talk. |
| Giao diện người chơi | Kiểm tra từ trước khi gửi. Nếu sai, xóa ô nhập và hiện lý do. Không gửi từng phím gõ. |
| `apply` tại host | Kiểm tra thành viên, `term`, `round`, `turn`, nonce chưa dùng cho thao tác được nhận, trạng thái ván, người đến lượt và thời gian còn lại lúc xử lý. Host tự chấm lại từ. Nếu đã hết giờ thì xử lý mất mạng. |
| `advance` tại host | Cập nhật mạng, lịch sử và lượt. Host tự tính kết quả rồi phát `STATE`. Guest không gửi điểm hoặc số mạng tự khai. |
| Máy nhận `STATE` | Kiểm tra cấu trúc, phạm vi giá trị, từ trong lịch sử, người gửi theo quy tắc chọn host và thứ tự phiên bản. Bỏ qua bản cũ, không phát lại từng lượt để chứng minh kết quả. |

**Giới hạn tin cậy:** Người điều khiển trình duyệt host có thể sửa logic hoặc trạng thái. Kiểm tra gói giúp loại dữ liệu sai dạng, sai lượt và thao tác lặp. Game chưa có máy chủ độc lập xác thực kết quả hay chống gian lận từ host.

## Từ điển và thuật toán tìm kiếm

[public/words.txt](public/words.txt) chứa nguyên bản **274.926 từ** của [Letterpress Words tại commit cố định](https://github.com/lorenbrichter/Words/blob/f4976d6a6d34beb431dec8d4b443a138f4dc8bee/Words/en.txt). [dictionary.mjs](dictionary.mjs) kiểm tra SHA-256 trước khi ghi nguyên tệp. Game chấp nhận cả từ nhạy cảm nếu đáp ứng luật chơi. Xem [giấy phép CC0](public/CC0.txt).

Chạy `node dictionary.mjs` khi muốn tạo lại tệp. Bản build dùng tệp có sẵn. Mỗi iframe tải `./words.txt` một lần khi khởi động và tạo `Set<string>` trong bộ nhớ. Nên dùng cùng bản build cho cả phòng vì các máy đều kiểm tra từ trong lịch sử. Từ điển công khai và không được gửi qua gói game.

Hàm `check` trong [game.ts](src/game.ts) chạy theo thứ tự sau.

1. `trim().toLowerCase()` rồi kiểm tra định dạng. Loại chuỗi rỗng, dấu cách bên trong, dấu câu và từ dài hơn 32 ký tự.
2. `word.includes(prompt.toLowerCase())` kiểm tra cụm liền nhau trong đáp án. Với đề dài hai hoặc ba chữ, chi phí tuyến tính theo độ dài đáp án.
3. `words.has(word)` kiểm tra chính xác toàn bộ từ. Tra cứu bảng băm thường có chi phí trung bình O(1) theo số mục từ, ngoài chi phí xử lý chuỗi.
4. `s.log.some(...)` kiểm tra trùng trên toàn phòng, tối đa 300 lượt. Không quét toàn bộ từ điển mỗi lần gửi.

[measure.mjs](measure.mjs) chỉ dùng để thử nghiệm Bloom filter và n-gram với bộ lọc khác. Game dùng `Set` để tránh chấp nhận nhầm từ do dương tính giả. [PLAN.md](PLAN.md) là khảo sát ban đầu.

## Kiểm thử

| Lệnh | Phạm vi |
| --- | --- |
| `npm test` | Luật chơi, gói lặp, sai lượt, trạng thái cũ, vào muộn, đổi host và thu nhỏ với parent mô phỏng. |
| `npm run build` | Kiểm tra TypeScript và tạo bản tĩnh. |
| `node test/browser.mjs` | Chrome local, cần preview ở cổng 8080. Kiểm tra giao diện, âm thanh, đồng hồ và hiệu ứng nổ. |
| `node test/results.mjs` | Chrome local với preview cổng 8080. Kiểm tra số người tối thiểu, Viewer, hết mạng, thứ hạng và quay lại phòng chờ. || `node test/room-browser.mjs` | Sau khi build, chạy bốn iframe Chrome với parent HTTPS giả lập và thử bố cục 16 vị trí. Không kết nối phòng thật. |

Trước phát hành, thử ít nhất ba người thật trên cùng bản HTTPS. Kiểm tra gửi từ, đối chiếu lượt và mạng, thu nhỏ, mở lại và cho host rời giữa ván để xác nhận hai người còn lại tiếp tục chơi.
