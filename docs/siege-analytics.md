# Осада: воронка по событиям

События пишутся через `track()` в таблицу `events` (поля `name`, `device_id`, `props`, `created_at`).
Запросы ниже выполняются через `npx supabase db query --linked "<sql>"`.

| Событие | Когда |
| --- | --- |
| `siege_hub_open` | открыт экран Осады (props: event) |
| `siege_play_tap` | нажата «Играть в Осаду» |
| `siege_intro_done` | закрыто первое объяснение (один раз на устройство) |
| `siege_start` | забег начался (props: event, wall, tower, fire, stones) |
| `siege_night` | пережита ночь (props: night, score, overflow) |
| `siege_perk` | выбран бонус после ночи |
| `siege_over` | забег закончен (props: nights, reason) |
| `camp_first_upgrade` | первое улучшение лагеря на устройстве |
| `camp_upgrade` / `camp_buy_stone` / `camp_buy_look` | покупки в лагере |

Где бросают: сколько устройств дошло до каждого шага.

```sql
select name, count(distinct device_id) as devices
  from events
 where name in ('siege_hub_open','siege_play_tap','siege_intro_done','siege_start','siege_over','camp_first_upgrade')
   and created_at > now() - interval '14 days'
 group by name order by devices desc;
```

На какой ночи забеги кончаются (баланс темпа):

```sql
select (props->>'nights')::int as nights, count(*) as runs
  from events where name = 'siege_over' and created_at > now() - interval '14 days'
 group by 1 order by 1;
```

Сколько запусков до первого улучшения (баланс цен и камней):

```sql
select count(*) filter (where name = 'siege_over') as runs_total,
       count(distinct device_id) filter (where name = 'camp_first_upgrade') as upgraded_devices,
       count(distinct device_id) filter (where name = 'siege_start') as playing_devices
  from events where created_at > now() - interval '14 days';
```

Неделя-правило: `siege_start` и `siege_over` несут `event`/дату, так что сравнивать недели можно по `created_at`.
