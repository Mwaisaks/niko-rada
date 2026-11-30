import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

/// Someone the user chose to keep one tap away. Typed by the user; never sent to a model, logged or put in reports.
class TrustedPerson {
  final String id;
  final String name;

  /// As the user typed it. Use [dialable] for links.
  final String phone;

  const TrustedPerson({required this.id, required this.name, required this.phone});

  String get dialable => PhoneNumber.clean(phone)!;

  Map<String, String> toJson() => {'id': id, 'name': name, 'phone': phone};

  /// Null if the stored entry is damaged or its number is no longer valid.
  static TrustedPerson? tryParse(String raw) {
    try {
      final j = jsonDecode(raw) as Map<String, dynamic>;
      final p = TrustedPerson(id: j['id'] as String, name: j['name'] as String, phone: j['phone'] as String);
      return PhoneNumber.clean(p.phone) == null ? null : p;
    } catch (_) {
      return null;
    }
  }
}

abstract final class PhoneNumber {
  static final _separators = RegExp(r'[\s().\-/‐-―]');
  static final _valid = RegExp(r'^\+?[0-9]{3,15}$');

  /// Removes spaces and punctuation, keeps a leading +. Null if anything else is left (letters, or * # , ; which can be
  /// phone codes or dialing pauses). Never adds, guesses or changes a country code.
  static String? clean(String typed) {
    final n = typed.replaceAll(_separators, '');
    return _valid.hasMatch(n) ? n : null;
  }
}

/// Up to [maxPeople] trusted people, kept only in this app's local preferences.
class PeopleStore {
  static const maxPeople = 3;
  static const key = 'my_people';

  Future<List<TrustedPerson>> load() async {
    final prefs = await SharedPreferences.getInstance();
    return (prefs.getStringList(key) ?? const []).map(TrustedPerson.tryParse).nonNulls.toList();
  }

  /// Adds [person], or replaces the one with the same id. Returns false, saving nothing, if the list is full, the name
  /// is blank, the number is invalid or the phone couldn't save it.
  Future<bool> save(TrustedPerson person) async {
    if (person.name.trim().isEmpty || PhoneNumber.clean(person.phone) == null) return false;
    final people = await load();
    final i = people.indexWhere((p) => p.id == person.id);
    if (i >= 0) {
      people[i] = person;
    } else {
      if (people.length >= maxPeople) return false;
      people.add(person);
    }
    return _write(people);
  }

  Future<bool> delete(String id) async => _write((await load())..removeWhere((p) => p.id == id));

  Future<bool> _write(List<TrustedPerson> people) async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.setStringList(key, [for (final p in people) jsonEncode(p.toJson())]);
  }
}

/// Links that only open the dialer or the SMS app; the person still presses call or send.
abstract final class PeopleLinks {
  static Uri call(TrustedPerson p) => Uri.parse('tel:${p.dialable}');

  // encodeComponent, not queryParameters: the latter turns spaces into "+", which SMS apps show as typed.
  static Uri text(TrustedPerson p, String draft) =>
      Uri.parse('sms:${p.dialable}?body=${Uri.encodeComponent(draft)}');
}
