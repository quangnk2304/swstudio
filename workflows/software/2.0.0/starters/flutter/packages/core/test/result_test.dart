import 'package:core/core.dart';
import 'package:test/test.dart';

void main() {
  group('Result', () {
    test('map transforms Ok and keeps Err', () {
      expect(const Ok(2).map((v) => v * 2), const Ok(4));
      const failure = NetworkFailure();
      expect(
        const Err<int>(failure).map((v) => v * 2),
        const Err<int>(failure),
      );
    });

    test('equality ignores nullability of the type argument', () {
      expect(const Ok<int?>(1), const Ok<int>(1));
      expect(const Ok([1, 2]), const Ok([1, 2]));
    });

    test('fold picks the matching branch', () {
      expect(const Ok(1).fold((_) => 'err', (v) => 'ok $v'), 'ok 1');
      expect(
        const Err<int>(CacheFailure('x')).fold((f) => f.message, (_) => ''),
        'x',
      );
    });

    test('flatMap chains async results and short-circuits on Err', () async {
      expect(await const Ok(1).flatMap((v) async => Ok('$v')), const Ok('1'));
      var called = false;
      final r = await const Err<int>(UnknownFailure('e')).flatMap((v) async {
        called = true;
        return Ok(v);
      });
      expect(called, isFalse);
      expect(r.isOk, isFalse);
      expect(r.valueOrNull, isNull);
    });
  });
}
