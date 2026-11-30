import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:niko_rada/inference/cloud_consent.dart';
import 'package:niko_rada/providers/app_state.dart';
import 'package:niko_rada/services/people_store.dart';
import 'package:niko_rada/ui/panic_grid.dart';
import 'package:niko_rada/ui/people_screen.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'support/fake_inference_service.dart';

/// "My people". Synthetic names and made-up numbers only (the 555-01xx range is reserved for fiction).
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => SharedPreferences.setMockInitialValues({}));

  TrustedPerson person(int i, {String phone = '+1 202-555-0100'}) =>
      TrustedPerson(id: 'p$i', name: 'Person $i', phone: phone);

  group('PhoneNumber.clean', () {
    test('strips spaces and punctuation, keeps a leading + and never changes a prefix', () {
      expect(PhoneNumber.clean('+1 (202) 555-0100'), '+12025550100');
      expect(PhoneNumber.clean('0202 555.0100'), '02025550100');
      expect(PhoneNumber.clean('202 555–0100'), '2025550100');
      expect(PhoneNumber.clean('999'), '999');
    });

    test('rejects everything else', () {
      for (final bad in ['', '   ', '12', '1234567890123456', '1+234', '++1234', '+', 'call me', '123abc',
          '*100#', '123,456', '123;456', '123?body=x', '123&x=1']) {
        expect(PhoneNumber.clean(bad), isNull, reason: bad);
      }
    });
  });

  group('links', () {
    const draft = "I may be in danger. Please call me. If you can't reach me, follow our plan.";

    test('exact tel: and sms: URIs, spaces as %20', () {
      expect(PeopleLinks.call(person(1)).toString(), 'tel:+12025550100');
      expect(PeopleText('en').draft, draft);
      expect(
          PeopleLinks.text(person(1), draft).toString(),
          "sms:+12025550100?body=I%20may%20be%20in%20danger.%20Please%20call%20me.%20"
          "If%20you%20can't%20reach%20me%2C%20follow%20our%20plan.");
    });

    test('the Kiswahili draft has no "+" for spaces', () {
      expect(PeopleLinks.text(person(1, phone: '0202 555 0100'), PeopleText('sw').draft).toString(),
          startsWith('sms:02025550100?body=Huenda%20niko%20hatarini.'));
    });
  });

  group('PeopleStore', () {
    test('saves, reloads, edits and deletes; the number stays as typed', () async {
      expect(await PeopleStore().save(person(1)), isTrue);
      expect((await PeopleStore().load()).single.phone, '+1 202-555-0100');
      expect(await PeopleStore().save(const TrustedPerson(id: 'p1', name: 'New name', phone: '2025550101')), isTrue);
      final p = (await PeopleStore().load()).single;
      expect((p.name, p.phone), ('New name', '2025550101'));
      expect(await PeopleStore().delete('p1'), isTrue);
      expect(await PeopleStore().load(), isEmpty);
    });

    test('at most 3 people, but editing still works when full', () async {
      for (var i = 1; i <= 3; i++) {
        expect(await PeopleStore().save(person(i)), isTrue);
      }
      expect(await PeopleStore().save(person(4)), isFalse);
      expect(await PeopleStore().save(const TrustedPerson(id: 'p2', name: 'Edited', phone: '2025550102')), isTrue);
      expect((await PeopleStore().load()).map((p) => p.name), ['Person 1', 'Edited', 'Person 3']);
    });

    test('invalid entries are not saved; damaged stored entries are skipped', () async {
      expect(await PeopleStore().save(person(1, phone: '*100#')), isFalse);
      expect(await PeopleStore().save(const TrustedPerson(id: 'x', name: '  ', phone: '999')), isFalse);
      SharedPreferences.setMockInitialValues({
        PeopleStore.key: ['not json', '{"id":"a"}', '{"id":"p1","name":"Person 1","phone":"2025550100"}'],
      });
      expect((await PeopleStore().load()).single.name, 'Person 1');
    });
  });

  group('screen', () {
    late FakeInferenceService fake;

    Future<void> pump(WidgetTester tester, Widget home) async {
      fake = FakeInferenceService(const []);
      await tester.pumpWidget(ChangeNotifierProvider.value(
        value: AppState(inference: fake, consent: CloudConsentStore()),
        child: MaterialApp(home: home),
      ));
      await tester.pumpAndSettle();
    }

    Future<void> tap(WidgetTester tester, Finder f) async {
      await tester.ensureVisible(f);
      await tester.tap(f);
      await tester.pumpAndSettle();
    }

    Future<void> fill(WidgetTester tester, String name, String phone) async {
      await tester.enterText(find.byKey(const Key('person-name')), name);
      await tester.enterText(find.byKey(const Key('person-phone')), phone);
      await tap(tester, find.byKey(const Key('person-save')));
    }

    testWidgets('opens from Actions with the empty state and the privacy note; tiles stay on a small screen',
        (tester) async {
      tester.view.physicalSize = const Size(360, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await pump(tester, const PanicGrid());
      const visible = 640 - 80; // minus the tab bar, which PanicGrid alone doesn't include
      for (final tile in ['Tear Gas', 'Being Followed']) {
        expect(tester.getBottomLeft(find.text(tile)).dy, lessThan(visible), reason: tile);
      }
      await tap(tester, find.byKey(const Key('my-people')));
      expect(find.byKey(const Key('people-empty')), findsOneWidget);
      expect(
          find.text('Saved only in this app on this phone. Anyone who can open the app can see these contacts. '
              'Calls and texts need mobile service.'),
          findsOneWidget);
    });

    testWidgets('add checks the fields, then saves; Call and Text open the exact links', (tester) async {
      final opened = <Uri>[];
      await pump(tester, PeopleScreen(launch: (u) async {
        opened.add(u);
        return true;
      }));
      await tap(tester, find.byKey(const Key('person-add')));
      await fill(tester, ' ', 'abc');
      expect(find.text('Enter a name.'), findsOneWidget);
      expect(find.textContaining('Enter 3 to 15 digits'), findsOneWidget);
      await fill(tester, 'Person 1', '+1 202-555-0100');
      expect((await PeopleStore().load()).single.name, 'Person 1');
      expect(opened, isEmpty); // nothing opens on its own

      await tap(tester, find.text('Call'));
      await tap(tester, find.text('Text'));
      final p = (await PeopleStore().load()).single;
      expect(opened, [PeopleLinks.call(p), PeopleLinks.text(p, PeopleText('en').draft)]);
      expect(fake.calls, isEmpty);
    });

    testWidgets('edit replaces; delete needs confirmation; Add is hidden at 3', (tester) async {
      for (var i = 1; i <= 3; i++) {
        await PeopleStore().save(person(i));
      }
      await pump(tester, const PeopleScreen());
      expect(find.byKey(const Key('person-add')), findsNothing);
      await tester.scrollUntilVisible(find.byKey(const Key('people-full')), 100);
      expect(find.byKey(const Key('people-full')), findsOneWidget);

      await tester.scrollUntilVisible(find.byTooltip('Edit: Person 1'), -100);
      await tap(tester, find.byTooltip('Edit: Person 1'));
      await fill(tester, 'Renamed', '2025550103');
      expect((await PeopleStore().load()).first.name, 'Renamed');

      await tap(tester, find.byTooltip('Delete: Renamed'));
      await tap(tester, find.text('Cancel'));
      expect(await PeopleStore().load(), hasLength(3));
      await tap(tester, find.byTooltip('Delete: Renamed'));
      await tap(tester, find.byKey(const Key('person-delete-confirm')));
      expect((await PeopleStore().load()).map((p) => p.name), ['Person 2', 'Person 3']);
    });

    testWidgets('if the dialer or SMS app cannot open, the number is shown', (tester) async {
      await PeopleStore().save(person(1));
      var throws = false;
      await pump(tester, PeopleScreen(launch: (_) async => throws ? throw Exception('no app') : false));
      await tap(tester, find.text('Call'));
      expect(find.text("Couldn't open the dialer. Dial +1 202-555-0100"), findsOneWidget);
      ScaffoldMessenger.of(tester.element(find.byType(Card))).clearSnackBars();
      await tester.pumpAndSettle();
      throws = true;
      await tap(tester, find.text('Text'));
      expect(find.text("Couldn't open the SMS app. Text +1 202-555-0100"), findsOneWidget);
    });
  });
}
