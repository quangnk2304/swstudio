import 'package:test/test.dart';

import '../tool/src/coverage.dart';

void main() {
  test('counts only domain, data and bloc, skipping generated', () {
    const lcov = '''
SF:lib/src/domain/usecases/login.dart
DA:1,1
DA:2,0
end_of_record
SF:lib/src/presentation/bloc/login_bloc.dart
DA:1,3
end_of_record
SF:lib/src/presentation/pages/login_page.dart
DA:1,0
end_of_record
SF:lib/src/data/models/user_dto.freezed.dart
DA:1,0
end_of_record
SF:/abs/features/auth/lib/src/data/repositories/r.dart
DA:1,2
end_of_record
''';
    final c = countedCoverage(lcov);
    expect(c, (found: 4, hit: 3));
    expect(percent(c), 75);
  });

  test('no counted lines is 100%', () {
    expect(percent(countedCoverage('')), 100);
  });
}
