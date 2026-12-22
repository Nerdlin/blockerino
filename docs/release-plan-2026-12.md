# План выпуска, декабрь 2026 (черновик от 22.12.2026)

**Выбран вариант 1: без Осады**, она спрятана флагом до следующего релиза. Ничего из этого не запущено. Коммиты, слияние, миграции и OTA только после слова «выпускай».

## 0. Препятствия

1. **Чат и Google Play: сделано в коде.** Блокировка игрока, жалобы на сообщение, игрока и гильдию, экран «Жалобы» в админке, согласие с правилами перед первым сообщением, новые тексты правил, политики и страницы удаления аккаунта. Осталось заполнить анкеты в Play Console (раздел 4).
2. **Зимнее событие: сделано.** Идёт до 15 января включительно, награды только монеты, ключи и два предмета. Пороги 3, 8, 15, 25 и 40 звёзд, в день засчитывается до 5 партий. Таблица Осады не нужна.
3. **Слияние `main` → `dev`: сделано** 22 декабря, коммит `6c6f5a3` в локальной ветке `dev`, без отправки на GitHub (раздел 3).

## 1. Файлы по группам

### А. Чат, гильдии, реакции зрителей
- `components/`: ChatMenu (+ тест), ChatRoom, ChatParts, ChatPictureView, GuildPanel, CrowdReactions, PixelEmoji, FriendsList, AccountDeleteHost (удаляет картинки чата), `game/MultiplayerGame.tsx`
- `constants/`: Chat, ChatImage, ChatLook, CrowdReactions, PixelEmoji (все с тестами), `i18n/chat.ts`, `i18n/multiplayer.ts`
- миграция `20261219100000_chat_guilds.sql`

### Б. Зимнее событие
- `components/`: WinterEventCard, SnowOverlay
- `constants/`: WinterEvent (+ тест), `i18n/winter.ts`
- миграция `20261209110000_winter_event.sql`

### В. Анимации, портреты шахмат, звук
- `components/`: PixelLoop, StreakFlame, FreezeCrystal, CelebrationHost, MomentToast, NotificationsHost, MoreGamesMenu; `moregames/`: Backgammon, Mahjong, Sudoku, TicTacToe, `backgammon/Dice`, `chess/`: BotAvatar, ChessParts, PuzzleScreen, useChessSounds
- `constants/`: RewardSprites (+ тест), `chess/BotRoster`, `chess/BotSprites` (+ тест), Sound (+ тест)
- `assets/sounds/`: `pixel-*.mp3`, diceRoll, tilePair; `scripts/bake-game-cues.js`

### Г. Осада
- `siege-engine/*`, `components/`: Camp*, Cave*, Coast, DawnCounter, FrontArt, HeroPreview, IslandArt, ProfileCamp, Shore, Siege*, AdminPanel; `game/`: Game.tsx, Siege*, VillageOrdersScene; `kingdom/*`
- `constants/`: Camp*, CaveRaid, Coast, CrownLoss, DawnCounter, DistrictArt, Front*, IslandAtlas, Kingdom*, SceneScale, Siege, Admin, GameModes, Notifications, Shop, `i18n/`: kingdom, challenges, chests, gameover; `hooks/useFrontStorage.ts`
- `assets/camp`, `assets/kingdom`, `assets/images/camp-*`, остальные новые звуки, `assets/source`, `scripts/art/siege`, `scripts/bake-*`, `scripts/*camp*`, chunky, make-ai-tower, make-legends
- `package.json`, `package-lock.json` (pixi.js 8.24.0)
- миграции: см. раздел 2

### Общие файлы (правки нескольких групп в одном файле)
- `components/MainMenu.tsx` (А: кнопка чата; Б: баннер и снег; В: огонёк; Г: кнопка Осады), `constants/MenuFit.ts` (+ тест)
- `components/GameOverModal.tsx` (Б: звёзды за партию; Г: корона и полоса лагеря)
- `app/index.tsx`, `app/_layout.tsx`, `hooks/useAppState.tsx`, `constants/i18n/index.ts`, `constants/i18n/mainmenu.ts`, `constants/UiGlyphs.ts`

### Копии из `main` (после слияния уйдут из списка правок)
- AboutCard, AboutIcon, BrandIcon, OptionsMenu, ProfileMenu, `app/+html.tsx`, DragGain, FrameGuard (+ тест), TelegramAuth (+ тест), `i18n/options.ts`, `i18n/profile.ts`, useDiscordSDK, `hooks/openExternalLink.test.ts`, функции `telegram-*` и `_shared/tglink.ts`

### Не класть в релиз
- `archer.png`, `builder.png`, `farmer.png`, `greed.png` в корне (код их не использует), `.idea/caches`, `docs/ads`, `docs/linkedin-post.md`, `docs/play-launch-posts.md`, `docs/play-listing`
- `.claude/launch.json`: только после удаления `"--clear"`

## 2. Миграции

На проде последняя `20261121100000`. Не применены 16 файлов:

| Файл | Группа | Вариант 1 (без Осады) | Вариант 2 (с Осадой) |
|---|---|---|---|
| 20261201100000_chess_report_capped_status | В, уже в коммите | да | да |
| 20261202100000_siege_nights | Г | нет | да |
| 20261202110000_siege_camps | Г | нет | да |
| 20261203100000_chest_camp_stones | Г | нет | да |
| 20261203110000_camp_daily_bonus | Г | нет | да |
| 20261204100000_siege_event_push | Г | нет (ставит два задания с рассылкой) | да |
| 20261209100000_referrals | код приглашения, уже в коммите | да | да |
| 20261209110000_winter_event | Б | да | да |
| 20261209120000_admin_adjust_stones | Г | нет | да |
| 20261210100000_camp_hero | Г | нет | да |
| 20261218114000_siege_crown_loss | Г | нет | да |
| 20261218220000_cave_heart | Г | нет | да |
| 20261218233000_siege_preserve_rewards | Г | нет | да |
| 20261219100000_chat_guilds | А | да | да |
| 20261219113000_siege_forfeit_crown | Г | нет | да |
| 20261219120000_siege_hire_recruit | Г | нет | да |

Проверено локально: оба набора создаются без ошибок, чат отвечает, все пять зимних шагов выдают награду. На проде пробный прогон не делался.

Отложенные файлы Осады нельзя оставлять в `supabase/migrations` на `main`: они применятся сами. При позднем выпуске их нужно переименовать на даты новее последней применённой.

## 3. Общая подготовка (оба варианта)

- [ ] Договориться со вторым агентом: на время сборки релиза ветку правит кто-то один.
- [x] Удалить `"--clear"` из `.claude/launch.json` (`phone-cf` и `phone-winter`).
- [x] Закрыть раздел 0.
- [ ] Коммиты в `dev` по порядку: В → общие файлы и Б → А → Г.
- [x] (22 декабря, `6c6f5a3`) Слить `origin/main` в `dev`: `git merge -Xignore-cr-at-eol origin/main`. Конфликтов 5, если учитывать незакоммиченные правки; решения ниже. Потом `npm install` (ставит `patch-dnd`), проверить чувствительность перетаскивания, вход через Telegram, Discord Activity.
- [ ] `tsc`, полный `jest`, `npm run e2e:two-player`, сборка веба.
- [x] Проверка на телефоне (22 декабря, S25 Ultra, dev-сборка с локальной базой): чат, выбор и отправка картинки, клавиатура, гильдия, снег, зимнее событие. Музыка играет и встаёт на паузу при сворачивании (по данным системы: громкость телефона была на нуле, на слух не проверено). Найдено и исправлено: клавиатура закрывала поле ввода чата (`hooks/useKeyboardOverlap.ts`), длинные подписи обрезались.
- [ ] На телефоне ещё не проверено: шахматы; поля ввода вне чата (`ReferralCard`, `FriendsList`, `MultiplayerMenu`, `ProfileMenu`, `GameOverModal`) при открытой клавиатуре: защиты от перекрытия там нет.
- [x] С согласия: пробный прогон миграций на проде `BEGIN … ROLLBACK` (22 декабря, четыре миграции варианта 1: применились за 0,4 с, 38 проверок из 38, прод после отката не изменился). Если до выпуска файлы миграций поменяются, повторить.

Решения конфликтов (везде остаются обе стороны):

| Файл | Решение |
|---|---|
| `app/index.tsx` | загрузка экранов по требованию из `main`; чат из `dev` тоже грузится по требованию |
| `components/ProfileMenu.tsx` | строка импорта: `Image` нужен только если используется в файле |
| `constants/FrameGuard.ts` | из `dev`: тот же список сайтов плюс проверка для Firefox |
| `constants/i18n/options.ts` | тексты совпадают, различались переносы строк |
| `hooks/useDiscordSDK.ts` | из `main`: починка входа в Discord Activity |

## 4. Google Play и политика конфиденциальности

- [x] Блокировка игрока, экран жалоб, согласие с правилами, `app/terms.tsx`, `app/privacy.tsx`, `app/delete-account.tsx`. Тексты сообщений теперь удаляются вместе с аккаунтом.
- [ ] Поставить в правилах и политике дату выпуска вместо 23 декабря, если она сдвинется.
- [x] (заполнено и сохранено 22 декабря) Play Console → Data safety: Messages (Other in-app messages) и Photos: собираются, необязательные, для работы приложения. Передача шифруется, удаление доступно.
- [ ] Жалобы смотреть каждый день: в правилах обещан разбор обычно за 24 часа. Жалобы на аватарки пока смотрятся запросом из `docs/moderation.md`.
- [x] (заполнено и сохранено 22 декабря) Play Console → возрастной рейтинг: заново пройти анкету, игроки теперь общаются и обмениваются картинками.
- [ ] Play Console → «Обзор публикации» → «Отправить 2 изменения на проверку»: перед выпуском, когда на сайте уже новая политика.
- [ ] Заполнить всё это **до** OTA: обновление по воздуху тоже подпадает под правила Play.

## 5. Вариант 1: А + Б + В, Осада позже

Осады на `main` нет совсем, а в `dev` она уже в 23 коммитах вперемешку с остальным. Поэтому её проще выключить флагом, чем вырезать.

1. [x] Флаг `constants/SiegeFlag.ts`, по умолчанию выключен. Включает `EXPO_PUBLIC_SIEGE=1`: он стоит в запусках `web`, `web-local`, `phone`, `phone-cf`. Не класть его в `.env` и `.env.local`: релиз собирается на этом же компьютере.
2. [x] Камни из зимних наград убраны.
3. [ ] Ветка `release/2026-12` от `dev`, миграции Осады вынести из `supabase/migrations`.
4. [x] Проверить, что код с выключенной Осадой не зовёт её функции на сервере (сундуки, ежедневная награда, конец партии).
5. [ ] Слить в `main` и запушить: миграции и веб уйдут сами.
6. [ ] Развернуть `send-push` и проверить, что воркер комнат на Cloudflare той же версии, что в `dev`.
7. [ ] Проверить прод: чат двумя аккаунтами Test_1 и Test_2, картинка, гильдия, зимний шаг, удаление аккаунта.
8. [ ] GitHub → Actions → EAS Update (OTA). Новых нативных модулей нет, `runtimeVersion` остаётся 2.0.9.


## 6. Вариант 2: А + Б + В + Г

1. [ ] Ветка `release/2026-12` от `dev`, все 16 миграций на месте.
2. [ ] Проверить Осаду на реальном телефоне. На Android остаётся прежняя сцена, новый движок только в вебе.
3. [ ] Проверить то, что ещё не проверялось: плавание, финал пещеры.
4. [ ] Проверить размер OTA: Осада добавляет около 5,5 МБ картинок.
5. [ ] Слить в `main` и запушить: миграции и веб уйдут сами. Два задания с рассылкой начнут работать сразу.
6. [ ] Дальше шаги 6–8 варианта 1, плюс ночь Осады, покупка камней и потеря короны на Test_1.

Плюс: ничего не вырезать, зимние награды работают как есть. Минус: сразу 16 миграций и новая экономика.

## 7. Если что-то пошло не так

- Веб: вернуть предыдущий коммит на `main`.
- OTA: опубликовать предыдущий коммит тем же действием.
- База: миграции в основном добавляют новое. Чат можно закрыть, отозвав права на `chat_send` и `guild_create`; данные не удалять.
