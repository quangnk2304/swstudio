import 'package:auth/src/data/datasources/auth_remote_data_source.dart';
import 'package:auth/src/domain/entities/user.dart';
import 'package:auth/src/domain/repositories/auth_repository.dart';
import 'package:auth/src/domain/usecases/login.dart';
import 'package:auth/src/domain/usecases/logout.dart';
import 'package:auth/src/domain/usecases/restore_session.dart';
import 'package:core_network/core_network.dart';
import 'package:mocktail/mocktail.dart';

class MockAuthRepository extends Mock implements AuthRepository;

class MockAuthRemote extends Mock implements AuthRemoteDataSource;

class MockLogin extends Mock implements Login;

class MockLogout extends Mock implements Logout;

class MockRestoreSession extends Mock implements RestoreSession;

const testUser = User(id: '1', email: 'a@b.co', name: 'a');

DioException dioError(int status) {
  final req = RequestOptions(path: '/x');
  return DioException(
    requestOptions: req,
    type: DioExceptionType.badResponse,
    response: Response(requestOptions: req, statusCode: status),
  );
}

DioException offline() => DioException(
  requestOptions: RequestOptions(path: '/x'),
  type: DioExceptionType.connectionError,
);
