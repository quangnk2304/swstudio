import 'package:feature_kit/feature_kit.dart';
import 'package:home/src/presentation/pages/home_page.dart';

class HomeModule extends FeatureModule {
  @override
  String get name => 'home';

  @override
  List<RouteBase> get routes => [
    GoRoute(path: ShellRoutes.home, builder: (_, _) => const HomePage()),
  ];
}
