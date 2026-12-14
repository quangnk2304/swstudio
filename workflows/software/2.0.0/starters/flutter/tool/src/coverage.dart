/// Line coverage from lcov, limited to the layers the template requires
/// tests for. Pure so it can be unit tested.
library;

final _counted = RegExp(
  r'lib/src/(domain|data|presentation/bloc)/.+(?<!\.g|\.freezed)\.dart$',
);

/// Returns (lines found, lines hit) over counted files.
({int found, int hit}) countedCoverage(String lcov) {
  var found = 0;
  var hit = 0;
  var counting = false;
  for (final line in lcov.split('\n')) {
    if (line.startsWith('SF:')) {
      counting = _counted.hasMatch(line.substring(3).replaceAll(r'\', '/'));
    } else if (counting && line.startsWith('DA:')) {
      found++;
      if (!line.endsWith(',0')) hit++;
    }
  }
  return (found: found, hit: hit);
}

double percent(({int found, int hit}) c) =>
    c.found == 0 ? 100 : c.hit * 100 / c.found;
