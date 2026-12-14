# Ví dụ cho người mới: từ ý tưởng đến app chạy được

Ví dụ này đi cùng bạn qua một dự án giả định, **Cafe Spot**: app tìm quán cà phê yên tĩnh để làm việc. Bạn không cần biết lập trình để đọc.

Các đoạn hội thoại bên dưới là minh hoạ; câu trả lời thật của Claude sẽ khác.

## Hiểu trong 1 phút

Bạn là **người quyết định**, Claude là **người làm**. Studio giữ cho hai bên đi đúng thứ tự.

```text
Ý tưởng → Kế hoạch → Đặc tả → Thiết kế → Viết code → Bạn thử app → Phát hành
              ✋          ✋         ✋                        ✋            ✋
```

Mỗi dấu ✋ là một **gate**: Claude dừng lại và chờ bạn duyệt. Claude không được tự duyệt.

| Từ | Nghĩa |
|---|---|
| Stage | Một bước công việc, ví dụ viết kế hoạch hay viết code |
| Gate | Điểm dừng để bạn duyệt. Có 5 gate: `scope`, `spec`, `design`, `accept`, `release` |
| Milestone (M1, M2…) | Một bản app chạy được. M1 có phần cốt lõi, các bản sau thêm dần |

## Bước 0. Chuẩn bị

Cài studio theo [README](../../README.md#install), rồi kiểm tra máy:

```bash
swstudio doctor
```

Mọi dòng có dấu ✗ cần được sửa trước khi đi tiếp.

## Bước 1. Tạo dự án

Mở Claude Desktop, vào tab **Code**, chọn thư mục chứa các dự án (ví dụ `~/Projects`), rồi nhắn:

> **Bạn:** Dùng `swstudio new` tạo dự án "Cafe Spot" với workflow `software`. Ý tưởng: app tìm quán cà phê yên tĩnh để làm việc, có wifi và ổ cắm.

Claude chạy lệnh giúp bạn; nếu được hỏi quyền chạy, bạn bấm cho phép. Dự án nằm trong thư mục mới `~/Projects/cafe-spot`.

Tiếp theo, **mở một phiên Claude mới trong thư mục `cafe-spot`** và nhắn:

> **Bạn:** Bắt đầu làm stage hiện tại của dự án.

Cần phiên mới vì các câu duyệt và quy tắc của studio chỉ có tác dụng khi Claude mở đúng thư mục dự án. Từ đây bạn chỉ cần trò chuyện trong phiên này, Claude tự chạy các lệnh `swstudio` còn lại.

<details>
<summary>Cách khác: dùng terminal</summary>

```bash
swstudio new --workflow software --name "Cafe Spot" --input idea="App tìm quán cà phê yên tĩnh để làm việc, có wifi và ổ cắm"
cd ~/Projects/cafe-spot
swstudio work
```

`swstudio work` mở Claude Desktop với tin nhắn soạn sẵn; bạn bấm gửi. Muốn dùng Claude Code ngay trong terminal thì chạy `swstudio work --terminal`.

</details>

## Bước 2. Chốt kế hoạch (gate `scope`)

Claude hỏi vài câu, tìm hiểu các app tương tự, rồi chia tính năng thành từng bản:

> **Claude:** Tôi đề xuất:
> - M1: bản đồ và danh sách quán yên tĩnh gần bạn
> - M2: lọc theo wifi, ổ cắm, giờ mở cửa; lưu quán
> - M3: đánh giá và ảnh
>
> Mời bạn duyệt gate `scope`.

Bạn muốn lọc wifi có ngay từ đầu, nên trả lại kèm lý do:

> **Bạn:** trả lại scope đưa lọc wifi lên M1

Claude sửa rồi hỏi lại. Lần này bạn đồng ý:

> **Bạn:** duyệt scope

**Bạn cần xem:** M1 có đúng phần quan trọng nhất không, và có tính năng nào bị thiếu không.

## Bước 3. Chốt đặc tả (gate `spec`)

Claude viết app phải làm được gì và sẽ dùng công nghệ nào. Ví dụ một yêu cầu: "Khi không có mạng, app hiện danh sách quán đã tải lần trước."

**Bạn cần xem:** các yêu cầu có đúng ý bạn không. Chỗ nào không hiểu thì cứ hỏi:

> **Bạn:** Giải thích phần backend cho người không biết kỹ thuật. Có tốn tiền hằng tháng không?

Hỏi không có nghĩa là duyệt. Khi ổn, bạn gõ `duyệt spec`.

## Bước 4. Chốt thiết kế (gate `design`)

Claude hỏi bạn muốn dùng công cụ thiết kế nào, rồi chuẩn bị các màn hình của M1.

> **Bạn:** Nút tìm kiếm to hơn, màu nền ấm hơn.

Claude sửa theo góp ý. Khi ưng, bạn gõ `duyệt design`.

**Bạn cần xem:** màn hình có dễ dùng không, kể cả lúc đang tải, không có kết quả và mất mạng.

## Bước 5. Claude viết code

Claude chia việc, viết code, chạy test và rà soát bảo mật. Đoạn này không có gate, nhưng Claude vẫn có thể hỏi bạn khi thiếu thông tin. Muốn biết tiến độ, bạn hỏi:

> **Bạn:** Đang tới đâu rồi?

## Bước 6. Thử app (gate `accept`)

Claude đưa bạn một bản app để thử. Hãy dùng như người dùng thật:

> **Bạn:** Bấm vào quán thứ hai thì app bị thoát.

Claude sửa và đưa bản mới. Chỉ gõ `duyệt accept` sau khi **chính bạn đã thử** và thấy ổn.

## Bước 7. Phát hành (gate `release`)

Claude chuẩn bị số phiên bản, ghi chú thay đổi và danh sách việc cần làm. Việc cần tài khoản của bạn, như App Store hay Google Play, do bạn tự làm. Xong thì gõ `duyệt release`.

M1 hoàn thành.

## Bước 8. Làm bản tiếp theo

> **Bạn:** Làm M2: lưu quán và lọc theo giờ mở cửa.

Vòng lặp chạy lại nhưng ngắn hơn, với 3 gate: `change-scope`, `accept`, `release`.

## Câu lệnh cần nhớ

Gõ vào khung chat của Claude:

| Bạn muốn | Gõ |
|---|---|
| Duyệt | `duyệt scope` |
| Trả lại để sửa | `trả lại scope <lý do>` |
| Xem đang ở đâu | `/swstudio-status` |

Thay `scope` bằng tên gate đang chờ. Câu duyệt phải là **một tin nhắn riêng**, không viết kèm nội dung khác. Nếu cách gõ tắt không được nhận, dùng `/swstudio-approve scope` hoặc `/swstudio-reject scope <lý do>`.

## Khi gặp trục trặc

| Tình huống | Cách xử lý |
|---|---|
| Không biết làm gì tiếp | Hỏi Claude "bước tiếp theo là gì?", hoặc chạy `swstudio status` trong thư mục dự án |
| Gõ `duyệt …` mà không có tác dụng | Kiểm tra phiên Claude có mở đúng thư mục dự án không, và tên gate có đúng không |
| Báo `swstudio: command not found` | Chạy `pnpm setup`, mở terminal mới, rồi cài lại lệnh theo README |
| Đổi ý sau khi đã duyệt | Gõ `/swstudio-reopen <stage>`, ví dụ `/swstudio-reopen brief`. Các gate từ bước đó trở đi phải duyệt lại |

## Đọc tiếp

- [Flow chi tiết](lean-flow-example.md): file nào được tạo ở từng bước
- [Getting Started](GETTING_STARTED.md) (tiếng Anh): cấu hình và các lệnh
