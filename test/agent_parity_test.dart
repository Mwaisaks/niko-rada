import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:niko_rada/agent/guide.dart';
import 'package:niko_rada/services/rag.dart';

/// Dart side of the Guide parity check shared with the web companion (web/test/agent.test.mjs):
/// identical prompts and identical validator verdicts.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final rag = RagService();
  final fx = jsonDecode(File('test/fixtures/agent_parity.json').readAsStringSync()) as Map<String, dynamic>;
  setUpAll(() async => rag.loadCards());

  for (final p in (fx['prompts'] as List).cast<Map<String, dynamic>>()) {
    test('prompt [${p['lang']}] ${p['query']}', () {
      final cards = rag.retrieveTopK(p['query'] as String, lang: p['lang'] as String, k: Guide.maxCards);
      expect([for (final c in cards) c.id], (p['cardIds'] as List).cast<String>());
      expect(Guide.buildPrompt(p['query'] as String, cards, lang: p['lang'] as String), p['prompt']);
    });
  }

  for (final v in (fx['verdicts'] as List).cast<Map<String, dynamic>>()) {
    test('verdict ${v['status']}: ${jsonEncode(v['raw'])}', () {
      final cards = [for (final id in (fx['validatorCardIds'] as List).cast<String>()) rag.cardById(id)!];
      Map<String, dynamic> got;
      try {
        final r = Guide.validate(v['raw'] as String, cards);
        got = r == null
            ? {'status': 'not_covered'}
            : {'status': 'ok', 'text': r.text, 'citedIds': r.citedIds.toList()..sort()};
      } on GuideValidationException catch (e) {
        got = {'status': 'rejected', 'reason': e.reason};
      }
      expect(got, Map.of(v)..remove('raw'));
    });
  }
}
