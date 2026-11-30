import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:uuid/uuid.dart';
import '../providers/app_state.dart';
import '../services/people_store.dart';
import '../theme/app_theme.dart';

/// Fixed "My people" text. Sheng uses the Kiswahili text.
class PeopleText {
  PeopleText(String lang) : _sw = lang == 'sw' || lang == 'sheng';
  final bool _sw;
  String _t(String en, String sw) => _sw ? sw : en;

  String get entry => _t('My people: call or text', 'Watu wangu: piga simu au tuma SMS');
  String get title => _t('My people', 'Watu wangu');
  String get note => _t(
      'Saved only in this app on this phone. Anyone who can open the app can see these contacts. '
          'Calls and texts need mobile service.',
      'Imehifadhiwa ndani ya programu hii kwenye simu hii pekee. Yeyote anayeweza kufungua programu hii anaweza kuona '
          'watu hawa. Kupiga simu na kutuma SMS kunahitaji mtandao wa simu.');
  String get empty => _t('No one added yet. Add up to 3 people you trust, so you can call or text them quickly.',
      'Bado hujaongeza mtu. Ongeza hadi watu 3 unaowaamini ili uweze kuwapigia simu au kuwatumia SMS haraka.');
  String get full => _t('You can save up to 3 people. Delete one to add another.',
      'Unaweza kuhifadhi hadi watu 3. Futa mmoja ili uongeze mwingine.');
  String get add => _t('Add a person', 'Ongeza mtu');
  String get edit => _t('Edit', 'Hariri');
  String get delete => _t('Delete', 'Futa');
  String get cancel => _t('Cancel', 'Ghairi');
  String get save => _t('Save', 'Hifadhi');
  String get name => _t('Name', 'Jina');
  String get phone => _t('Phone number', 'Nambari ya simu');
  String get nameError => _t('Enter a name.', 'Andika jina.');
  String get phoneError => _t('Enter 3 to 15 digits. Use + only at the start.',
      'Andika tarakimu 3 hadi 15. Tumia + mwanzoni pekee.');
  String get call => _t('Call', 'Piga simu');
  String get text => _t('Text', 'Tuma SMS');
  String deleteTitle(String name) => _t('Delete $name?', 'Ungependa kumfuta $name?');
  String get deleteBody => _t('This cannot be undone.', 'Hii haiwezi kutenduliwa.');
  String get saveFailed => _t("Couldn't save the change. Try again.", 'Imeshindwa kuhifadhi mabadiliko. Jaribu tena.');
  String callFailed(String n) => _t("Couldn't open the dialer. Dial $n", 'Imeshindwa kufungua programu ya simu. Piga $n');
  String textFailed(String n) => _t("Couldn't open the SMS app. Text $n", 'Imeshindwa kufungua programu ya SMS. Tuma SMS kwa $n');
  String get draft => _t("I may be in danger. Please call me. If you can't reach me, follow our plan.",
      'Huenda niko hatarini. Tafadhali nipigie simu. Usiponipata, fuata mpango wetu.');
}

/// Up to three trusted people, each with Call (opens the dialer) and Text (opens the SMS app with an editable draft).
/// Nothing is called or sent automatically, and nothing here reaches a model.
class PeopleScreen extends StatefulWidget {
  const PeopleScreen({super.key, this.launch = launchUrl});

  /// Replaceable in tests.
  final Future<bool> Function(Uri) launch;

  @override
  State<PeopleScreen> createState() => _PeopleScreenState();
}

class _PeopleScreenState extends State<PeopleScreen> {
  final _store = PeopleStore();
  List<TrustedPerson>? _people;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final people = await _store.load();
    if (mounted) setState(() => _people = people);
  }

  void _say(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _edit(PeopleText t, [TrustedPerson? person]) async {
    final edited = await showDialog<TrustedPerson>(
      context: context,
      builder: (_) => _PersonDialog(text: t, person: person),
    );
    if (edited == null) return;
    if (!await _store.save(edited)) _say(t.saveFailed);
    await _load();
  }

  Future<void> _delete(PeopleText t, TrustedPerson person) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppTheme.surfaceVariant,
        title: Text(t.deleteTitle(person.name)),
        content: Text(t.deleteBody),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(t.cancel)),
          TextButton(
            key: const Key('person-delete-confirm'),
            onPressed: () => Navigator.pop(ctx, true),
            style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
            child: Text(t.delete),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    if (!await _store.delete(person.id)) _say(t.saveFailed);
    await _load();
  }

  Future<void> _open(Uri uri, String failure) async {
    var ok = false;
    try {
      ok = await widget.launch(uri);
    } catch (_) {
      // The error can contain the number, so it isn't logged.
    }
    if (!ok) _say(failure);
  }

  @override
  Widget build(BuildContext context) {
    final t = PeopleText(context.watch<AppState>().language);
    final style = Theme.of(context).textTheme;
    final people = _people;
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(title: Text(t.title)),
      body: people == null
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                if (people.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 24),
                    child: Text(t.empty, key: const Key('people-empty'), style: style.bodyLarge),
                  ),
                for (final p in people) _personCard(t, style, p),
                const SizedBox(height: 4),
                if (people.length < PeopleStore.maxPeople)
                  OutlinedButton.icon(
                    key: const Key('person-add'),
                    onPressed: () => _edit(t),
                    icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
                    label: Text(t.add),
                  )
                else
                  Text(t.full, key: const Key('people-full'), style: style.bodyMedium),
                const SizedBox(height: 16),
                Text(t.note, style: style.bodySmall?.copyWith(color: AppTheme.onSurfaceDim, height: 1.45)),
              ],
            ),
    );
  }

  Widget _personCard(PeopleText t, TextTheme style, TrustedPerson p) => Card(
        key: Key('person-${p.id}'),
        margin: const EdgeInsets.only(bottom: 12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(p.name, style: style.titleMedium),
                  Text(p.phone, style: style.bodyMedium?.copyWith(color: AppTheme.onSurfaceDim)),
                ]),
              ),
              IconButton(
                icon: const Icon(Icons.edit_outlined),
                tooltip: '${t.edit}: ${p.name}',
                onPressed: () => _edit(t, p),
              ),
              IconButton(
                icon: const Icon(Icons.delete_outline_rounded),
                color: AppTheme.danger,
                tooltip: '${t.delete}: ${p.name}',
                onPressed: () => _delete(t, p),
              ),
            ]),
            const SizedBox(height: 12),
            Wrap(spacing: 8, runSpacing: 8, children: [
              FilledButton.icon(
                onPressed: () => _open(PeopleLinks.call(p), t.callFailed(p.phone)),
                icon: const Icon(Icons.call_rounded, size: 18),
                label: Text(t.call),
              ),
              OutlinedButton.icon(
                onPressed: () => _open(PeopleLinks.text(p, t.draft), t.textFailed(p.phone)),
                icon: const Icon(Icons.sms_outlined, size: 18),
                label: Text(t.text),
              ),
            ]),
          ]),
        ),
      );
}

class _PersonDialog extends StatefulWidget {
  const _PersonDialog({required this.text, this.person});
  final PeopleText text;
  final TrustedPerson? person;

  @override
  State<_PersonDialog> createState() => _PersonDialogState();
}

class _PersonDialogState extends State<_PersonDialog> {
  final _form = GlobalKey<FormState>();
  late final _name = TextEditingController(text: widget.person?.name);
  late final _phone = TextEditingController(text: widget.person?.phone);

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    super.dispose();
  }

  void _submit() {
    if (!_form.currentState!.validate()) return;
    Navigator.pop(
      context,
      TrustedPerson(id: widget.person?.id ?? const Uuid().v4(), name: _name.text.trim(), phone: _phone.text.trim()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.text;
    return AlertDialog(
      backgroundColor: AppTheme.surfaceVariant,
      scrollable: true,
      title: Text(widget.person == null ? t.add : t.edit),
      content: Form(
        key: _form,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          TextFormField(
            key: const Key('person-name'),
            controller: _name,
            maxLength: 40,
            textCapitalization: TextCapitalization.words,
            autocorrect: false,
            enableSuggestions: false,
            enableIMEPersonalizedLearning: false,
            decoration: InputDecoration(labelText: t.name),
            validator: (v) => (v ?? '').trim().isEmpty ? t.nameError : null,
          ),
          const SizedBox(height: 8),
          TextFormField(
            key: const Key('person-phone'),
            controller: _phone,
            keyboardType: TextInputType.phone,
            autocorrect: false,
            enableSuggestions: false,
            enableIMEPersonalizedLearning: false,
            decoration: InputDecoration(labelText: t.phone, errorMaxLines: 2),
            validator: (v) => PhoneNumber.clean(v ?? '') == null ? t.phoneError : null,
          ),
        ]),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: Text(t.cancel)),
        TextButton(key: const Key('person-save'), onPressed: _submit, child: Text(t.save)),
      ],
    );
  }
}
