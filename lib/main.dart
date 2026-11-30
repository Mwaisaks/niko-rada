import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import 'providers/app_state.dart';
import 'theme/app_theme.dart';
import 'ui/panic_grid.dart';
import 'ui/chat_screen.dart';
import 'ui/logger_screen.dart';
import 'ui/settings_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  // Fonts come from assets/google_fonts/ only: no network request at launch, same look offline.
  GoogleFonts.config.allowRuntimeFetching = false;
  LicenseRegistry.addLicense(() async* {
    yield LicenseEntryWithLineBreaks(['Outfit font'], await rootBundle.loadString('assets/google_fonts/OFL.txt'));
  });
  runApp(
    ChangeNotifierProvider(
      create: (_) => AppState()..init(),
      child: const NikoRadaApp(),
    ),
  );
}

class NikoRadaApp extends StatelessWidget {
  const NikoRadaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Niko Rada',
      theme: AppTheme.dark,
      debugShowCheckedModeBanner: false,
      home: const _Root(),
    );
  }
}

class _Root extends StatelessWidget {
  const _Root();

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();

    // Show splash while initialising
    if (!state.initialised) {
      return const _SplashScreen();
    }

    return const _MainShell();
  }
}

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      body: Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('🛡️', style: TextStyle(fontSize: 64)),
          const SizedBox(height: 20),
          Text('Niko Rada',
            style: Theme.of(context).textTheme.displayMedium?.copyWith(
              color: AppTheme.primary, fontWeight: FontWeight.w800)),
          const SizedBox(height: 32),
          const SizedBox(
            width: 24, height: 24,
            child: CircularProgressIndicator(strokeWidth: 2),
          ),
        ]),
      ),
    );
  }
}

class _MainShell extends StatefulWidget {
  const _MainShell();

  @override
  State<_MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<_MainShell> {
  int _index = 0;

  /// Tabs visited before the current one, oldest first. Each tab appears at most once and never the current one.
  final _history = <int>[];

  void _select(int i) {
    if (i == _index) return;
    setState(() {
      _history
        ..remove(i)
        ..remove(_index)
        ..add(_index);
      _index = i;
    });
  }

  static const _screens = [
    PanicGrid(),
    ChatScreen(),
    LoggerScreen(),
    SettingsScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    final lang = context.watch<AppState>().language;

    // canPop is set ahead of the gesture, as predictive back needs: with no tab history the system exits the app.
    // Answer screens, sheets and dialogs are routes above this one, so they close first.
    return PopScope(
      canPop: _history.isEmpty,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop || _history.isEmpty) return;
        setState(() => _index = _history.removeLast());
      },
      child: Scaffold(
      body: IndexedStack(index: _index, children: _screens),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: _select,
        backgroundColor: AppTheme.surface,
        indicatorColor: AppTheme.primary.withValues(alpha: 0.18),
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.warning_amber_rounded),
            selectedIcon: const Icon(Icons.warning_amber_rounded,
                color: AppTheme.primary),
            label: lang == 'sw' ? 'Hatua' : 'Actions',
          ),
          NavigationDestination(
            icon: const Icon(Icons.chat_bubble_outline_rounded),
            selectedIcon: const Icon(Icons.chat_bubble_rounded,
                color: AppTheme.primary),
            label: lang == 'sw' ? 'Uliza' : 'Ask',
          ),
          NavigationDestination(
            icon: const Icon(Icons.assignment_outlined),
            selectedIcon: const Icon(Icons.assignment_rounded,
                color: AppTheme.primary),
            label: lang == 'sw' ? 'Logi' : 'Log',
          ),
          NavigationDestination(
            icon: const Icon(Icons.settings_outlined),
            selectedIcon: const Icon(Icons.settings_rounded,
                color: AppTheme.primary),
            label: lang == 'sw' ? 'Zaidi' : 'More',
          ),
        ],
      ),
      ),
    );
  }
}
