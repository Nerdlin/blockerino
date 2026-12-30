# Как выпускать релиз Blockerino

Порядок важен: **сначала релиз на GitHub, потом пуш в `main` и обновление `app_config`.**
Пуш в `main` автоматически применяет миграции из `supabase/migrations/` к боевой базе (через интеграцию
Supabase ↔ GitHub), а запись `android_version` в `app_config` рассылает игрокам уведомление об обновлении.
Если сделать это раньше, чем APK лежит в GitHub Releases, игроки получат ссылку на несуществующий файл.

## Шаги

### 1. Подготовка (делает Claude, без пуша)
- Поднять версию: `app.json` (`version`, `versionCode`, `runtimeVersion`), `package.json`, `android/app/build.gradle` (`versionCode`, `versionName`), запасное значение в `components/OptionsMenu.tsx`.
- Написать `docs/release-X.Y.Z.md` (что нового, проверки, развёртывание).
- Обновить `docs/site-info.json` (дата и 4–6 главных новинок на русском и английском): сайт aionerdlin.me берёт оттуда «Что нового», версию и ссылку на APK. Файл `public/site-info.json` собирается сам при выкладке сайта (`scripts/site-info.mjs` в `predeploy`).
- Проверки: `npx tsc --noEmit`, `npx jest`.
- Закоммитить локально. **Не пушить.**

### 2. Сборка
- APK: `scripts/build-android-release.ps1 -OutputPath <путь>.apk`
- AAB: `android\gradlew.bat -p android bundleRelease "-Pexpo.useLegacyPackaging=true"`
- Посчитать размеры и SHA-256, вписать их в `docs/release-X.Y.Z.md`, закоммитить.
- Закоммитить всё и запушить **только рабочую ветку и тег**: `git tag vX.Y.Z` на этом последнем коммите, затем `git push origin <ветка> refs/tags/vX.Y.Z`. `main` не трогать. Тег на нужном коммите нужен, чтобы архив «Source code» релиза содержал код релиза (раньше тег указывал на старый `main`).
- Сказать пользователю пути к файлам.

### 3. Публикация (делает пользователь)
- GitHub → Releases → New release, **выбрать уже существующий тег `vX.Y.Z`** (не создавать новый и не оставлять target `main`), загрузить APK и AAB, нажать **Publish release**.
- Написать Claude: «релиз сделал».

### 4. После слов «релиз сделал» (делает Claude)
1. Проверить, что тег указывает на последний коммит релиза: `git ls-remote origin refs/tags/vX.Y.Z` совпадает с `git rev-parse HEAD`. Если нет, перенести: `git tag -f vX.Y.Z <коммит>` и `git push --force origin refs/tags/vX.Y.Z`.
2. Проверить релиз через публичный API: `https://api.github.com/repos/Nerdlin/blockerino/releases/tags/vX.Y.Z` (не draft, оба файла, размеры и `digest` совпадают с `docs/release-X.Y.Z.md`), и что ссылки на скачивание отдают 200.
3. Запушить: `git push origin HEAD:refs/heads/main` и ветку, в которой идёт работа.
4. Применить миграции и функции, если они есть в релизе (`supabase functions deploy <имя> --project-ref ptcglecvavdvpxadqfqd`). Версия миграции в базе должна совпадать с именем файла (`supabase/MIGRATIONS.md`).
5. Обновить уведомление об обновлении (только после проверки из п. 2 и подтверждения пользователя):

```sql
UPDATE public.app_config
SET value = jsonb_build_object(
  'latestVersion', 'X.Y.Z',
  'latestBuildNumber', N,
  'downloadUrl', 'https://github.com/Nerdlin/blockerino/releases/download/vX.Y.Z/blockerino-X.Y.Z.apk',
  'releaseNotes', 'Короткое описание на английском',
  'isMandatory', false
)
WHERE key = 'android_version';
```

6. Проверить результат: `SELECT value FROM app_config WHERE key = 'android_version';`

## Выпуск Осады: сайт обязателен

Пока Осада не вышла, в описаниях сайта её нет. В день выпуска, вместе с пушем в `main`, добавить её во все эти места:

- [ ] `app/+html.tsx`: заголовок, описание, `genre` (Strategy), текст без JavaScript. Черновик: `docs/siege-site-draft/html.tsx.txt`.
- [ ] `public/about.html`: описание, список режимов, вопросы и ответы на русском и английском. Черновик: `docs/siege-site-draft/about.html`.
- [ ] `public/llms.txt`: строка про режим Осады. Черновик: `docs/siege-site-draft/llms.txt`.
- [ ] `public/sitemap.xml`: дата обновления, если она указана.
- [ ] `docs/site-info.json` и сайт aionerdlin.me, описания в Google Play, на itch.io и YouTube.

Черновики старше файлов в `main`: брать из них только абзацы про Осаду и вставлять в свежие файлы, а не заменять файлы целиком. Иначе пропадут itch.io, нарды и абзац о входе через Google. В черновиках нет общей деревни до четырёх игроков: её надо дописать. После выпуска удалить `docs/siege-site-draft`.

## Как работает уведомление в приложении
`constants/UpdateService.tsx` читает `app_config.android_version` при запуске, при возвращении в игру (не чаще раза в 15 минут)
и каждые 30 минут, пока игра открыта. Если версия или build выше установленных, показывается окно «Доступно обновление»
(одно и то же окно не повторяется в сессии). Ручная проверка: Настройки → Обновления.
Для обязательного обновления поставить `'isMandatory', true`.

## Обновления «по воздуху» (OTA, только код и картинки, без нового APK)
С версии 2.0.0 приложение при запуске спрашивает у Expo (канал `production`) новый JS-пакет для **своей** `runtimeVersion`
(сейчас `2.0.0`). Найденный пакет скачивается и применяется **при следующем запуске**.
- Годится для: исправлений ошибок и правок интерфейса. **Не годится** для нового нативного модуля, нового разрешения,
  смены версии Expo SDK или `app.json`-настроек, влияющих на сборку: для них нужен новый APK/AAB и новая `runtimeVersion`.
- Публикация **только вручную**: GitHub → Actions → **EAS Update** → *Run workflow* (нужен секрет `EXPO_TOKEN`).
  Пуш в `main` OTA больше не публикует: он обновляет только веб и Discord.
- Прежде чем нажимать, прогнать `npx tsc --noEmit`, `npx jest`, `npm run e2e:two-player`: плохой пакет получат все
  установленные приложения при следующем запуске. Откат: опубликовать предыдущий коммит тем же способом.
- Если менялась графика поля, фигуры, эффекты или перетаскивание, перед публикацией сравнить кадры на телефоне: `scripts/android-perf/README.md` (вход в партию, перетаскивание, очистка линии; сравнивать `overrun_ms` и `over50` двух сборок).
- Магазин Google Play разрешает такие обновления, пока они не меняют назначение приложения.

## Закрытие Discord ID: порядок выпуска

Миграция `20261231030000_hide_discord_id.sql` применяется сама, как только попадёт в `main`, поэтому порядок важен:

1. **Функция:** `npx supabase functions deploy copy-discord-avatars --project-ref ptcglecvavdvpxadqfqd` (секрет `CRON_SECRET` у неё общий с `send-push`). До миграции её никто не вызывает.
2. **Клиент (веб и OTA) с `constants/AvatarUrl.ts`.** Без него аватары из нашего хранилища не покажутся внутри Discord Activity.
3. **Миграция.** Старые картинки остаются на месте, пока не скопируются: около 40 в минуту, 324 штуки примерно за 10 минут.
4. **Проверка:**
   - `select count(*) from profiles where avatar_url like '%discordapp%'` доходит до 0;
   - запрос `profiles?select=discord_id` с публичным ключом получает отказ;
   - аватары видны в таблице лидеров на сайте, в приложении и в Discord Activity.

Новая колонка в `profiles` теперь не видна клиенту, пока её не открыть: `GRANT SELECT (колонка) ON public.profiles TO anon, authenticated`.
