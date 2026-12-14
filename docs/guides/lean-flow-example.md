# Flow làm việc với studio gọn (software@2.0.0) — ví dụ Cafe Spot

> Flow của workflow `software@2.0.0` (D-112). Nguyên tắc: **rộng trước, sâu sau** — toàn app được vẽ bản đồ và chốt kiến trúc từ đầu; chi tiết (REQ, màn hình, task) chỉ viết cho milestone đang làm.

## Thuật ngữ

- **Milestone (M1, M2, M3…)**: một bản app **chạy được, thử được trên máy thật**, gồm một nhóm tính năng làm trọn vẹn từ giao diện đến logic. M1 là lõi khác biệt; các milestone sau thêm dần cho tới khi đủ ý tưởng. Không tính năng nào bị bỏ: mỗi tính năng trong ý tưởng thuộc một milestone.
- **Gate**: điểm dừng để bạn duyệt. Gõ đúng nguyên tin nhắn `duyệt <gate>` (hoặc `/swstudio-approve <gate>`), trả lại bằng `trả lại <gate> <lý do>` (hoặc `/swstudio-reject <gate> <lý do>`). Câu khác như "không duyệt scope" không duyệt gì cả.
- **Bản review ở gate** (`swstudio review --short`): mỗi file hiện dòng **Verdict** và mục **Needs you** (mọi thứ bạn phải quyết, sửa hoặc chấp nhận), câu hỏi mở và checklist; chỉ phần giải thích được thu gọn. Muốn đọc đủ: gõ "xem đầy đủ".
- **Stage**: một bước của workflow. Stage không có gate chạy liền, không dừng hỏi bạn.

## Dụng cụ

| Dụng cụ | Dùng để |
|---|---|
| Mac + Claude Desktop (tab **Code**) | Làm việc chính khi ngồi máy |
| Điện thoại + app Claude (Remote Control) | Trả lời, duyệt gate, xem ảnh màn hình khi đi đâu. Mac phải bật |
| `swstudio` | Bạn hầu như không gõ; Claude tự chạy `status`, `prompt`, `next`, `review`, `check` |
| Model local (`local-model`, llama.cpp) | Vẽ màn hình; vẽ lại không tốn token Claude |
| Xcode, simulator, TestFlight | Build và thử app thật |

## Thư mục

- Tạo dự án: mở Claude Desktop ở `~/Projects` (`projects_root` trong `~/.config/swstudio/config.yaml`). `swstudio new` luôn tạo dự án con ở đó.
- Làm việc: sau khi tạo, mở phiên Claude **trong thư mục dự án** (ví dụ `~/Projects/cafe-spot`), hoặc để Claude chạy `swstudio work`. Hook, lệnh `/swstudio-approve` và `CLAUDE.md` của studio chỉ có tác dụng ở đó; `swstudio remote` cũng chạy từ đây.
- Studio không ghi đè dự án có sẵn: nếu thư mục đã tồn tại thì đặt tên khác (ví dụ "Cafe Spot 2").

## Flow

### 0. Cài một lần

Trên Mac: `swstudio setup`, rồi `swstudio doctor`.

### 1. Ý tưởng (~5 phút)

- Trong Claude Desktop ở `~/Projects`: "Tạo dự án Cafe Spot", rồi dán ý tưởng.
- Claude chạy `swstudio new`, ghi **quyết định đã chốt** (iPhone, Swift, mua trong app…) vào `idea.md`, hỏi chỗ còn thiếu.
- Mở phiên mới trong thư mục dự án. Muốn đi đâu thì nói "bật remote": Claude chạy `swstudio remote`, bạn tiếp tục trên điện thoại.

### 2. Brief → gate `scope` (Claude 10–20 phút, bạn đọc ~5 phút)

- Claude hỏi 5–8 câu, research đối thủ, viết `docs/product/brief.md`: vấn đề, đối thủ, điểm khác biệt, tín hiệu thành công, và **chia tính năng vào milestone**, ví dụ:
  - M1: bản đồ + tìm quán yên tĩnh quanh đây
  - M2: bộ lọc (wifi, ổ cắm, giờ mở cửa) + lưu quán
  - M3: đánh giá, ảnh, chia sẻ
  - M4: Pro, mua trong app
- Claude dừng ở gate, gửi tóm tắt ≤ 30 dòng và checklist (có mục: mọi tính năng trong `idea.md` đều thuộc một milestone).
- Bạn: `duyệt scope`, hoặc `trả lại scope chuyển đánh giá lên M2`.

### 3. Requirements + tech → gate `spec` (bạn đọc ~10–15 phút)

- `requirements`: Claude viết `docs/spec/requirements.md` gồm **bản đồ toàn app** (mọi tính năng M1–M4, 2–3 dòng mỗi cái), dữ liệu, quyền riêng tư, NFR có con số, ngôn ngữ cho toàn app; rồi **REQ/SEC chi tiết cho M1** (mỗi cái một câu kiểm thử được). Chi tiết M2–M4 viết khi tới lượt.
- `tech` (chạy liền): `docs/spec/tech.md` — nền tảng, công nghệ, backend, **kiến trúc cho toàn app** (module của mọi milestone, data model, tích hợp bản đồ/Analytics/mua trong app, lớp chặn Pro), đánh dấu phần M1 xây; mối đe doạ, quy tắc kỹ thuật. Điều đã chốt trong idea chỉ ghi lại kèm rủi ro. Thêm `docs/spec/commands.yaml` (test, lint, build).
- Gate `spec` cho xem cả `requirements.md` và `tech.md` (và khoá cả hai). Bạn đọc 2 tóm tắt: `duyệt spec`.

### 4. Thiết kế → gate `design` (bạn xem ~10–15 phút)

- Claude viết `docs/spec/design/design.md`: design system, **điều hướng và danh sách màn hình của toàn app** (để M2–M4 có chỗ, không phải dời màn M1), flow của M1.
- Claude chạy `swstudio design generate`: model local vẽ các màn hình M1 theo kit iOS. Claude gửi ảnh vào chat.
- Bạn góp ý ("nút tìm to hơn"): Claude chạy `swstudio design revise`.
- Ưng: `duyệt design`.

### 5. Code M1 (Claude hàng giờ, bạn hầu như không làm gì)

Chạy liền, không dừng hỏi:

- `plan`: `docs/execution/tasks.md` cho M1.
- `build`: viết test trước rồi code, từ starter `ios-native`.
- `verify`: `swstudio check` (test, lint, secrets, dependency, accessibility, hiệu năng), kiểm theo spec.
- `security`: một agent riêng chỉ đọc (`security-auditor`, không sửa code) rà bảo mật độc lập: threat, SEC, secrets, dependency, `semgrep`/`trivy` nếu có. Lỗi critical/high bạn quyết ở gate `accept`.

Hỏi tiến độ bất cứ lúc nào: "đang tới đâu?" (Claude chạy `swstudio tasks`).

### 6. Nghiệm thu → gate `accept`

- Claude build lên simulator, gửi ảnh, hoặc chuẩn bị bản TestFlight.
- Bạn cài lên iPhone thật, thử. Lỗi thì nói lỗi, Claude sửa.
- Ổn: `duyệt accept`.

### 7. Giao M1 → gate `release`

- Claude chuẩn bị version và changelog.
- Bạn gõ `gửi build ios` (hoặc `/swstudio-distribute ios`), kể cả trên điện thoại: hook cấp quyền một lần, Claude chạy `swstudio release distribute ios`. Claude không tự gửi build khi bạn chưa gõ.
- `duyệt release`.

### 8. M2 trở đi

- Bạn: "làm M2: bộ lọc". Claude chạy `swstudio change new "M2 Filters"`.
- Lặp: `scope` + `design-delta` → **gate change-scope** (xem scope và thiết kế cùng lúc) → `plan` → `build` → `verify` → `security` → **gate accept** → `release` (gộp delta vào `docs/spec/`) → **gate release**. Ba lần duyệt mỗi milestone.
- Nếu milestone sau buộc phải đổi kiến trúc chung, `scope.md` ghi rõ "changes the architecture" và bạn duyệt có chủ ý ở `change-scope`; không sửa âm thầm.
- Milestone cuối (đủ tính năng) mới lên store công khai, kèm văn bản pháp lý.

## So với bản 1.0.0

| | 1.0.0 (dự án thật) | 2.0.0 (ước tính) |
|---|---|---|
| Lần duyệt trước khi code | 7 | 3 |
| Đọc trước khi code | > 2000 dòng, mới nửa đường | ~100–150 dòng tóm tắt + ảnh màn hình |
| Đến dòng code đầu tiên | > 1 tuần, chưa tới | ~1 ngày nếu bạn duyệt nhanh |

## Chưa xong / cần kiểm chứng

- Gõ `duyệt …`, `/swstudio-…` và `gửi build …` từ điện thoại qua Remote Control chưa thử thật (L3b).
- Số thời gian là ước tính; dự án thật tiếp theo sẽ đo.
