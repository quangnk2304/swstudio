# Flutter Template (AI-first)

Template Flutter để AI (Claude Code) dựng source base cho project mới:
clean architecture, Bloc, module hoá theo feature, feature flag local +
remote, 3 môi trường dev / stg / prod, test và self-test sẵn.

Quy tắc chi tiết cho AI nằm trong [CLAUDE.md](CLAUDE.md).

## Bắt đầu project mới

1. Copy template, mở bằng Claude Code.
2. `cp docs/PROJECT_SPEC.template.md PROJECT_SPEC.md` rồi điền spec.
3. Chạy `/bootstrap-project`.

## Yêu cầu

- Flutter qua [FVM](https://fvm.app) (`fvm use stable`), **tối thiểu Flutter 3.47.8 / Dart 3.13.7** (bản cũ hơn vẫn tin CA trung gian eMudhra đã bị lộ, xem [advisory của Firebase](https://firebase.google.com/support/guides/compromised-emudhra-intermediate-ca)).
- `dart pub global activate melos` và `dart pub global activate mason_cli`.
- iOS: Xcode + CocoaPods (gem `xcodeproj` dùng khi thêm/bớt flavor).

```bash
melos run setup     # dart pub get + mason get (lần đầu sau khi clone)
melos run verify
```

## Lệnh hay dùng

| Việc | Lệnh |
|---|---|
| Kiểm tra (định nghĩa "xong") | `melos run verify` |
| Kiểm tra + build Android/iOS | `melos run verify:full` |
| Chạy app dev | `cd apps/app && flutter run --flavor dev --dart-define-from-file=../../config/dev.json` |
| Đổi config môi trường | sửa `config/flavors.yaml` → `melos run flavors` |
| Tạo feature | `mason make feature --name catalog --entity product --list true --detail true -o .` → `dart run tool/register_feature.dart catalog --title "Catalog" --title-vi "Danh mục"` |
| Codegen | `melos run gen` |
| Chuỗi đa ngôn ngữ | sửa `packages/l10n/lib/arb/*.arb` → `melos run l10n` |
| E2E self-test | `melos run test:e2e` |

## Cấu trúc

- `apps/app`: app shell (DI, router, flavor banner, debug flag menu).
- `packages/*`: core, network, storage, feature flags, feature_kit, UI, l10n, test utils.
- `features/*`: mỗi feature là 1 package `domain/data/presentation`, bật/tắt bằng flag.
  State ở presentation luôn là **Bloc** + event freezed (không dùng Cubit).
  `example_crud` là mẫu tham khảo, bootstrap sẽ xoá.
- `bricks/*`: mason template cho feature, use case, bloc.
- `.claude/`: skills, hooks (format khi sửa file, chặn kết thúc khi verify fail), quyền lệnh.

## Release

- Android: tạo `apps/app/android/key.properties` (không commit) với
  `storeFile`, `storePassword`, `keyAlias`, `keyPassword`. Thiếu file này
  thì bản release ký bằng debug key, **không được phát hành**.
- iOS: cấu hình signing trong Xcode cho từng scheme `dev`, `stg`, `prod`.

## Feature flag

Thứ tự ưu tiên: override trong debug menu (không có ở prod) > remote >
`flags:` trong `config/flavors.yaml` > giá trị mặc định trong code.
Remote provider chọn theo môi trường: `none`, `json` (URL file JSON) hoặc
`firebase` (xem skill `/add-flag-provider`).
