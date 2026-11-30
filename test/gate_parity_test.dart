import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:niko_rada/services/rag.dart';

/// Dart side of the gate parity check shared with the web companion (web/test/rag.test.mjs).
/// Both implementations must make the same accept/refuse decision and return the same top-4 card ids, in order.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final rag = RagService();
  final fixture = jsonDecode(File('test/fixtures/gate_parity.json').readAsStringSync()) as Map<String, dynamic>;
  final cases = (fixture['cases'] as List).cast<Map<String, dynamic>>();

  setUpAll(() async => rag.loadCards());

  test('corpus card count matches the fixture', () {
    expect(rag.cardCount, fixture['corpusCards']);
  });

  for (final c in cases) {
    test('[${c['group']}/${c['lang']}] ${c['query']}', () {
      final ids = rag.retrieveTopK(c['query'] as String, lang: c['lang'] as String, k: 4).map((x) => x.id).toList();
      expect(ids.isNotEmpty, c['accepted'], reason: 'gate decision');
      expect(ids, (c['top4'] as List).cast<String>(), reason: 'top-4 order');
    });
  }
}
