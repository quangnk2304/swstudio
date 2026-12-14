// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Vietnamese (`vi`).
class AppLocalizationsVi extends AppLocalizations {
  AppLocalizationsVi([String locale = 'vi']) : super(locale);

  @override
  String get common_retry => 'Thử lại';

  @override
  String get common_cancel => 'Huỷ';

  @override
  String get common_save => 'Lưu';

  @override
  String get common_loading => 'Đang tải…';

  @override
  String get common_empty => 'Chưa có dữ liệu';

  @override
  String get error_generic => 'Đã có lỗi xảy ra. Vui lòng thử lại.';

  @override
  String get error_network => 'Không có kết nối mạng.';

  @override
  String get error_unauthorized =>
      'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';

  @override
  String get error_not_found => 'Không tìm thấy trang';

  @override
  String get auth_login_title => 'Đăng nhập';

  @override
  String get auth_email => 'Email';

  @override
  String get auth_password => 'Mật khẩu';

  @override
  String get auth_sign_in => 'Đăng nhập';

  @override
  String get auth_invalid_email => 'Email không hợp lệ';

  @override
  String get auth_password_required => 'Vui lòng nhập mật khẩu';

  @override
  String get auth_invalid_credentials => 'Sai email hoặc mật khẩu';

  @override
  String get auth_mock_hint => 'Mock API: email bất kỳ, mật khẩu \"password\"';

  @override
  String get auth_account_title => 'Tài khoản';

  @override
  String get auth_sign_out => 'Đăng xuất';

  @override
  String get home_menu => 'Menu';

  @override
  String get settings_title => 'Cài đặt';

  @override
  String get settings_theme => 'Giao diện';

  @override
  String get settings_theme_system => 'Theo hệ thống';

  @override
  String get settings_theme_light => 'Sáng';

  @override
  String get settings_theme_dark => 'Tối';

  @override
  String get settings_language => 'Ngôn ngữ';

  @override
  String get settings_language_system => 'Theo hệ thống';

  @override
  String get settings_feature_flags => 'Feature flags';

  @override
  String get example_crud_title => 'Việc cần làm';

  @override
  String get example_crud_add => 'Thêm';

  @override
  String get example_crud_new_hint => 'Cần làm gì?';

  @override
  String get example_crud_title_required => 'Vui lòng nhập tiêu đề';

  @override
  String get error_startup => 'Không thể khởi động ứng dụng. Vui lòng thử lại.';

  @override
  String get error_invalid_input => 'Vui lòng kiểm tra lại thông tin đã nhập.';

  @override
  String get error_not_found_data => 'Mục này không còn tồn tại.';

  @override
  String get example_crud_title_length => 'Tiêu đề phải từ 1 đến 200 ký tự';
}
