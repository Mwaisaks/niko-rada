import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:niko_rada/inference/cloud_consent.dart';
import 'package:niko_rada/inference/inference_service.dart';
import 'package:niko_rada/main.dart';
import 'package:niko_rada/providers/app_state.dart';
import 'package:niko_rada/ui/response_screen.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'support/fake_inference_service.dart';

/// Android Back in the main shell: previous tab, then exit; screens and sheets on top close first.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late List<MethodCall> platformCalls;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    platformCalls = [];
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (call) async {
      platformCalls.add(call);
      return null;
    });
  });

  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, null);
  });

  bool exited() => platformCalls.any((c) => c.method == 'SystemNavigator.pop');

  /// What Flutter last told Android: true = Flutter handles Back, false = the system does (predictive exit animation).
  bool? frameworkHandlesBack() => platformCalls
      .where((c) => c.method == 'SystemNavigator.setFrameworkHandlesBack')
      .map((c) => c.arguments as bool)
      .lastOrNull;

  Future<void> pumpApp(WidgetTester tester) async {
    tester.view.physicalSize = const Size(411, 914); // phone-sized, like the A16
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final fake = FakeInferenceService(const [],
        available: const InferenceAvailability(
            online: true, onDeviceReady: false, onDeviceStatus: 'UNAVAILABLE', cloudConsent: false));
    final state = AppState(inference: fake, consent: CloudConsentStore());
    await tester.runAsync(state.init);
    await tester.pumpWidget(ChangeNotifierProvider.value(value: state, child: const NikoRadaApp()));
    await tester.pumpAndSettle();
  }

  Future<void> goTo(WidgetTester tester, String tab) async {
    await tester.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text(tab)));
    await tester.pumpAndSettle();
  }

  Future<void> back(WidgetTester tester) async {
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
  }

  int tab(WidgetTester tester) => tester.widget<NavigationBar>(find.byType(NavigationBar)).selectedIndex;

  testWidgets('Back returns through previous tabs, then exits', (tester) async {
    await pumpApp(tester);
    await goTo(tester, 'Ask');
    await goTo(tester, 'Log');
    await back(tester);
    expect(tab(tester), 1);
    await back(tester);
    expect(tab(tester), 0);
    expect(exited(), isFalse);
    await back(tester);
    expect(exited(), isTrue);
  });

  testWidgets('each tab is kept at most once', (tester) async {
    await pumpApp(tester);
    for (final t in ['Ask', 'Log', 'Ask', 'Log', 'Ask', 'Ask']) {
      await goTo(tester, t);
    }
    expect(tab(tester), 1);
    await back(tester);
    expect(tab(tester), 2);
    await back(tester);
    expect(tab(tester), 0);
    await back(tester);
    expect(exited(), isTrue);
  });

  testWidgets('at the root with no history, Back exits', (tester) async {
    await pumpApp(tester);
    await back(tester);
    expect(exited(), isTrue);
  });

  testWidgets('predictive back: Flutter handles Back only while there is tab history', (tester) async {
    await pumpApp(tester);
    // Flutter only reports this to Android while the app is in the foreground.
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(frameworkHandlesBack(), isNot(true));
    await goTo(tester, 'Log');
    expect(frameworkHandlesBack(), isTrue);
    await back(tester);
    expect(tab(tester), 0);
    expect(frameworkHandlesBack(), isFalse);
  }, variant: TargetPlatformVariant.only(TargetPlatform.android));

  testWidgets('sheet, then answer screen, close before the tab changes', (tester) async {
    await pumpApp(tester);
    await goTo(tester, 'Log');
    await goTo(tester, 'Actions');
    await tester.tap(find.text('Tear Gas'));
    await tester.pumpAndSettle();
    expect(find.byType(ResponseScreen), findsOneWidget);
    await tester.tap(find.byKey(const Key('allow-cloud')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('consent-decline')), findsOneWidget);

    await back(tester);
    expect(find.byKey(const Key('consent-decline')), findsNothing);
    expect(find.byType(ResponseScreen), findsOneWidget);
    await back(tester);
    expect(find.byType(ResponseScreen), findsNothing);
    expect(tab(tester), 0);
    await back(tester);
    expect(tab(tester), 2);
    expect(exited(), isFalse);
  });
}
